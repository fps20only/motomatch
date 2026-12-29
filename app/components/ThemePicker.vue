<script setup lang="ts">
import { onMounted, ref } from "vue";
import { themeKey } from "../../shared/theme";

const options = [
	{
		id: "system",
		name: "Системная",
		path: "M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 18v3m-4 0h8",
	},
	{
		id: "light",
		name: "Светлая",
		path: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.7 1.7m11.4 11.4 1.7 1.7M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7",
	},
	{
		id: "dark",
		name: "Тёмная",
		path: "M21 13.2A9.2 9.2 0 1 1 10.8 3 7.3 7.3 0 0 0 21 13.2Z",
	},
] as const;
type Theme = (typeof options)[number]["id"];
const selected = ref<Theme>();
onMounted(() => {
	const { theme } = document.documentElement.dataset;
	selected.value = theme === "light" || theme === "dark" ? theme : "system";
});
function choose(id: Theme) {
	selected.value = id;
	const root = document.documentElement;
	if (id === "system") delete root.dataset.theme;
	else root.dataset.theme = id;
	try {
		if (id === "system") localStorage.removeItem(themeKey);
		else localStorage.setItem(themeKey, id);
	} catch {
		// The current page still works when storage is blocked.
	}
}
</script>
<template>
	<fieldset v-if="selected" class="theme-picker" aria-label="Тема оформления">
		<span v-for="option in options" :key="option.id">
			<input
				type="radio"
				name="theme"
				:aria-label="option.name"
				:title="`${option.name} тема`"
				:value="option.id"
				:checked="selected === option.id"
				@change="choose(option.id)"
			>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path :d="option.path" />
			</svg>
		</span>
	</fieldset>
</template>
<style scoped>
.theme-picker {
	display: flex;
	margin-left: auto;
	padding: 3px;
	border: 1px solid var(--line);
	background: var(--panel);
	border-radius: 24px;
}
span {
	position: relative;
	display: grid;
	place-items: center;
}
input {
	appearance: none;
	width: 40px;
	height: 34px;
	margin: 0;
	background: transparent;
	border-radius: 20px;
}
svg {
	position: absolute;
	width: 18px;
	height: 18px;
	color: var(--muted);
}
input:hover + svg {
	color: var(--ink);
}
input:checked {
	background: var(--surface);
	box-shadow:
		0 1px 5px #0002,
		inset 0 0 0 1px var(--line);
}
input:checked + svg {
	color: var(--blue);
}
@media (max-width: 680px) {
	input {
		width: 36px;
		height: 32px;
	}
	svg {
		width: 17px;
		height: 17px;
	}
}
@media (forced-colors: active) {
	input:checked {
		outline: 2px solid Highlight;
	}
}
</style>
