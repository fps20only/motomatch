import { catalog } from "./shared/catalog.ts";
export default defineNuxtConfig({
	compatibilityDate: "2025-07-15",
	devtools: { enabled: false },
	telemetry: false,
	css: ["~/assets/style.css"],
	features: { inlineStyles: false },
	experimental: { appManifest: false },
	nitro: {
		prerender: {
			routes: ["/", ...catalog.routes, "/robots.txt", "/sitemap.xml"],
			failOnError: true,
		},
	},
});
