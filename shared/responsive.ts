export const photoWidths = [768, 1280];

export function photoVariant(src: string, width: number) {
	return src
		.replace("images/", `images/sizes/${width}/`)
		.replace(/\.jpg$/, ".webp");
}

export function photoSources(src: string, width: number) {
	if (src.startsWith("data:")) return;
	const smaller = photoWidths
		.filter((size) => size < width)
		.map((size) => `${photoVariant(src, size)} ${size}w`);
	return [...smaller, `${src} ${width}w`].join(", ");
}
