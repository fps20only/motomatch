import { base } from "../../shared/site";
export default defineEventHandler((event) => {
	setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");
	return `User-agent: *
Allow: /

Sitemap: ${base}sitemap.xml
`;
});
