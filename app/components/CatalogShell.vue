<script setup lang="ts">
import "../assets/catalog.css";
</script>
<template>
	<header>
		<div class="wrap head"><MotoMatchLogo href="/" /></div>
	</header>
	<main class="wrap catalog">
		<div class="catalog-nav">
			<a
				href="/compare/"
				:aria-current="$route.path.startsWith('/compare') ? 'page' : undefined"
				>Сравнения</a
			>
			<a
				href="/bikes/"
				:aria-current="$route.path.startsWith('/bikes') ? 'page' : undefined"
				>Мотоциклы</a
			>
		</div>
		<slot />
		<ComparisonRequest />
	</main>
</template>
