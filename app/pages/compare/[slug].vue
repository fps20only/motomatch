<script setup lang="ts">
const slug = String(useRoute().params.slug);
</script>
<template
	><ComparisonPage :slug="slug" /></template
>
