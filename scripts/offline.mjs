import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import { build } from "vite";
import { bikes, paths, thumbs } from "../shared/site.ts";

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
	photos: paths.map((row) => row.map(embed)),
	thumbs: thumbs.map((row) => row.map(({ dense }) => ({ src: embed(dense) }))),
};
const licenses = readFileSync("public/fonts/LICENSE.txt", "utf8");
mkdirSync("outputs", { recursive: true });
writeFileSync(
	"outputs/MotoMatch.html",
	`<!doctype html>
<html lang="ru"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${bikes.map((bike) => bike.name).join(" и ")} | MotoMatch</title>
<style>${css}</style></head>
<body><div id="app"></div>
<script type="application/json" id="images">${JSON.stringify(images)}</script>
<script>${js.replaceAll("</script", "<\\/script")}</script>
<!-- ${licenses} -->
</body></html>`,
);
