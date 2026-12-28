import { type Bike, base } from "../../shared/site";
export function motorcycle(bike: Bike) {
	return {
		"@type": "Motorcycle",
		"@id": `${base + bike.path.slice(1)}#motorcycle`,
		name: bike.name,
		brand: { "@type": "Brand", name: bike.brand },
		model: bike.model,
		image: base + bike.photos[0],
		sameAs: bike.url,
	};
}
type PageInfo = {
	path: string;
	title: string;
	description: string;
	photo: string;
	alt: string;
	about?: ReturnType<typeof motorcycle>[];
	width?: number;
	height?: number;
};
export function pageMeta({
	path,
	title,
	description,
	photo,
	alt,
	about,
	width = 1200,
	height = 630,
}: PageInfo) {
	const url = new URL(path, base).href;
	const image = base + photo;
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
				"@id": `${url}#webpage`,
				url,
				name: title,
				description,
				inLanguage: "ru",
				isPartOf: { "@id": `${base}#website` },
				primaryImageOfPage: {
					"@type": "ImageObject",
					url: image,
					width,
					height,
				},
				about,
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
		ogUrl: url,
		ogType: "website",
		ogLocale: "ru_RU",
		ogSiteName: "MotoMatch",
		ogImage: image,
		ogImageWidth: width,
		ogImageHeight: height,
		ogImageType: photo.endsWith(".webp") ? "image/webp" : "image/jpeg",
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
			{ rel: "canonical", href: url },
			{
				rel: "icon",
				type: "image/x-icon",
				sizes: "16x16 32x32 48x48",
				href: "/favicon.ico",
			},
			{
				rel: "icon",
				type: "image/svg+xml",
				sizes: "any",
				href: "/icon.svg?v=2",
			},
			{
				rel: "apple-touch-icon",
				sizes: "180x180",
				href: "/apple-touch-icon.png",
			},
		],
		script: [
			{ type: "application/ld+json", textContent: JSON.stringify(graph) },
		],
	});
}
