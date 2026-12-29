<script setup lang="ts">
import { at } from "../../../shared/at";
import { photoSources } from "../../../shared/responsive";
import { highlights } from "../../../shared/site";

const id = String(useRoute().params.id);
const { data } = await useAsyncData(`bike-${id}`, async () => {
	const { catalog, comparisons } = await import("../../../shared/catalog");
	const bike = catalog.models.find((b) => b.id === id);
	if (!bike) return null;
	return {
		bike,
		items: comparisons.filter((c) => c.models.some((model) => model.id === id)),
	};
});
if (!data.value)
	throw createError({ statusCode: 404, statusMessage: "Motorcycle not found" });
const { bike, items } = data.value;
const photo = at(bike.photos, 0);
const { width, height } = bike.gallery;
pageMeta({
	path: bike.path,
	title: `${bike.name} — характеристики, фото и сравнения | MotoMatch`,
	description: `${bike.name} — ${highlights(bike)}. Размеры, снаряжённая масса, шасси и оснащение. Сравнения с другими мотоциклами.`,
	photo,
	alt: `${bike.name} в профиль`,
	width,
	height,
	about: [motorcycle(bike)],
});
</script>
<template>
	<CatalogShell>
		<h1>
			<span class="bikeName" :style="{ '--accent': bike.accent }">{{
				bike.name
			}}</span>
		</h1>
		<div class="profile">
			<div class="photo-halo">
				<img
					sizes="(max-width: 680px) 115vw, 780px"
					:srcset="photoSources(`/${photo}`, width)"
					:src="`/${photo}`"
					:width="width"
					:height="height"
					:alt="`${bike.name} в профиль`"
				>
			</div>
			<div>
				<p>{{ highlights(bike) }}</p>
				<a href="#specs">Характеристики ↓</a>
			</div>
		</div>
		<template v-if="items.length"
			><h2>Сравнения с {{ bike.name }}</h2>
			<CatalogCards :items="items" /></template
		>
		<section id="specs"><SpecsTable :bikes="[bike]" /></section>
		<section id="sources">
			<h2>Источники</h2>
			<BikeSources :bikes="[bike]" />
		</section>
	</CatalogShell>
</template>
