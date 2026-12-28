<script setup lang="ts">
import { computed, ref } from "vue";
import type { Bike } from "../../shared/site";
import { buildTable } from "../utils/table";
import { useUrlState } from "../utils/useUrlState";

const { bikes } = defineProps<{ bikes: [Bike] | [Bike, Bike] }>();
const comparisons = buildTable(bikes);
function rowsFor(id: number | null) {
	return id === null
		? comparisons
		: comparisons.filter((item) => item.groups.includes(id));
}
const overview = [
	{ id: 0, label: "Основные", slug: undefined },
	{ id: null, label: "Все", slug: "all" },
];
const sections = [
	{ id: 1, label: "Двигатель", slug: "engine" },
	{ id: 2, label: "Габариты", slug: "dimensions" },
	{ id: 3, label: "Шасси", slug: "chassis" },
	{ id: 4, label: "Оснащение", slug: "equipment" },
];
const filters = [
	{ name: "overview", label: "Обзор характеристик", items: overview },
	{ name: "sections", label: "По разделам", items: sections },
].map((group) => ({
	...group,
	items: group.items.map((item) => ({
		...item,
		count: rowsFor(item.id).length,
	})),
}));

// Keep the full table readable before hydration and without JavaScript.
const category = ref<number | null>(null);
// For shared specifications, the first non-overview group owns the row in “Все”.
const allSections = sections.map(({ id, label }) => ({
	id,
	label,
	rows: comparisons.filter(
		(item) => item.groups.find((group) => group !== 0) === id,
	),
}));
const tableGroups = computed(() => {
	const selected = category.value;
	if (selected === null) return allSections;
	return [
		{
			id: selected,
			label: "",
			rows: rowsFor(selected),
		},
	];
});
const tabs = [...overview, ...sections];
useUrlState(
	(params) => {
		const tab = tabs.find((item) => item.slug === params.get("specs"));
		category.value = tab ? tab.id : 0;
	},
	() => ({ specs: tabs.find((item) => item.id === category.value)?.slug }),
);
</script>

<template>
	<h2>Характеристики</h2>
	<div class="tabs">
		<template v-for="group in filters" :key="group.name">
			<span
				v-if="group.name === 'sections'"
				class="section-label"
				aria-hidden="true"
				>{{
					group.label
				}}</span
			>
			<fieldset :class="group.name" :aria-label="group.label">
				<button
					v-for="{ id, label, count } in group.items"
					:key="label"
					type="button"
					:aria-description="`Количество параметров — ${count}`"
					:aria-pressed="category === id"
					@click="category = id"
				>
					<span>{{ label }}</span>
					<span class="spec-count" aria-hidden="true">{{ count }}</span>
				</button>
			</fieldset>
		</template>
	</div>
	<table>
		<thead>
			<tr>
				<th scope="col">Параметр</th>
				<th v-for="bike in bikes" :key="bike.id" scope="col">
					<span class="bikeName" :style="{ '--accent': bike.accent }">{{
						bike.name
					}}</span>
				</th>
			</tr>
		</thead>
		<tbody v-for="group in tableGroups" :key="group.id">
			<tr v-if="group.label">
				<th scope="rowgroup" :colspan="bikes.length + 1" class="spec-heading">
					{{ group.label }}
				</th>
			</tr>
			<tr v-for="item in group.rows" :key="item.label">
				<th scope="row">{{ item.label }}</th>
				<td
					v-for="cell in item.cells"
					:key="cell.bike.id"
					:data-bike="cell.bike.id"
					:style="{ '--accent': cell.bike.accent }"
				>
					<div class="reading">
						<span class="value">{{ cell.value }}</span>
						<small v-if="cell.note">{{ cell.note }}</small>
						<span v-if="cell.badge" class="advantage">
							<svg aria-hidden="true"><use href="#advantage" /></svg>
							<span class="sr">Преимущество </span>{{ cell.badge }}
						</span>
					</div>
					<span v-if="cell.width" class="bar" aria-hidden="true"
						><i :style="{ width: cell.width }"></i></span
					>
				</td>
			</tr>
		</tbody>
	</table>
</template>
