import { catalog } from "../../shared/catalog";
import { base } from "../../shared/site";
export default defineEventHandler((event) => {
	setResponseHeader(event, "Content-Type", "application/xml; charset=utf-8");
	const pages = catalog.routes.map((path) => {
		const pair = catalog.comparisons.find((item) => item.path === path);
		const model = catalog.models.find((item) => item.path === path);
		const photos = pair
			? pair.bikes.flatMap((b) => b.photos)
			: (model?.photos.slice(0, 1) ?? []);
		return `<url><loc>${new URL(path, base).href}</loc>${photos.map((file) => `<image:image><image:loc>${base}${file}</image:loc></image:image>`).join("")}</url>`;
	});
	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.join("\n")}
</urlset>`;
});
