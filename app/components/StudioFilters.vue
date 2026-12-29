<script setup lang="ts">
// Front and rear photos show more of the floor behind the tyres.
const masks = [
	{ id: "studio-clear", floor: false, height: "100%" },
	{ id: "studio-floor", floor: true, height: "71%" },
	{ id: "studio-end", floor: true, height: "61%" },
];
</script>
<template>
	<svg width="0" height="0" aria-hidden="true" style="position: absolute;">
		<defs>
			<!-- Preserve bright details inside the silhouette, excluding the grey floor on JPEGs. -->
			<filter
				v-for="{ id, floor, height } in masks"
				:key="id"
				:id="id"
				color-interpolation-filters="sRGB"
				x="0%"
				y="0%"
				width="100%"
				height="100%"
			>
				<feColorMatrix
					:values="
						floor
							? '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.6 -1.6 -1.6 2.95 0'
							: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2 -2 -2 4.65 0'
					"
					result="body"
				/>
				<feColorMatrix
					in="SourceGraphic"
					values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4 -4 -4 11.6 0"
					result="detail"
				/>
				<feGaussianBlur stdDeviation="1.1" />
				<feComponentTransfer :height="height">
					<feFuncA type="linear" slope="3.7" intercept="-2.36" />
				</feComponentTransfer>
				<feComposite in2="detail" operator="in" />
				<feComposite in2="body" operator="over" />
				<feComposite in="SourceGraphic" operator="in" result="bike" />
				<template v-if="floor">
					<feColorMatrix
						in="SourceGraphic"
						values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.5 -0.5 -0.5 1.48 0"
						result="shadow"
					/>
					<feComposite in="bike" in2="shadow" operator="over" />
				</template>
			</filter>
		</defs>
	</svg>
</template>
