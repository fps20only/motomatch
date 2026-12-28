<script setup lang="ts">
const { data } = await useAsyncData("comparisons", async () => {
	const { comparisons, catalog } = await import("../../../shared/catalog");
	return {
		items: comparisons,
		photo: catalog.featured.card,
		alt: catalog.featured.title,
	};
});
if (!data.value) throw createError({ statusCode: 500 });
pageMeta({
	path: "/compare/",
	title: "Сравнение мотоциклов по фото и характеристикам | MotoMatch",
	description:
		"Выберите пару мотоциклов. Сравните их в восьми ракурсах, наложите фотографии друг на друга и проверьте характеристики.",
	photo: data.value.photo,
	alt: data.value.alt,
});
</script>
<template
	><CatalogShell
		><h1>Сравнения мотоциклов</h1>
		<CatalogCards v-if="data" :items="data.items" /></CatalogShell
	></template
>
