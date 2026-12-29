<script setup>
import { computed, ref } from "vue";
import MotoMatchLogo from "../../app/components/MotoMatchLogo.vue";
import { geometry } from "../../shared/geometry.ts";
import { defineBike, views } from "../../shared/site.ts";
import { fields } from "../../shared/specs.ts";
import {
	blank,
	details,
	frameInfo,
	issues,
	markers,
	names,
	round,
	shot,
	sizes,
	specs,
	toModel,
	validDraft,
} from "./model.mjs";

const { examples, thumbs, models } = JSON.parse(
	document.querySelector("#data").textContent,
);
const d = ref(structuredClone(examples[0]));
const sample = ref(0),
	dirty = ref(false),
	tab = ref(0),
	index = ref(0),
	tone = ref("color"),
	active = ref(0),
	msg = ref(""),
	busy = ref(false),
	show = ref(true),
	zoom = ref(1);
const fieldNames = Object.fromEntries(fields.map(([k, label]) => [k, label]));
const frame = computed(() => d.value.frames[index.value]);
const photo = computed(() => frame.value[tone.value]);
const height = computed(() =>
	photo.value ? (1000 * photo.value.height) / photo.value.width : 700,
);
const steps = computed(() => markers(index.value));
const marker = computed(() => steps.value[active.value]);
const report = computed(() =>
	d.value.frames.map((f, i) => frameInfo(f, i, d.value.frames[0].color)),
);
const count = computed(() => report.value.filter((r) => r.row).length);
const errors = computed(() => issues(d.value, models));
const complete = computed(
	() => !errors.value.length && report.value.every((r) => !r.error),
);

