<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
	size: { width: number; height: number; ground: number; metre: number };
	pair: boolean;
}>();

// Keep fractional spacing until the final render. Rounding each cell would
// accumulate a visible error towards the edges of the photograph.
const lines = computed(() => {
	const { width, height, ground, metre } = props.size;
	const step = metre / 10;
	let major = "";
	let minor = "";
	function draw(index: number, path: string) {
		if (index % 5 === 0) major += path;
		else minor += path;
	}
	if (step > 0) {
		const count = Math.floor(width / (2 * step));
		for (let i = -count; i <= count; i++) {
			draw(i, `M${width / 2 + i * step} 0V${height}`);
		}
		for (let i = Math.ceil((ground - height) / step); i * step <= ground; i++) {
			if (i !== 0) draw(i, `M0 ${ground - i * step}H${width}`);
		}
	}
	return { major, minor };
});
</script>

<template>
	<div class="photo-grid" aria-hidden="true">
		<div v-for="i in pair ? 2 : 1" :key="i" class="grid-panel">
			<svg class="grid-plane" shape-rendering="crispEdges" aria-hidden="true">
				<path :d="lines.minor" stroke="#c7cfd9" stroke-opacity=".34" />
				<path :d="lines.major" stroke="#afbac8" stroke-opacity=".52" />
				<path
					:d="`M0 ${size.ground}H${size.width}`"
					stroke="#929fb2"
					stroke-opacity=".8"
				/>
			</svg>
		</div>
		<div
			v-for="height in [0.5, 1]"
			:key="height"
			class="grid-height"
			:style="{ top: `${size.ground - height * size.metre}px` }"
		>
			<span>{{ height === 1 ? "1 м" : "0,5 м" }}</span>
			<span>{{ height === 1 ? "1 м" : "0,5 м" }}</span>
		</div>
	</div>
</template>
