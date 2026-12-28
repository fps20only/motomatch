<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { comparisons } from "../utils/table";

const overview = [
	{
		id: 0,
		label: "Основные",
		count: comparisons.filter((item) => item.groups.includes(0)).length,
	},
	{ id: null, label: "Все", count: comparisons.length },
];
const sections = [
	{ id: 1, label: "Двигатель" },
	{ id: 2, label: "Габариты" },
	{ id: 3, label: "Шасси" },
	{ id: 4, label: "Оснащение" },
];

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
			rows: comparisons.filter((item) => item.groups.includes(selected)),
		},
	];
});
onMounted(() => {
	category.value = 0;
});
</script>

<template>
	<h2>Характеристики</h2>
	<div class="tabs">
		<fieldset class="overview" aria-label="Обзор характеристик">
			<button
				v-for="{ id, label, count } in overview"
				:key="label"
				type="button"
				:aria-description="`Количество параметров — ${count}`"
				:aria-pressed="category === id"
				@click="category = id"
			>
				{{ label
				}}<span class="spec-count" aria-hidden="true">{{ count }}</span>
			</button>
		</fieldset>
		<fieldset class="sections" aria-label="По разделам">
			<span class="section-label" aria-hidden="true">По разделам</span>
			<button
				v-for="{ id, label } in sections"
				:key="id"
				type="button"
				:aria-pressed="category === id"
				@click="category = id"
			>
				{{ label }}
			</button>
		</fieldset>
	</div>
	<table>
		<thead>
			<tr>
				<th scope="col">Параметр</th>
				<th scope="col"><span class="bikeName v">VOGE R800</span></th>
				<th scope="col"><span class="bikeName c">CFMOTO 675NK</span></th>
			</tr>
		</thead>
		<tbody v-for="group in tableGroups" :key="group.id">
			<tr v-if="group.label">
				<th scope="rowgroup" colspan="3" class="spec-heading">
					{{ group.label }}
				</th>
			</tr>
			<tr v-for="item in group.rows" :key="item.label">
				<th scope="row">{{ item.label }}</th>
				<td v-for="(cell, i) in item.cells" :key="i" :class="i ? 'c' : 'v'">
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
