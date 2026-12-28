<script setup lang="ts">
const { data } = await useAsyncData("models", async () => {
	const { models, catalog } = await import("../../../shared/catalog");
	return {
		items: models,
		photo: catalog.featured.card,
		alt: catalog.featured.title,
	};
});
if (!data.value) throw createError({ statusCode: 500 });
pageMeta({
	path: "/bikes/",
	title: "Каталог мотоциклов с фото и характеристиками | MotoMatch",
	description:
		"Выберите мотоцикл, чтобы посмотреть его характеристики, источники и сравнения с другими моделями.",
	photo: data.value.photo,
	alt: data.value.alt,
});
</script>
<template
	><CatalogShell
		><h1>Мотоциклы</h1>
		<CatalogCards v-if="data" :items="data.items" /></CatalogShell
	></template
>
