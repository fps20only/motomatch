<script setup lang="ts">
import { computed } from "vue";
import { at } from "../../shared/at";
import { photoSources } from "../../shared/responsive";
import type { GalleryImages, Pair } from "../../shared/site";
import { useGallery } from "../utils/useGallery";

const props = defineProps<{ bikes: Pair; images: GalleryImages }>();
const { bikes } = props;
const sameBrand = bikes[0].brand === bikes[1].brand;
const firstLabel = sameBrand ? bikes[0].name : bikes[0].brand;
const secondLabel = sameBrand ? bikes[1].name : bikes[1].brand;
const {
	staticFrames,
	state,
	mono,
	photos,
	photoSizes,
	mounted,
	zoomed,
	wide,
	hint,
	heldBy,
	rememberButton,
	comparisonValue,
	names,
	choose,
	setZoom,
	reset,
	focusView,
	pointerDown,
	pointerMove,
	stopDrag,
} = useGallery(bikes, props.images);
const titles = names.map(
	(name) => name.charAt(0).toUpperCase() + name.slice(1),
);
const zoomTitle = computed(() => (zoomed.value ? "Отдалить" : "Приблизить"));
const viewTitle = computed(() =>
	wide.value ? "Выйти из полноэкранного режима" : "На весь экран",
);
</script>
<template>
	<section
		id="compare"
		aria-label="Визуальное сравнение"
		@pointerdown="rememberButton"
	>
		<div class="studio" :class="{ merged: state.mode !== 'pair', zoomed }">
			<div class="tools wrap">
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
					<template v-for="(bike, i) in bikes" :key="bike.id">
						<span v-if="i" class="versus"> vs </span>
						<span class="bikeName" :style="{ '--accent': bike.accent }">{{
							bike.name
						}}</span>
					</template>
				</h1>
				<div
					id="stage"
					ref="stage"
					:class="state.mode"
					:style="{ '--cut': `${state.cut}%` }"
					@pointerdown="pointerDown"
					@pointermove="pointerMove"
					@pointerup="stopDrag"
					@pointercancel="stopDrag"
					@lostpointercapture="stopDrag"
				>
					<div class="photos photo-halo">
						<div
							v-for="(bike, b) in bikes"
							:key="bike.id"
							class="cell"
							:data-id="b"
							:style="{
								opacity:
									state.mode === 'blend'
										? b
											? comparisonValue / 100
											: 1 - comparisonValue / 100
										: 1,
							}"
						>
							<div class="frame" :style="staticFrames[b]">
								<div v-if="bike.gallery.shadow" class="shade"></div>
								<img
									draggable="false"
									:width="bike.gallery.width"
									:height="bike.gallery.height"
									fetchpriority="high"
									:sizes="photoSizes"
									:srcset="
										photoSources(
											at(at(photos, b), state.angle),
											bike.gallery.width,
										)
									"
									:src="at(at(photos, b), state.angle)"
									:alt="`${bike.name}, вид ${names[state.angle]}`"
									:data-index="state.angle"
									:data-source-format="bike.format"
								>
							</div>
						</div>
					</div>
					<div class="divider" :hidden="state.mode !== 'wipe'">
						<span class="grab"
							><svg aria-hidden="true"><use href="#swipe" /></svg></span
						>
					</div>
					<input
						v-if="state.mode !== 'pair'"
						class="stageRange"
						type="range"
						min="0"
						max="100"
						v-model.number="comparisonValue"
						:aria-describedby="
							state.mode === 'blend' ? 'galleryHint' : undefined
						"
						:aria-valuetext="
							state.mode === 'wipe'
								? `${firstLabel} ${state.cut}%, ${secondLabel} ${100 - state.cut}%`
								: `${firstLabel} ${100 - comparisonValue}%, ${secondLabel} ${comparisonValue}%`
						"
						:aria-label="
							state.mode === 'wipe'
								? 'Положение шторки'
								: `Видимость ${secondLabel}`
						"
					>
				</div>
			</div>
			<div class="under">
				<div class="hint" id="galleryHint">
					<svg aria-hidden="true">
						<use
							:href="
								state.mode === 'blend'
									? '#move'
									: zoomed || state.mode === 'wipe'
										? '#swipe'
										: '#turn'
							"
						/>
					</svg>
					<span v-if="heldBy">
						Отпустите, чтобы увидеть {{ bikes[1].name }}
					</span>
					<span v-else>
						{{ hint }}
						<span v-if="state.mode === 'blend'" id="blendHint"
							>Удерживайте <span class="spaceHint">пробел или </span>фото для
							сравнения</span
						>
					</span>
				</div>
			</div>
		</div>
		<div id="rails" class="wrap">
			<div v-if="mounted" class="rail">
				<button
					type="button"
					class="round"
					aria-label="Предыдущий ракурс"
					@click="choose(state.angle - 1)"
				>
					<svg aria-hidden="true"><use href="#prev" /></svg>
				</button>
				<fieldset class="strip" aria-label="Общий ракурс">
					<button
						type="button"
						v-for="(title, a) in titles"
						:key="a"
						class="shot"
						:title="title"
						:aria-label="title"
						:aria-pressed="state.angle === a"
						@click="choose(a)"
					>
						<span class="thumb">
							<img
								draggable="false"
								alt=""
								decoding="async"
								fetchpriority="low"
								width="240"
								height="168"
								v-bind="
									at(images.thumbs, a)[state.angle === a ? 'active' : 'regular']
								"
							>
						</span>
					</button>
				</fieldset>
				<button
					type="button"
					class="round"
					aria-label="Следующий ракурс"
					@click="choose(state.angle + 1)"
				>
					<svg aria-hidden="true"><use href="#next" /></svg>
				</button>
			</div>
		</div>
		<div class="sr" id="status" role="status">
			{{
				bikes
					.map((bike) => `${bike.name}, вид ${names[state.angle]}`)
					.join(". ")
			}}
		</div>
	</section>
</template>