const reference = ref(1);
const preview = computed(() => {
	if (tab.value !== 2 || count.value !== views.length) return null;
	const example = examples[reference.value];
	const i = index.value;
	try {
		const pair = [example, d.value].map((item) => {
			const { width, height } = item.frames[0].color;
			const shots = item.frames.map((f, n) =>
				shot(n, f.points, (height * 1000) / width),
			);
			return defineBike({
				id: item.id,
				brand: item.brand,
				model: item.model,
				specs: item.specs,
				dimensions: details(item),
				gallery: { width, height, shots },
			});
		});
		const { layout, centre, sharedScale } = geometry(pair);
		const scale = sharedScale(i, 500, 300);
		return [example, d.value].map((item, b) => {
			const row = layout[b][i];
			const unit = scale / row[5];
			return {
				name: pair[b].name,
				src: item.frames[i].color.src,
				style: {
					width: `${200 * unit}%`,
					left: `${50 - (centre(row, i) * unit) / 5}%`,
					top: `${93.4 - (row[1] * unit) / 3}%`,
				},
			};
		});
	} catch {
		return null;
	}
});
const scale = computed(() => {
	try {
		const row = report.value[index.value].row;
		const dims = details(d.value);
		const i = index.value;
		const mm =
			i % 4 === 0
				? dims.wheelbase
				: i % 4 === 2
					? dims.height
					: i < 4
						? dims.front.diameter
						: dims.rear.diameter;
		return round(((row[5] ?? row[1] - row[2]) * photo.value.width) / mm);
	} catch {
		return null;
	}
});
function select(i) {
	index.value = i;
	active.value = Math.max(
		0,
		steps.value.findIndex((p) => !frame.value.points[p.key]),
	);
	zoom.value = 1;
	msg.value = "";
}
function load(data, id = -1) {
	validDraft(data);
	if (
		dirty.value &&
		!confirm("Открыть другой проект? Несохранённые изменения пропадут.")
	)
		return;
	d.value = structuredClone(data);
	dirty.value = false;
	tab.value = 0;
	tone.value = "color";
	sample.value = id;
	reference.value = id === 0 ? 1 : 0;
	show.value = true;
	select(0);
	history.value = [];
}
function markDirty() {
	dirty.value = true;
	msg.value = "";
}
function download(name, data) {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(
		new Blob([JSON.stringify(data)], { type: "application/json" }),
	);
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function save(final) {
	try {
		if (final) toModel(d.value, models);
		const base = d.value.id.replace(/[^a-z0-9-]/g, "") || "new";
		download(base + (final ? ".motomatch.json" : ".draft.json"), d.value);
		dirty.value = false;
		msg.value = final
			? "Файл модели подготовлен. Команда импорта указана ниже."
			: "Черновик сохранён вместе с фотографиями.";
	} catch (e) {
		msg.value = e.message;
	}
}
async function open(event) {
	const file = event.target.files[0];
	event.target.value = "";
	if (!file) return;
	try {
		load(JSON.parse(await file.text()));
	} catch {
		msg.value = "Выберите JSON, сохранённый в редакторе.";
	}
}
async function readPhoto(file, kind) {
	const src = await new Promise((ok, fail) => {
		const reader = new FileReader();
		reader.onload = () => ok(reader.result);
		reader.onerror = () => fail(Error("Не удалось открыть файл"));
		reader.readAsDataURL(file);
	});
	if (
		!/^data:image\/(jpeg|webp);base64,/.test(src) ||
		(kind === "mono" && !src.startsWith("data:image/webp;"))
	)
		throw Error(
			kind === "color" ? "Поддерживаются JPEG и WebP" : "Для Ч/Б нужен WebP",
		);
	const image = new Image();
	image.src = src;
	await image.decode();
	return { src, width: image.naturalWidth, height: image.naturalHeight };
}
async function add(files) {
	if (!files.length || busy.value) return;
	msg.value = "";
	busy.value = true;
	const kind = tone.value;
	const frames = d.value.frames.slice();
	const current = index.value;
	try {
		const used = new Set();
		for (const file of files) {
			const stem = file.name.toLowerCase().replace(/\.[^.]+$/, "");
			const found = views
				.map((view, i) => ({ view, i }))
				.sort((a, b) => b.view.length - a.view.length)
				.find(({ view }) => stem === view || stem.endsWith("-" + view));
			const i = files.length === 1 ? current : found?.i;
			if (i === undefined || used.has(i))
				throw Error(
					"Не удалось однозначно определить ракурс файла " +
						file.name +
						". Используйте имена left, front-left, front, front-right, right, rear-right, rear, rear-left.",
				);
			used.add(i);
			const image = await readPhoto(file, kind);
			const f = frames[i];
			frames[i] = {
				...f,
				[kind]: image,
				points: kind === "color" && f.color?.src !== image.src ? {} : f.points,
			};
		}
		const first = frames.find((f) => f.color)?.color;
		for (const f of frames) {
			for (const image of [f.color, f.mono]) {
				if (
					first &&
					image &&
					(image.width !== first.width || image.height !== first.height)
				)
					throw Error(
						"У всех кадров должны совпадать размеры. Ожидается " +
							first.width +
							" × " +
							first.height +
							" пикселей.",
					);
			}
			if (
				f.color &&
				first &&
				f.color.src.split(";")[0] !== first.src.split(";")[0]
			)
				throw Error("Используйте один формат для всех цветных кадров.");
		}
		if (
			[...used].some((i) => d.value.frames[i][kind]) &&
			!confirm(
				"Заменить выбранные кадры? Для новых цветных фото разметка начнётся заново.",
			)
		)
			return;
		d.value.frames = frames;
		sample.value = -1;
		markDirty();
		history.value = [];
		select(used.has(current) ? current : [...used][0]);
	} catch (e) {
		msg.value = e.message;
	} finally {
		busy.value = false;
	}
}
function upload(e) {
	add([...e.target.files]);
	e.target.value = "";
}
const history = ref([]),
	surface = ref(null);
function remember() {
	history.value.push({
		i: index.value,
		points: JSON.stringify(frame.value.points),
		active: active.value,
	});
	if (history.value.length > 150) history.value.shift();
	markDirty();
}
function undo() {
	const last = history.value.pop();
	if (!last) return;
	select(last.i);
	frame.value.points = JSON.parse(last.points);
	active.value = last.active;
	markDirty();
}
function clear() {
	remember();
	frame.value.points = {};
	active.value = 0;
}
function place(x, y) {
	frame.value.points[marker.value.key] = [
		round(Math.min(1000, Math.max(0, x))),
		round(Math.min(height.value, Math.max(0, y))),
	];
}
let pointer = null;
function move(e) {
	if (pointer !== e.pointerId) return;
	const rect = surface.value.getBoundingClientRect();
	place(
		(1000 * (e.clientX - rect.left)) / rect.width,
		(height.value * (e.clientY - rect.top)) / rect.height,
	);
}
function start(e) {
	if (e.button !== 0 || pointer !== null || !show.value) return;
	const item = e.target.closest("[data-pin]");
	if (item) active.value = Number(item.dataset.pin);
	remember();
	pointer = e.pointerId;
	surface.value.setPointerCapture(pointer);
	if (!item) move(e);
}
function finish(e) {
	if (pointer !== e.pointerId) return;
	pointer = null;
	const next = steps.value.findIndex((p) => !frame.value.points[p.key]);
	if (next !== -1) active.value = next;
}
function adjust(delta) {
	const pos = frame.value.points[marker.value.key];
	if (!pos) return;
	remember();
	const copy = pos.slice();
	copy[marker.value.axis] += delta;
	place(...copy);
}
function guide({ key, axis }, pin = false) {
	const [x, y] = frame.value.points[key];
	const left = x / 10 + "%",
		top = (y / height.value) * 100 + "%";
	return pin ? { left, top } : axis ? { top } : { left };
}
function activate(i) {
	show.value = true;
	active.value = i;
}
function exportShots() {
	download(
		"shots.json",
		report.value.map((v) => v.row),
	);
}
</script>
<template>
	<header>
		<div class="wrap top">
			<MotoMatchLogo href="#app" /><span class="subtitle"
				>Подготовка модели</span
			>
			<div class="commands">
				<button
					type="button"
					class="new"
					:disabled="busy"
					@click="load(blank())"
				>
					＋ Новая модель
				</button>
				<button
					type="button"
					:disabled="busy"
					@click="$refs.draftInput.click()"
				>
					Открыть
				</button><input
					ref="draftInput"
					hidden
					type="file"
					accept=".json"
					@change="open"
				>
				<button type="button" :disabled="busy" @click="save(false)">
					Сохранить черновик
				</button>
			</div>
		</div>
	</header>
	<main class="wrap">
		<div class="headline">
			<h1>
				<i :style="{ backgroundColor: d.accent }"></i>{{
					(d.brand + " " + d.model).trim() || "Новая модель"
				}}
			</h1>
			<select
				aria-label="Открыть пример"
				:value="sample"
				:disabled="busy"
				@change="
					load(
						examples[Number($event.target.value)],
						Number($event.target.value),
					);
					$event.target.value = sample;
				"
			>
				<option value="-1" disabled>Открыть пример</option>
				<option v-for="(bike, i) in examples" :value="i" :key="bike.id">
					Пример · {{ bike.brand }} {{ bike.model }}
				</option>
			</select>
			<nav>
				<button
					v-for="(name, i) in ['Разметка', 'Данные', 'Экспорт']"
					type="button"
					:key="name"
					:aria-pressed="tab === i"
					@click="
						tab = i;
						msg = '';
					"
				>
					{{ name }}
				</button>
			</nav>
		</div>
		<p class="notice" role="status" v-if="msg || busy">
			{{ busy ? "Читаю фотографии…" : msg }}
		</p>
		<section v-if="tab === 0" class="work">
			<div class="editor">
				<div class="canvasbox">
					<div class="bar">
						<strong>{{ names[index] }}</strong>
						<div class="switch">
							<button
								v-for="kind in ['color', 'mono']"
								:key="kind"
								type="button"
								:aria-pressed="tone === kind"
								@click="
									tone = kind;
									msg = '';
								"
								:disabled="busy"
							>
								{{ kind === "color" ? "Цвет" : "Ч/Б" }}
							</button>
						</div>
						<button
							type="button"
							class="plain"
							:aria-pressed="show"
							:disabled="!photo"
							@click="show = !show"
						>
							{{ show ? "Скрыть метки" : "Показать метки" }}
						</button>
						<button
							type="button"
							class="small"
							:disabled="!photo"
							@click="zoom = zoom === 1 ? 2 : 1"
						>
							{{ zoom === 1 ? "2×" : "1×" }}
						</button>
					</div>
					<fieldset
						class="viewport"
						aria-label="Загрузка и разметка снимка"
						@dragover.prevent
						@drop.prevent="add([...$event.dataTransfer.files])"
						:class="{ enlarged: zoom === 2 }"
					>
						<div
							v-if="photo"
							:key="index + tone"
							class="surface"
							ref="surface"
							:style="{ '--ratio': 1000 / height }"
							@pointerdown="start"
							@pointermove="move"
							@pointerup="finish"
							@pointercancel="finish"
							@lostpointercapture="finish"
						>
							<img
								class="source"
								:src="photo.src"
								:alt="names[index]"
								draggable="false"
							>
							<template v-if="show">
								<template v-for="(p, j) in steps" :key="p.key">
									<template v-if="frame.points[p.key]">
										<span
											class="guide"
											:class="{ horizontal: p.axis, chosen: j === active }"
											:style="guide(p)"
										></span>
										<span
											class="pin"
											:class="{ chosen: j === active }"
											:data-pin="j"
											:style="guide(p, true)"
											>{{
												j + 1
											}}</span
										>
									</template></template
								></template
							>
						</div>
						<div v-else class="empty">
							<img :src="thumbs[index]" alt="">
							<strong
								>Перетащите
								{{ tone === "color" ? "цветное фото" : "Ч/Б кадр" }}
								сюда</strong
							>
							<p>
								{{ tone === "color" ? "JPEG или WebP" : "WebP" }} · Можно
								выбрать все 8 ракурсов сразу
							</p>
							<button
								type="button"
								class="primary"
								:disabled="busy"
								@click="$refs.uploadInput.click()"
							>
								Выбрать фотографии
							</button>
						</div>
					</fieldset>
					<div class="bar bottom">
						<input
							type="file"
							ref="uploadInput"
							multiple
							hidden
							:accept="
								tone === 'color' ? 'image/webp,image/jpeg' : 'image/webp'
							"
							@change="upload"
						>
						<button
							type="button"
							:disabled="busy"
							@click="$refs.uploadInput.click()"
						>
							↑ Загрузить {{ tone === "color" ? "цвет" : "Ч/Б" }}
						</button><span v-if="photo"
							>{{ photo.width }} × {{ photo.height }}</span
						><span class="spacer"></span
						><button
							type="button"
							class="plain"
							:disabled="!history.length"
							@click="undo"
						>
							↶ Отменить
						</button><button
							type="button"
							class="plain"
							:disabled="!Object.keys(frame.points).length"
							@click="clear"
						>
							Сбросить метки
						</button>
					</div>
				</div>
				<div class="rail">
					<button
						class="angle"
						v-for="(f, i) in d.frames"
						:key="f.view"
						type="button"
						:title="names[i]"
						:aria-label="names[i]"
						:aria-pressed="index === i"
						@click="select(i)"
					>
						<img
							:src="f[tone]?.src || thumbs[i]"
							alt=""
							:class="{ missing: !f[tone] }"
						><span v-if="!report[i].error">✓</span>
					</button>
				</div>
				<div class="progress">
					<span>Размечено <b>{{ count }} из 8</b></span
					><span
						>Цвет <b>{{ d.frames.filter((f) => f.color).length }} / 8</b></span
					><span
						>Ч/Б <b>{{ d.frames.filter((f) => f.mono).length }} / 8</b></span
					>
				</div>
			</div>
			<aside>
				<div class="aside-head">
					<h2>Ориентиры</h2>
					<span
						>{{ steps.filter((p) => frame.points[p.key]).length }} /
						{{ steps.length }}</span
					>
				</div>
				<p v-if="!photo" class="help">
					Для пакетной загрузки используйте имена left, front-left, front,
					front-right, right, rear-right, rear, rear-left.
				</p>
				<p v-else class="help">
					{{ marker.help }} Перетащите метку для уточнения.
				</p>
				<div class="points">
					<button
						type="button"
						v-for="(p, i) in steps"
						:key="p.key"
						:aria-pressed="active === i"
						@click="activate(i)"
					>
						<span>{{ i + 1 }}</span>{{ p.label
						}}<code>{{ frame.points[p.key]?.[p.axis] ?? "—" }}</code>
					</button>
				</div>
				<div class="fine">
					<span>Точная настройка</span
					><button
						type="button"
						:disabled="!frame.points[marker.key]"
						@click="adjust(-0.1)"
					>
						−0,1
					</button><button
						type="button"
						:disabled="!frame.points[marker.key]"
						@click="adjust(0.1)"
					>
						+0,1
					</button>
				</div>
				<div class="result">
					<p>
						{{
							index % 4 === 0
								? "Колёсная база"
								: index % 4 === 2
									? "Высота до зеркал"
									: "Высота ближней шины"
						}}<b v-if="scale">{{ scale }} пкс/м</b>
					</p>
					<code v-if="report[index].row">{{
						report[index].row.join(" · ")
					}}</code>
					<p v-if="report[index].error">{{ report[index].error }}</p>
				</div>
				<button
					class="primary next"
					type="button"
					@click="index === 7 ? (tab = 1) : select(index + 1)"
				>
					{{ index === 7 ? "К данным модели" : "Следующий ракурс" }} →
				</button>
			</aside>
		</section>
		<section v-else-if="tab === 1" class="form" @input="markDirty">
			<div>
				<h2>Модель</h2>
				<div class="inputs">
					<label
						v-for="[ key, name, placeholder ] of [
							['brand', 'Марка', 'VOGE'],
							['model', 'Модель', 'R800'],
							['id', 'ID для адреса', 'voge-r800'],
							['market', 'Рынок', 'Россия'],
							['url', 'Источник', 'https://…'],
						]"
						:key="key"
						>{{ name
						}}<input
							v-model.trim="d[key]"
							:placeholder="placeholder"
							:name="key"
						></label
					>
					<label>Цвет модели<input type="color" v-model="d.accent"></label>
				</div>
				<h2>Габариты и шины</h2>
				<div class="inputs">
					<label v-for="k in sizes" :key="k"
						>{{ fieldNames[k]
						}}<input
							v-model.trim="d.dimensions[k]"
							:name="k"
							:placeholder="
								k === 'front'
									? '120/70 ZR17'
									: k === 'rear'
										? '180/55 ZR17'
										: 'мм'
							"
						></label
					>
				</div>
				<h2>С чем сравнить</h2>
				<p>Новая модель будет справа.</p>
				<label v-for="bike in models" :key="bike.id" class="check"
					><input type="checkbox" v-model="d.against" :value="bike.id">{{
						bike.name
					}}</label
				>
			</div>
			<div>
				<h2>Характеристики</h2>
				<p>
					Вводите значения с единицами. Примечание отделите знаком |. Пустое
					поле даст «Не указано».
				</p>
				<div class="inputs">
					<label v-for="[ k, name ] in specs" :key="k"
						>{{ name
						}}<input
							v-model="d.specs[k]"
							:name="k"
							placeholder="Не указано"
						></label
					>
				</div>
				<button class="primary next" type="button" @click="tab = 2">
					Проверить модель →
				</button>
			</div>
		</section>
		<section v-else class="form">
			<div v-if="preview" class="preview">
				<div class="pvtools">
					<h2>Сверка масштаба</h2>
					<select aria-label="Эталон" v-model="reference">
						<option
							v-for="(sampleModel, k) in examples"
							:value="k"
							:key="sampleModel.id"
						>
							{{ sampleModel.brand }} {{ sampleModel.model }}
						</option>
					</select>
					<select
						aria-label="Ракурс для сверки"
						:value="index"
						@change="select(Number($event.target.value))"
					>
						<option v-for="(name, k) in names" :value="k" :key="name">
							{{ name }}
						</option>
					</select>
				</div>
				<div class="pair">
					<div v-for="(item, k) in preview" :key="k">
						<strong>{{ item.name }}</strong>
						<div class="frame">
							<img :style="item.style" :src="item.src" :alt="item.name">
						</div>
					</div>
				</div>
			</div>
			<div>
				<h2>Проверка кадров</h2>
				<button
					class="review"
					v-for="(f, i) in d.frames"
					:key="f.view"
					type="button"
					@click="
						tab = 0;
						select(i);
					"
				>
					<strong>{{ names[i] }}</strong
					><span>{{ report[i].error || "Готово ✓" }}</span>
				</button>
				<button type="button" :disabled="count !== 8" @click="exportShots">
					Скачать координаты всех ракурсов
				</button>
			</div>
			<div>
				<h2>Добавление в каталог</h2>
				<p v-if="sample >= 0">
					Открыт пример из каталога. Для своего мотоцикла выберите «Новая
					модель».
				</p>
				<p v-for="err in errors" :key="err" class="err">{{ err }}</p>
				<button v-if="errors.length" type="button" @click="tab = 1">
					Открыть данные
				</button>
				<p v-else>
					Заполнено характеристик
					{{ specs.filter(([k]) => d.specs[k]?.trim()).length }} из
					{{ specs.length }}. Проверьте данные по источнику перед публикацией.
				</p>
				<button
					type="button"
					class="primary next"
					:disabled="!complete"
					@click="save(true)"
				>
					Скачать файл модели
				</button>
				<p>
					Из корня репозитория запустите команду, указав путь к скачанному
					файлу.
				</p>
				<pre>npm run bike:add -- "{{d.id||'id'}}.motomatch.json"</pre>
				<p>
					Затем выполните <code>npm run check</code> и проверьте новую пару в
					локальном предпросмотре.
				</p>
			</div>
		</section>
		<footer>
			Фотографии остаются на устройстве. Сохраняйте черновик перед закрытием
			редактора.
		</footer>
	</main>
</template>
