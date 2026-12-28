<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import BikeGallery from "./BikeGallery.vue";
import ComparisonRequest from "./ComparisonRequest.vue";
import GalleryIcons from "./GalleryIcons.vue";
import SpecsTable from "./SpecsTable.vue";

defineProps<{ images: string[][] }>();
const mounted = ref(false);
const current = ref("#compare");
function activeLink() {
	const sources = document.getElementById("sources");
	const specs = document.getElementById("specs");
	if (!sources || !specs) return;
	const atEnd =
		window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
	current.value =
		atEnd || sources.getBoundingClientRect().top < 140
			? "#sources"
			: specs.getBoundingClientRect().top < 130
				? "#specs"
				: "#compare";
}
onMounted(() => {
	mounted.value = true;
	activeLink();
	window.addEventListener("scroll", activeLink, { passive: true });
});
onUnmounted(() => window.removeEventListener("scroll", activeLink));
</script>

<template>
	<div :class="{ static: !mounted }">
		<GalleryIcons />
		<header>
			<div class="wrap head">
				<a class="brand" href="#compare" aria-label="MotoMatch">
					<svg viewBox="0 0 46 30" aria-hidden="true">
						<path
							d="M0 28 13 2h9L9 28zm13 0L26 2h9l-3 14L41 2h5v26h-8V17l-7 11h-7l2-11-5 11Z"
						/>
					</svg
					>MotoMatch</a
				>
				<nav aria-label="Разделы">
					<a :class="{ current: current === '#compare' }" href="#compare"
						>Сравнение</a
					><a :class="{ current: current === '#specs' }" href="#specs"
						>Характеристики</a
					><a :class="{ current: current === '#sources' }" href="#sources"
						>Источники</a
					>
				</nav>
			</div>
		</header>
		<main>
			<BikeGallery :images="images" />
			<section class="wrap" id="specs">
				<SpecsTable />
				<article class="summary" aria-labelledby="differences">
					<h2 id="differences">Чем отличаются VOGE R800 и CFMOTO 675NK?</h2>
					<div class="topics">
						<div>
							<h3>Двигатель и обороты</h3>
							<p>
								Оба мотоцикла развивают 70&nbsp;кВт. Двухцилиндровый VOGE R800
								выходит на пик мощности при 9&nbsp;000&nbsp;об/мин,
								трёхцилиндровый CFMOTO 675NK — при 11&nbsp;000&nbsp;об/мин.
							</p>
							<p>
								У R800 максимальный крутящий момент на 11&nbsp;Н·м больше и
								достигается на 1&nbsp;750&nbsp;об/мин раньше. Чтобы сравнить
								тягу на низких оборотах, нужны графики момента обоих двигателей.
							</p>
						</div>
						<div>
							<h3>Посадка и габариты</h3>
							<p>
								Высота седла одинаковая — 810&nbsp;мм. В снаряжённом состоянии
								R800 весит 188&nbsp;кг, а 675NK — 189&nbsp;кг.
							</p>
							<p>
								Если в гараже мало места, сравните габариты. CFMOTO короче на
								90&nbsp;мм, а VOGE у́же на 69&nbsp;мм. Дорожный просвет у 675NK
								на 5&nbsp;мм больше — 145&nbsp;мм против 140&nbsp;мм.
							</p>
						</div>
						<div>
							<h3>Бак и оснащение</h3>
							<p>
								В бак VOGE входит 16,5&nbsp;л, в бак CFMOTO — 15&nbsp;л. Чтобы
								узнать, какой мотоцикл проедет дальше на одной заправке, нужно
								также сравнить расход топлива в одинаковых условиях.
							</p>
							<p>
								У R800 экран диагональю 7 дюймов, у 675NK — 5 дюймов. Для обеих
								моделей заявлены ABS, контроль тяги и рулевой демпфер.
							</p>
						</div>
					</div>
				</article>
			</section>
			<section class="wrap" id="sources">
				<h2>Источники</h2>
				<div class="references">
					<a
						href="https://www.vogeglobal.com/r800"
						target="_blank"
						rel="noopener"
						>VOGE R800 · Глобальная версия
						<svg aria-hidden="true"><use href="#ext" /></svg></a
					>
					<a
						href="https://cfmoto-moto.ru/product/cfmoto-675nk-abs/"
						target="_blank"
						rel="noopener"
						>CFMOTO 675NK · Россия
						<svg aria-hidden="true"><use href="#ext" /></svg></a
					>
				</div>
				<p>
					Фотографии 675NK в цвете Tundra Grey взяты из
					<a href="https://cfmotoitaly.it/675nk/" target="_blank" rel="noopener"
						>каталога CFMOTO Italia</a
					>. Характеристики приведены для российской версии 675NK и глобальной
					версии R800.
				</p>
				<p>
					Одна клетка сетки соответствует примерно 10 см, пять клеток — 50 см.
					Под названием каждой модели указаны длина, ширина и высота по
					каталогу. Угол отсчитывается от вида спереди (0°) до вида сзади
					(180°). Для ракурсов ¾ указан ориентировочный угол.
				</p>
				<p>
					В профиль масштаб задан по колёсной базе, спереди и сзади — по высоте
					до зеркал. В ракурсах ¾ масштаб задан по диаметру ближнего колеса, а
					мотоциклы совмещены по внешнему краю шины. Из-за перспективы дальние
					детали на снимках выглядят меньше.
				</p>
				<p>
					В обоих каталогах указано 70 кВт. Марки по-разному округляют мощность
					в лошадиных силах. Для обеих моделей приведена снаряжённая масса. У
					CFMOTO это 189 кг по
					<a
						href="https://cfmoto-moto.ru/wp-content/uploads/2025/02/cf675nk_2025_na-sajt.pdf#page=11"
						target="_blank"
						rel="noopener"
						>руководству владельца, с. 11</a
					>. В карточке 675NK указана сухая масса 173 кг.
				</p>
				<p>
					Размер дисплея R800 и данные о вилке приведены по
					<a
						href="https://www.vogeglobal.com/voge-r800-mech-inspired-design"
						target="_blank"
						rel="noopener"
						>обзору VOGE</a
					>. Для максимальной скорости взято значение из таблицы R800 (200
					км/ч). В обзоре VOGE указано 210 км/ч.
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
