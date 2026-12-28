<script setup lang="ts">
import { base, card, images, paths } from "../shared/site";
import MotoMatch from "./components/MotoMatch.vue";
import { at } from "./utils/at";

const title =
	"VOGE R800 и CFMOTO 675NK — сравнение характеристик и фото | MotoMatch";
const description =
	"Чем отличаются VOGE R800 и CFMOTO 675NK при одинаковой мощности 70 кВт? Сравните крутящий момент, массу, габариты и оснащение. Фото в восьми ракурсах.";
const image = base + card;
const alt = "VOGE R800 и CFMOTO 675NK в профиль";
const graph = {
	"@context": "https://schema.org",
	"@graph": [
		{
			"@type": "WebSite",
			"@id": `${base}#website`,
			url: base,
			name: "MotoMatch",
			inLanguage: "ru",
		},
		{
			"@type": "WebPage",
			"@id": `${base}#webpage`,
			url: base,
			name: title,
			description,
			inLanguage: "ru",
			isPartOf: { "@id": `${base}#website` },
			primaryImageOfPage: {
				"@type": "ImageObject",
				url: image,
				width: 1200,
				height: 630,
			},
			about: ["VOGE", "CFMOTO"].map((brand, b) => {
				const model = ["R800", "675NK"][b];
				return {
					"@type": "Motorcycle",
					name: `${brand} ${model}`,
					brand: { "@type": "Brand", name: brand },
					model,
					image: base + at(at(paths, b), 0),
					sameAs: [
						"https://www.vogeglobal.com/r800",
						"https://cfmoto-moto.ru/product/cfmoto-675nk-abs/",
					][b],
				};
			}),
		},
	],
};

useSeoMeta({
	title,
	description,
	robots: "index,follow,max-image-preview:large",
	themeColor: "#245bf4",
	ogTitle: title,
	ogDescription: description,
	ogUrl: base,
	ogType: "website",
	ogLocale: "ru_RU",
	ogSiteName: "MotoMatch",
	ogImage: image,
	ogImageWidth: 1200,
	ogImageHeight: 630,
	ogImageType: "image/jpeg",
	ogImageAlt: alt,
	twitterCard: "summary_large_image",
	twitterTitle: title,
	twitterDescription: description,
	twitterImage: image,
	twitterImageAlt: alt,
});
useHead({
	htmlAttrs: { lang: "ru" },
	link: [
		{ rel: "canonical", href: base },
		{ rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
	],
	script: [{ type: "application/ld+json", textContent: JSON.stringify(graph) }],
});
</script>
<template>
	<MotoMatch :images="images" />
</template>
