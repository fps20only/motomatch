<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { Comparison, GalleryImages } from "../../shared/site";
import BikeGallery from "./BikeGallery.vue";
import BikeSources from "./BikeSources.vue";
import ComparisonRequest from "./ComparisonRequest.vue";
import GalleryIcons from "./GalleryIcons.vue";
import MotoMatchLogo from "./MotoMatchLogo.vue";
import SpecsTable from "./SpecsTable.vue";
import StudioFilters from "./StudioFilters.vue";
import ThemePicker from "./ThemePicker.vue";

const { comparison, images, offline } = defineProps<{
	comparison: Comparison;
	images: GalleryImages;
	offline?: boolean;
}>();
const { bikes, topics } = comparison;
const mounted = ref(false);
onMounted(() => {
	mounted.value = true;
});
</script>

<template>
	<div :class="{ static: !mounted }">
		<GalleryIcons />
		<header>
			<div class="wrap head">
				<MotoMatchLogo />
				<ThemePicker />
			</div>
		</header>
		<StudioFilters />
		<main>
			<BikeGallery :bikes="bikes" :images="images" />
			<section class="wrap" id="specs">
				<SpecsTable :bikes="bikes" />
				<article
					v-if="topics.length"
					class="summary"
					aria-labelledby="differences"
				>
					<h2 id="differences">
						Чем отличаются {{ bikes[0].name }} и {{ bikes[1].name }}?
					</h2>
					<div class="topics">
						<div v-for="topic in topics" :key="topic.title">
							<h3>{{ topic.title }}</h3>
							<p v-for="paragraph in topic.paragraphs" :key="paragraph">
								{{ paragraph }}
							</p>
						</div>
					</div>
				</article>
				<div v-if="!offline" class="references related">
					<a href="/compare/">Все сравнения →</a>
					<a
						v-for="bike in bikes"
						:key="bike.id"
						:href="bike.path"
						class="bikeName"
						:style="{ '--accent': bike.accent }"
						>{{
							bike.name
						}}</a
					>
				</div>
			</section>
			<section class="wrap" id="sources">
				<h2>Источники</h2>
				<BikeSources :bikes="bikes" />
				<p>
					В профиль масштаб задан по колёсной базе, в ракурсах ¾ — по высоте
					ближнего колеса. В ракурсах ¾ мотоциклы совмещены по внешнему краю
					ближней шины. Спереди и сзади высота от земли до верхней точки зеркал
					пропорциональна высоте из таблицы. Из-за разной перспективы снимков
					одинаковые по размеру шины могут выглядеть по-разному.
				</p>
				<p>
					Оснащение зависит от рынка и года выпуска. «Не указано» означает, что
					в каталоге нет информации об этой функции.
				</p>
				<ComparisonRequest />
				<footer class="project-links">
					<a href="#compare">К сравнению ↑</a>
					<a
						href="https://github.com/fps20only/motomatch"
						target="_blank"
						rel="noopener"
						>Код на GitHub <svg aria-hidden="true"><use href="#ext" /></svg></a
					>
				</footer>
			</section>
		</main>
	</div>
</template>
