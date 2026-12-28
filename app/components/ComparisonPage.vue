<script setup lang="ts">
import { webImages } from "../../shared/site";

const { slug } = defineProps<{ slug?: string }>();
const { data } = await useAsyncData(
	`comparison-${slug ?? "featured"}`,
	async () => {
		const { catalog } = await import("../../shared/catalog");
		return slug
			? (catalog.comparisons.find((item) => item.slug === slug) ?? null)
			: catalog.featured;
	},
);
const comparison = data.value;
if (!comparison)
	throw createError({ statusCode: 404, statusMessage: "Comparison not found" });
const { bikes, path, card, description } = comparison;
const names = bikes.map((bike) => bike.name).join(" и ");
const images = webImages(bikes);
pageMeta({
	path,
	title: `${names} — сравнение характеристик и фото | MotoMatch`,
	description,
	photo: card,
	alt: `${names} в профиль`,
	about: bikes.map(motorcycle),
});
</script>
<template
	><MotoMatch :comparison="comparison" :images="images" /></template
>
