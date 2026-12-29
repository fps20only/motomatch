import { defineBike, views } from "../../shared/site.ts";
import { fields, tyre } from "../../shared/specs.ts";

export const names = [
	"Слева",
	"Спереди слева",
	"Спереди",
	"Спереди справа",
	"Справа",
	"Сзади справа",
	"Сзади",
	"Сзади слева",
];
export const sizes = [
	"length",
	"width",
	"height",
	"wheelbase",
	"front",
	"rear",
];
export const specs = fields.filter(([key]) => !sizes.includes(key));
export const round = (n) => Math.round(n * 100) / 100;

export function markers(i) {
	const list = [
		[
			"ground",
			"Линия земли",
			1,
			"Коснитесь низа ближней шины в точке контакта с дорогой.",
		],
		[
			"top",
			"Верхняя точка",
			1,
			"Укажите самую высокую точку, включая зеркала.",
		],
		[
			"left",
			"Левый край",
			0,
			"Отметьте край мотоцикла слева, без тени и подножки.",
		],
		[
			"right",
			"Правый край",
			0,
			"Отметьте край мотоцикла справа, включая держатель номера.",
		],
	];
	if (i % 4 === 0)
		list.push(
			[
				"first",
				"Ось левого колеса",
				0,
				"Укажите центр ступицы слева на фотографии.",
			],
			[
				"last",
				"Ось правого колеса",
				0,
				"Укажите центр ступицы справа на фотографии.",
			],
		);
	else if (i % 4 === 2)
		list.push([
			"center",
			"Центр шины",
			0,
			"Отметьте середину протектора ближнего колеса по горизонтали.",
		]);
	else
		list.push(
			[
				"edge",
				i % 4 === 1 ? "Левый край шины" : "Правый край шины",
				0,
				"Отметьте внешний край ближней шины на уровне оси.",
			],
			[
				"tyreTop",
				"Верх шины",
				1,
				"Укажите верхнюю точку резины ближнего колеса, без крыла.",
			],
		);
	return list.map(([key, label, axis, help]) => ({ key, label, axis, help }));
}
export function shot(i, points, h) {
	for (const { key, label } of markers(i)) {
		const p = points[key];
		if (!p) throw Error("Отметьте ориентир «" + label + "»");
		if (
			!Array.isArray(p) ||
			p.length !== 2 ||
			!p.every(Number.isFinite) ||
			p[0] < 0 ||
			p[0] > 1000 ||
			p[1] < 0 ||
			p[1] > h + 0.005
		)
			throw Error("Точка вне кадра");
	}
	const {
		ground: [, bottom],
		top: [, top],
		left: [left],
		right: [right],
	} = points;
	if (top >= bottom || left >= right) throw Error("Проверьте границы кадра");
	let x, span;
	if (i % 4 === 0) {
		const a = points.first[0],
			b = points.last[0];
		if (a >= b || a <= left || b >= right)
			throw Error("Проверьте центры обоих колёс");
		x = (a + b) / 2;
		span = b - a;
	} else if (i % 4 === 2) x = points.center[0];
	else {
		x = points.edge[0];
		span = bottom - points.tyreTop[1];
		if (span <= 0 || points.tyreTop[1] <= top)
			throw Error("Проверьте высоту ближней шины");
	}
	if (x < left - 1 || x > right + 1) throw Error("Колесо вне границ мотоцикла");
	const row = [x, bottom, top, left, right];
	if (span !== undefined) row.push(span);
	return row.map(round);
}
export function blank() {
	return {
		version: 1,
		brand: "",
		model: "",
		id: "",
		market: "",
		url: "",
		accent: "#245bf4",
		against: [],
		dimensions: Object.fromEntries(sizes.map((k) => [k, ""])),
		specs: Object.fromEntries(specs.map(([k]) => [k, ""])),
		frames: views.map((view) => ({
			view,
			points: {},
			color: null,
			mono: null,
		})),
	};
}
export function example(bike, other, embed) {
	const { gallery, dimensions } = bike;
	const draft = blank();
	for (const k of ["brand", "model", "id", "market", "url", "accent"])
		draft[k] = bike[k];
	draft.against = [other.id];
	for (const k of sizes)
		draft.dimensions[k] = dimensions[k].label ?? dimensions[k];
	for (const [k] of specs) draft.specs[k] = [bike.specs[k]].flat().join(" | ");
	draft.frames.forEach((f, i) => {
		const [x, y, t, l, r, ref] = gallery.shots[i];
		const middle = (y + t) / 2;
		const points = {
			ground: [x, y],
			top: [x, t],
			left: [l, middle],
			right: [r, middle],
		};
		const unit = ref / 1000;
		if (i % 4 === 0) {
			const half = (dimensions.wheelbase * unit) / 2;
			const ax = (x, d) => [round(x), round(y - (unit * d.diameter) / 2)];
			points.first = ax(x - half, i ? dimensions.rear : dimensions.front);
			points.last = ax(x + half, i ? dimensions.front : dimensions.rear);
			points.ground = [points.first[0], y];
		} else if (i % 4 === 2) points.center = [x, round(y - 60)];
		else {
			const diameter =
				unit * (i < 4 ? dimensions.front : dimensions.rear).diameter;
			const contact =
				gallery.shadow?.contact[i] ||
				x + (i % 4 === 1 ? 1 : -1) * diameter * 0.37;
			points.edge = [x, round(y - diameter / 2)];
			points.ground = [round(contact), y];
			points.tyreTop = [round(contact), round(y - diameter)];
		}
		f.points = points;
		f.color = embed(bike.photos[i], gallery);
		f.mono = embed(bike.monoPhotos[i], gallery);
	});
	return draft;
}
export function parseTyre(value) {
	const match = String(value)
		.trim()
		.match(/^(\d{2,3})\s*\/\s*(\d{2,3})\s*(?:ZR|R)?\s*(\d{2})$/i);
	if (!match || match.slice(1).some((n) => Number(n) <= 0))
		throw Error("Укажите размер шины в формате 120/70 ZR17");
	return tyre(...match.slice(1).map(Number));
}
export function validDraft(d) {
	if (
		d?.version !== 1 ||
		!Array.isArray(d.against) ||
		!d.against.every((v) => typeof v === "string") ||
		!d.dimensions ||
		!d.specs ||
		!Array.isArray(d.frames) ||
		d.frames.length !== views.length
	)
		throw Error("Неизвестный формат черновика");
	for (const k of ["brand", "model", "id", "market", "url", "accent"])
		if (typeof d[k] !== "string") throw Error("Проверьте данные модели");
	if (
		sizes.some((k) => !["string", "number"].includes(typeof d.dimensions[k])) ||
		specs.some(([k]) => typeof d.specs[k] !== "string")
	)
		throw Error("Некорректные данные модели");
	d.frames.forEach((f, i) => {
		if (
			f?.view !== views[i] ||
			!f.points ||
			typeof f.points !== "object" ||
			Array.isArray(f.points)
		)
			throw Error("Проверьте порядок ракурсов");
		for (const { key } of markers(i)) {
			const p = f.points[key];
			if (
				p !== undefined &&
				(!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))
			)
				throw Error("Некорректные точки");
		}
		for (const file of [f.color, f.mono]) {
			if (
				file &&
				(!Number.isInteger(file.width) ||
					!Number.isInteger(file.height) ||
					file.width <= 0 ||
					file.height <= 0 ||
					typeof file.src !== "string" ||
					!/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(file.src))
			)
				throw Error("Неверный формат фотографии");
		}
	});
	return d;
}
export function frameInfo(frame, i, ref) {
	const { color, mono, points } = frame;
	try {
		if (!color) throw Error("Загрузите цветной кадр");
		if (
			ref &&
			(color.width !== ref.width ||
				color.height !== ref.height ||
				color.src.startsWith("data:image/jpeg") !==
					ref.src.startsWith("data:image/jpeg"))
		)
			throw Error("Все цветные кадры должны быть одного размера и формата");
		const row = shot(i, points, (1000 * color.height) / color.width);
		if (!mono) return { row, error: "Добавьте Ч/Б кадр" };
		if (
			!mono.src.startsWith("data:image/webp;") ||
			mono.width !== color.width ||
			mono.height !== color.height
		)
			throw Error("Нужен Ч/Б WebP в размере оригинала");
		return { row };
	} catch (e) {
		return { error: e.message };
	}
}
export function details(d) {
	const dimensions = {};
	for (const k of sizes.slice(0, 4)) {
		const n = Number(d.dimensions[k]);
		if (!Number.isInteger(n) || n <= 0)
			throw Error("Заполните габариты и колёсную базу в мм");
		dimensions[k] = n;
	}
	for (const k of sizes.slice(4)) dimensions[k] = parseTyre(d.dimensions[k]);
	return dimensions;
}
export function issues(d, models) {
	const errors = [];
	if (!d.brand.trim() || !d.model.trim()) errors.push("Укажите марку и модель");
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id) || d.id.includes("-vs-"))
		errors.push("Для ID используйте a–z, цифры и дефисы, без -vs-");
	else if (models.some((m) => m.id === d.id))
		errors.push("Этот ID уже занят в каталоге");
	if (!/^#[a-f0-9]{6}$/i.test(d.accent)) errors.push("Выберите цвет модели");
	if (!d.market.trim()) errors.push("Укажите рынок");
	if (!/^https?:\/\//i.test(d.url) || !URL.canParse(d.url))
		errors.push("Добавьте ссылку на источник характеристик");
	try {
		details(d);
	} catch (e) {
		errors.push(e.message);
	}
	if (
		!d.against.length ||
		new Set(d.against).size !== d.against.length ||
		d.against.some((id) => !models.some((m) => m.id === id))
	)
		errors.push("Выберите модель из каталога для сравнения");
	for (const [k, label] of specs)
		if (typeof d.specs[k] !== "string" || d.specs[k].split("|").length > 2)
			errors.push("Проверьте поле «" + label + "»");
	return errors;
}
export function toModel(d, models) {
	validDraft(d);
	const errors = issues(d, models);
	if (errors.length) throw Error(errors.join(". "));
	const first = d.frames[0].color;
	const shots = d.frames.map((frame, i) => {
		const { row, error } = frameInfo(frame, i, first);
		if (error) throw Error(names[i] + " — " + error);
		return row;
	});
	const data = {
		id: d.id,
		brand: d.brand.trim(),
		model: d.model.trim(),
		accent: d.accent,
		format: first.src.startsWith("data:image/jpeg") ? "jpg" : "webp",
		market: d.market.trim(),
		url: d.url.trim(),
		notes: [],
		dimensions: details(d),
		specs: Object.fromEntries(
			specs.map(([k]) => {
				const values = d.specs[k]
					.split("|")
					.map((v) => v.trim())
					.filter(Boolean);
				return [k, values.length === 2 ? values : values[0] || "Не указано"];
			}),
		),
		gallery: { width: first.width, height: first.height, shots },
	};
	defineBike(data);
	return data;
}
