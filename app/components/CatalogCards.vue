<script setup lang="ts">
import type { Listing } from "../../shared/catalog";
import { photoSources } from "../../shared/responsive";

defineProps<{ items: Listing[] }>();
</script>
<template>
	<div class="cards">
		<a class="card" v-for="item in items" :key="item.path" :href="item.path">
			<div class="lineup">
				<template v-for="(bike, i) in item.models" :key="bike.id">
					<b v-if="i">vs</b>
					<span
						><span class="bikeName" :style="{ '--accent': bike.accent }">{{
							bike.name
						}}</span>
						<span class="card-photo photo-halo" :style="bike.frame"
							><img
								sizes="(max-width: 680px) 90vw, 520px"
								:srcset="photoSources(bike.photo, bike.width)"
								:src="bike.photo"
								:width="bike.width"
								:height="bike.height"
								alt=""
								loading="lazy"
							></span
						>
						<small v-if="item.models.length === 1">{{ bike.summary }}</small>
					</span>
				</template>
			</div>
		</a>
	</div>
</template>
