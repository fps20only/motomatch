import { base, paths } from "../../shared/site";
export default defineEventHandler((event) => {
	setResponseHeader(event, "Content-Type", "application/xml; charset=utf-8");
	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
 <url>
  <loc>${base}</loc>
  ${paths
		.flat()
		.map(
			(path) =>
				`<image:image><image:loc>${base}${path}</image:loc></image:image>`,
		)
		.join("\n  ")}
 </url>
</urlset>
`;
});
