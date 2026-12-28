<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { Pair } from "../../shared/site";
import { renderCovers } from "../utils/plates";

const props = defineProps<{ bikes: Pair }>();
const covers = ref("");
onMounted(() => {
	covers.value = renderCovers(props.bikes);
});
</script>

<template>
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width="0"
		height="0"
		aria-hidden="true"
		style="position: absolute;"
	>
		<defs>
			<filter id="soft-edge" x="-25%" y="-50%" width="150%" height="200%">
				<feGaussianBlur stdDeviation="0.85" />
			</filter>
			<g v-html="covers" />
			<filter
				id="pearl"
				color-interpolation-filters="sRGB"
				x="0%"
				y="0%"
				width="100%"
				height="100%"
			>
				<feColorMatrix
					in="SourceGraphic"
					values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -28 37 -9 0 -0.12"
					result="yellow"
				/>
				<feMorphology in="yellow" operator="dilate" radius="1" result="paint" />
				<feColorMatrix in="SourceGraphic" type="saturate" values="0" />
				<feComponentTransfer>
					<feFuncR
						type="table"
						tableValues="0 .11 .22 .34 .465 .605 .772 .905 1"
					/>
					<feFuncG
						type="table"
						tableValues="0 .11 .22 .34 .465 .605 .772 .905 1"
					/>
					<feFuncB
						type="table"
						tableValues="0 .11 .22 .34 .465 .605 .772 .905 1"
					/>
				</feComponentTransfer>
				<feComposite in2="paint" operator="in" />
				<feComposite in2="SourceGraphic" operator="atop" />
			</filter>
			<filter
				id="graphite"
				color-interpolation-filters="sRGB"
				x="0%"
				y="0%"
				width="100%"
				height="100%"
			>
				<feColorMatrix
					in="SourceGraphic"
					values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -7 0 7 0 -0.85"
					result="stripe"
				/>
				<feColorMatrix in="SourceGraphic" type="saturate" values="0" />
				<feComposite in2="stripe" operator="in" />
				<feComposite in2="SourceGraphic" operator="atop" />
			</filter>
			<symbol id="advantage" viewBox="0 0 24 24">
				<circle cx="12" cy="12" r="9.5" />
				<path d="m7.6 12 3 3 5.9-6" />
			</symbol>
			<symbol id="side" viewBox="0 0 24 24">
				<rect x="2.5" y="4.5" width="7.5" height="15" rx="1.6" />
				<rect x="14" y="4.5" width="7.5" height="15" rx="1.6" />
			</symbol>
			<symbol id="split" viewBox="0 0 24 24">
				<path
					d="M12 2v20M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M16 5h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4M5 12h3m8 0h3"
				/>
			</symbol>
			<symbol id="layers" viewBox="0 0 24 24">
				<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5" />
			</symbol>
			<symbol id="expand" viewBox="0 0 24 24">
				<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5" />
			</symbol>
			<symbol id="close" viewBox="0 0 24 24">
				<path d="m6 6 12 12M6 18 18 6" />
			</symbol>
			<symbol id="undo" viewBox="0 0 24 24">
				<path d="M3 4v6h6M3.5 10a8.6 8.6 0 1 1 1 7" />
			</symbol>
			<symbol id="swipe" viewBox="0 0 24 24">
				<path d="M3 12h18m-5-5 5 5-5 5M8 7l-5 5 5 5" />
			</symbol>
			<symbol id="move" viewBox="0 0 24 24">
				<path
					d="M2 12h20M12 2v20M5 9l-3 3 3 3m14-6 3 3-3 3M9 5l3-3 3 3M9 19l3 3 3-3"
				/>
			</symbol>
			<symbol id="prev" viewBox="0 0 24 24">
				<path d="m14.5 6-6 6 6 6" />
			</symbol>
			<symbol id="next" viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6" /></symbol>
			<symbol id="turn" viewBox="0 0 24 24">
				<path
					d="M6 9c-2.5.8-4 2-4 3.5C2 15 6.5 17 12 17s10-2 10-4.5S17.5 8 12 8h-1m3-3-3 3 3 3"
				/>
			</symbol>
			<symbol id="chain" viewBox="0 0 24 24">
				<path
					d="m10 13.5 4-4M8 16H7a5 5 0 0 1 0-10h4M16 8h1a5 5 0 0 1 0 10h-4"
					transform="rotate(-25 12 12)"
				/>
			</symbol>
			<symbol id="ext" viewBox="0 0 24 24">
				<path d="M6 18 18 6M7 6h11v11" />
			</symbol>
			<symbol id="zoom" viewBox="0 0 24 24">
				<circle cx="10.5" cy="10.5" r="7" />
				<path d="m16 16 5 5M7.5 10.5h6M10.5 7.5v6" />
			</symbol>
			<symbol id="minus" viewBox="0 0 24 24">
				<circle cx="10.5" cy="10.5" r="7" />
				<path d="m16 16 5 5M7.5 10.5h6" />
			</symbol>
		</defs>
	</svg>
</template>
