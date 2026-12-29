import { catalog } from "./shared/catalog.ts";
import { themeScript } from "./shared/theme.ts";
export default defineNuxtConfig({
	compatibilityDate: "2025-07-15",
	devtools: { enabled: false },
	telemetry: false,
	app: {
		head: { script: [{ innerHTML: themeScript, tagPriority: "critical" }] },
	},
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
