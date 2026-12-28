<script setup lang="ts">
import { onMounted, ref } from "vue";
import { comparisons } from "../utils/table";

const categories = [
	"Основные",
	"Двигатель",
	"Габариты",
	"Шасси",
	"Оснащение",
	"Все",
];

const category = ref(categories.length - 1);
onMounted(() => {
	category.value = 0;
});
</script>

<template>
	<h2>Характеристики</h2>
	<fieldset class="tabs" aria-label="Группа характеристик">
		<button
			v-for="(label, i) in categories"
			:key="label"
			type="button"
			:aria-pressed="i === category"
			@click="category = i"
		>
			{{ label }}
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
				:hidden="
					category !== categories.length - 1 && !item.groups.includes(category)
				"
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
