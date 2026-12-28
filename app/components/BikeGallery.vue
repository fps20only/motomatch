<script setup lang="ts">
import { computed } from "vue";
import { at } from "../utils/at";
import { useGallery } from "../utils/useGallery";

defineProps<{ images: string[][] }>();
const {
	state,
	mono,
	mounted,
	zoomed,
	wide,
	showScale,
	hint,
	models,
	labels,
	names,
	choose,
	setZoom,
	reset,
	focusView,
	pointerDown,
	pointerMove,
	stopDrag,
} = useGallery();
const titles = names.map(
	(name) => name.charAt(0).toUpperCase() + name.slice(1),
);
const suffix = (b: number) => (state.linked ? "" : ` ${models[b]}`);
const zoomTitle = computed(() => (zoomed.value ? "Отдалить" : "Приблизить"));
const viewTitle = computed(() =>
	wide.value ? "Выйти из полноэкранного режима" : "На весь экран",
);
</script>
<template>
	<section id="compare" aria-label="Визуальное сравнение">
		<div class="studio" :class="{ merged: state.mode !== 'pair', zoomed }">
			<div class="tools wrap">
				<label class="toggle" title="Поворачивать оба мотоцикла вместе"
					><input id="sync" type="checkbox" v-model="state.linked"><span></span
					>Синхронно</label
				>
				<fieldset class="modes" aria-label="Режим сравнения">
					<button
						type="button"
						data-mode="pair"
						:aria-pressed="state.mode === 'pair'"
						@click="
							state.mode = 'pair';
							setZoom(false);
						"
					>
						<svg aria-hidden="true"><use href="#side" /></svg>Рядом
					</button>
					<button
						type="button"
						data-mode="wipe"
						:aria-pressed="state.mode === 'wipe'"
						@click="
							state.mode = 'wipe';
							setZoom(false);
						"
					>
						<svg aria-hidden="true"><use href="#split" /></svg>Шторка
					</button>
					<button
						type="button"
						data-mode="blend"
						:aria-pressed="state.mode === 'blend'"
						@click="
							state.mode = 'blend';
							setZoom(false);
						"
					>
						<svg aria-hidden="true"><use href="#layers" /></svg>Наложение
					</button>
				</fieldset>
				<div class="actions">
					<fieldset class="tones segments" aria-label="Цвет фотографий">
						<button
							type="button"
							id="mono"
							:aria-pressed="mono"
							@click="mono = true"
							aria-label="Чёрно-белая окраска без маркировки"
							title="Чёрно-белая окраска без маркировки"
						>
							Ч/Б
						</button>
						<button
							type="button"
							id="color"
							:aria-pressed="!mono"
							@click="mono = false"
							title="Заводская окраска"
						>
							Цвет
						</button>
					</fieldset>
					<button
						type="button"
						class="round"
						id="reset"
						@click="reset"
						title="Сбросить вид"
						aria-label="Сбросить вид"
					>
						<svg aria-hidden="true"><use href="#undo" /></svg>
					</button>
					<button
						type="button"
						class="round"
						id="magnify"
						@click="setZoom(!zoomed)"
						:title="zoomTitle"
						:aria-label="zoomTitle"
					>
						<svg aria-hidden="true">
							<use :href="zoomed ? '#minus' : '#zoom'" />
						</svg>
					</button>
					<button
						type="button"
						class="round"
						id="full"
						@click="focusView"
						:title="viewTitle"
						:aria-label="viewTitle"
					>
						<svg aria-hidden="true">
							<use :href="wide ? '#close' : '#expand'" />
						</svg>
					</button>
				</div>
			</div>
			<div class="arena">
				<h1>
					<span class="sr">Сравнение мотоциклов </span
					><span class="bikeName v">VOGE R800</span>
					<span class="versus">VS</span>
					<span class="bikeName c">CFMOTO 675NK</span>
				</h1>
				<div
					id="stage"
					ref="stage"
					:class="state.mode"
					:style="{ '--cut': `${state.cut}%` }"
					@pointerdown="pointerDown"
					@pointermove="pointerMove"
					@lostpointercapture="stopDrag"
				>
					<div
						v-for="(model, b) in models"
						:key="model"
						class="cell"
						:data-id="b"
						:style="{
							opacity:
								state.mode === 'blend'
									? b
										? state.fade / 100
										: 1 - state.fade / 100
									: 1,
						}"
					>
						<div class="frame">
							<div v-if="b === 0" class="shade"></div>
							<img
								draggable="false"
								width="2560"
								:height="b ? 1707 : 2048"
								fetchpriority="high"
								:src="at(at(images, b), at(state.angles, b))"
								:alt="`${model}, вид ${names[at(state.angles, b)]}`"
								:data-index="at(state.angles, b)"
							>
						</div>
					</div>
					<div class="divider" :hidden="state.mode !== 'wipe'">
						<span class="grab"
							><svg aria-hidden="true"><use href="#swipe" /></svg></span
						>
					</div>
					<input
						class="wipeRange"
						type="range"
						min="0"
						max="100"
						v-model.number="state.cut"
						:aria-valuetext="`VOGE ${state.cut}%, CFMOTO ${100 - state.cut}%`"
						:hidden="state.mode !== 'wipe'"
						aria-label="Положение шторки"
					>
				</div>
			</div>
			<div class="under">
				<div id="scalePicker" :hidden="!showScale">
					<span>Масштаб</span>
					<fieldset class="segments" aria-label="Масштаб спереди и сзади">
						<button
							type="button"
							data-scale="height"
							:aria-pressed="state.scale === 'height'"
							@click="state.scale = 'height'"
							title="По высоте мотоцикла от земли до зеркал"
						>
							По высоте
						</button>
						<button
							type="button"
							data-scale="tyres"
							:aria-pressed="state.scale === 'tyres'"
							@click="state.scale = 'tyres'"
							title="По ширине ближайшей шины"
						>
							По шинам
						</button>
					</fieldset>
				</div>
				<div class="hint" :hidden="showScale || state.mode === 'blend'">
					<svg aria-hidden="true">
						<use :href="zoomed || state.mode === 'wipe' ? '#swipe' : '#turn'" />
					</svg><span>{{ hint }}</span>
				</div>
				<label class="opacity" :hidden="state.mode !== 'blend'"
					>R800<input
						type="range"
						min="0"
						max="100"
						v-model.number="state.fade"
						aria-label="Видимость CFMOTO"
					><span>675NK</span></label
				>
			</div>
		</div>
		<div id="rails" class="wrap">
			<template v-if="mounted">
				<div v-for="b in state.linked ? [0] : [0, 1]" :key="b" class="rail">
					<strong
						v-if="!state.linked"
						class="bikeName"
						:class="b ? 'c' : 'v'"
						>{{
							b ? "675NK" : "R800"
						}}</strong
					>
					<button
						type="button"
						class="round"
						:aria-label="`Предыдущий ракурс${suffix(b)}`"
						@click="choose(b, at(state.angles, b) - 1)"
					>
						<svg aria-hidden="true"><use href="#prev" /></svg>
					</button>
					<fieldset
						class="strip"
						:aria-label="state.linked ? 'Общий ракурс' : models[b]"
					>
						<button
							type="button"
							v-for="(label, a) in labels"
							:key="a"
							class="shot"
							:title="titles[a]"
							:aria-label="titles[a] + suffix(b)"
							:aria-pressed="at(state.angles, b) === a"
							@click="choose(b, a)"
						>
							<span class="thumb"
								><img
									draggable="false"
									alt=""
									:data-b="b"
									:data-a="a"
									:src="at(b === 0 && images[2] ? images[2] : at(images, b), a)"
								></span
							>{{ label }}
						</button>
					</fieldset>
					<button
						type="button"
						class="round"
						:aria-label="`Следующий ракурс${suffix(b)}`"
						@click="choose(b, at(state.angles, b) + 1)"
					>
						<svg aria-hidden="true"><use href="#next" /></svg>
					</button>
				</div>
			</template>
		</div>
		<div class="sr" id="status" role="status">
			{{
				models
					.map((model, b) => `${model}, вид ${names[at(state.angles, b)]}`)
					.join(". ")
			}}
		</div>
	</section>
</template>
