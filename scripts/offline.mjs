import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import { build } from "vite";
import { paths } from "../shared/site.ts";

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
const photos = paths.map((list, b) =>
	list.map(
		(file) =>
			`data:image/${b ? "jpeg" : "webp"};base64,${readFileSync(`public/${file}`, "base64")}`,
	),
);
const licenses = readFileSync("public/fonts/LICENSE.txt", "utf8");
mkdirSync("outputs", { recursive: true });
writeFileSync(
	"outputs/MotoMatch.html",
	`<!doctype html>
<html lang="ru"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>VOGE R800 и CFMOTO 675NK | MotoMatch</title>
<style>${css}</style></head>
<body><div id="app"></div>
<script type="application/json" id="images">${JSON.stringify(photos)}</script>
<script>${js.replaceAll("</script", "<\\/script")}</script>
<!-- ${licenses} -->
</body></html>`,
);
