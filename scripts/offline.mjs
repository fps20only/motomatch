import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import { build } from "vite";
import { catalog } from "../shared/catalog.ts";
import { angleThumbnails } from "../shared/site.ts";
import { themeScript } from "../shared/theme.ts";

const slug = process.argv[2];
const comparison = slug
	? catalog.comparisons.find((item) => item.slug === slug)
	: catalog.featured;
if (!comparison) throw Error("Пара не найдена: " + slug);
const { bikes } = comparison;

// The file:// viewer uses the same Vue tree as Nuxt, bundled with local assets.
const result = await build({
	configFile: false,
	publicDir: false,
	plugins: [vue()],
	define: { "process.env.NODE_ENV": JSON.stringify("production") },
	build: {
		write: false,
		lib: {
			entry: "scripts/standalone.mjs",
			name: "MotoMatch",
			formats: ["iife"],
		},
	},
});
const files = result.flatMap(({ output }) => output);
const css = files.find((file) => file.fileName.endsWith(".css")).source;
const js = files.find((file) => file.type === "chunk").code;
function embed(file) {
	const mime = file.endsWith(".jpg") ? "jpeg" : "webp";
	return `data:image/${mime};base64,${readFileSync(`public/${file}`, "base64")}`;
}
const images = {
	photos: bikes.map((bike) => bike.photos.map(embed)),
	monoPhotos: bikes.map((bike) => bike.monoPhotos.map(embed)),
	thumbs: angleThumbnails((_, dense) => ({ src: embed(dense) })),
};
const licenses = readFileSync("public/fonts/LICENSE.txt", "utf8");
mkdirSync("outputs", { recursive: true });
writeFileSync(
	slug ? `outputs/${comparison.slug}.html` : "outputs/MotoMatch.html",
	`<!doctype html>
<html lang="ru"><head>
<meta charset="UTF-8">
<script>${themeScript}</script>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${readFileSync("public/icon.svg", "base64")}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${bikes.map((bike) => bike.name).join(" и ")} | MotoMatch</title>
<style>${css}</style></head>
<body><div id="app"></div>
<script type="application/json" id="images">${JSON.stringify({ images, comparison }).replaceAll("<", "\\u003c")}</script>
<script>${js.replaceAll("</script", "<\\/script")}</script>
<!-- ${licenses} -->
</body></html>`,
);
