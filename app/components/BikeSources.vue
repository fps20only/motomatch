<script setup lang="ts">
import type { Bike } from "../../shared/site";

defineProps<{ bikes: Bike[] }>();
</script>
<template>
	<div class="references">
		<a
			v-for="bike in bikes"
			:key="bike.id"
			:href="bike.url"
			target="_blank"
			rel="noopener"
			>{{ bike.name }} · {{ bike.market }}
			<svg aria-hidden="true" viewBox="0 0 24 24">
				<path d="M6 18 18 6M7 6h11v11" />
			</svg></a
		>
	</div>
	<template v-for="bike in bikes" :key="bike.id">
		<p v-for="note in bike.notes" :key="note.url">
			{{ note.before
			}}<a :href="note.url" target="_blank" rel="noopener">{{
				note.label
			}}</a>{{ note.after }}
		</p>
	</template>
</template>
