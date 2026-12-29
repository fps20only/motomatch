<script setup lang="ts">
import { ref } from "vue";

defineProps<{ href?: string }>();
const slant = "skewX(-12)";
const divider = `translate(0 24) ${slant}`;
const sweeping = ref(false);
function preview(event: PointerEvent) {
	if (
		event.pointerType !== "touch" &&
		window.matchMedia(
			"(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
		).matches
	)
		sweeping.value = true;
}
</script>

<template>
	<a
		class="brand"
		:class="{ sweeping }"
		:href="href ?? '#compare'"
		@pointerenter="preview"
		@animationend="sweeping = false"
		@animationcancel="sweeping = false"
	>
		<span class="sr">MotoMatch</span>
		<svg viewBox="0 0 216 48" aria-hidden="true">
			<defs>
				<path
					id="mm-m"
					d="M0 24V0h8l4 10 4-10h8v24h-6.5V10l-4 10h-3l-4-10v14Z"
				/>
				<path
					id="mm-o"
					fill-rule="evenodd"
					d="M7 0h8q7 0 7 7v10q0 7-7 7H7q-7 0-7-7V7q0-7 7-7Zm2 5.5q-2 0-2 2v9q0 2 2 2h4q2 0 2-2v-9q0-2-2-2Z"
				/>
				<path id="mm-t" d="M0 0h20v6h-6.5v18h-7V6H0Z" />
				<g id="mm-logo" :transform="`translate(6 12) ${slant}`">
					<g fill="currentColor">
						<use href="#mm-m" />
						<use href="#mm-o" x="26" />
						<use href="#mm-t" x="49" />
						<use href="#mm-o" x="70" />
					</g>
					<use href="#mm-m" x="95" />
					<path
						fill-rule="evenodd"
						d="M120 24l7-24h10l7 24h-7.5l-1-4.5h-7l-1 4.5Zm9.7-10h4.6L132 5Z"
					/>
					<use href="#mm-t" x="143" />
					<path
						d="M171 0h8q7 0 7 7v3h-7V8q0-2.5-2-2.5h-4q-2 0-2 2v9q0 2 2 2h4q2 0 2-2.5v-2h7v3q0 7-7 7h-8q-7 0-7-7V7q0-7 7-7Z"
					/>
					<path d="M188 0h7v9h7V0h7v24h-7v-9h-7v9h-7Z" />
				</g>
				<clipPath id="mm-reveal" :transform="divider">
					<rect class="sweep" x="-216" y="-24" width="216" height="48" />
				</clipPath>
			</defs>
			<use href="#mm-logo" />
			<use
				href="#mm-logo"
				clip-path="url(#mm-reveal)"
				fill="var(--ink)"
				color="var(--brand-blue)"
			/>
			<g class="sweep handle">
				<g :transform="divider">
					<path d="M0 -20v40" stroke="white" stroke-width="4" />
					<path d="M0 -20v40" stroke="var(--brand-blue)" stroke-width="2" />
				</g>
				<circle cy="24" r="9" stroke="white" stroke-width="1.5" />
				<path
					d="m-2.5 21.5-2.5 2.5 2.5 2.5m5-5 2.5 2.5-2.5 2.5"
					fill="none"
					stroke="white"
					stroke-width="1.5"
				/>
			</g>
		</svg>
	</a>
</template>

<style scoped>
.brand {
	display: inline-flex;
	align-items: center;
	min-height: 44px;
	color: var(--ink);
}
.brand svg {
	width: clamp(136px, 14.5vw, 180px);
	height: auto;
	fill: var(--brand-blue);
	stroke: none;
	overflow: visible;
	pointer-events: none;
}
.handle {
	opacity: 0;
}
@media (hover: hover) and (pointer: fine) and (
		prefers-reduced-motion: no-preference
	) {
	.sweeping .sweep {
		transform-box: view-box;
		animation: wipe 700ms ease-in-out 2 alternate;
	}
}
@keyframes wipe {
	from {
		transform: translateX(0);
		opacity: 0;
	}
	15%,
	85% {
		opacity: 1;
	}
	to {
		transform: translateX(100%);
		opacity: 0;
	}
}
</style>
