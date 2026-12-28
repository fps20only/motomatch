<script setup lang="ts">
import { onMounted, ref } from "vue";
import { comparisons } from "../utils/table";

const categories = [
	"Основные",
	"Преимущества",
	"Двигатель",
	"Габариты",
	"Шасси",
	"Оснащение",
	"Все",
];

const category = ref(categories.length - 1);
const differences = ref(false);
onMounted(() => {
	category.value = 0;
});
function visible(item: (typeof comparisons)[number]) {
	const index = category.value;
	if (index === 1) return Boolean(item.advantage);
	const group = index > 1 ? index - 1 : index;
	return (
		(index === categories.length - 1 || item.groups.includes(group)) &&
		(!differences.value || !item.equal)
	);
}
</script>

<template>
	<div class="specHead">
		<h2>Характеристики</h2>
		<label class="toggle" :hidden="category === 1"
			><input id="diff" v-model="differences" type="checkbox"><span></span
			>Только отличия</label
		>
	</div>
	<fieldset class="tabs" aria-label="Группа характеристик">
		<button
			v-for="(label, i) in categories"
			:key="label"
			type="button"
			:aria-pressed="i === category"
			@click="category = i"
		>
			<svg v-if="i === 1" aria-hidden="true"><use href="#advantage" /></svg>{{
				label
			}}
		</button>
	</fieldset>
	<table>
		<thead>
			<tr>
				<th scope="col">Параметр</th>
				<th scope="col"><span class="bikeName v">VOGE R800</span></th>
				<th scope="col"><span class="bikeName c">CFMOTO 675NK</span></th>
			</tr>
		</thead>
		<tbody>
			<tr
				v-for="item in comparisons"
				:key="item.label"
				:hidden="!visible(item)"
			>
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
