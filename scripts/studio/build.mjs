import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import { build } from "vite";
import { catalog } from "../../shared/catalog.ts";
import { views } from "../../shared/site.ts";
import { example } from "./model.mjs";

const result = await build({
	configFile: false,
	publicDir: false,
	plugins: [vue()],
	define: { "process.env.NODE_ENV": JSON.stringify("production") },
	build: {
		write: false,
		lib: {
			entry: "scripts/studio/main.mjs",
			name: "MotoMatchStudio",
			formats: ["iife"],
		},
	},
});
const files = result.flatMap(({ output }) => output);
const css = files.find((f) => f.fileName.endsWith(".css")).source;
const js = files.find((f) => f.type === "chunk").code;
function embed(file, { width, height }) {
	const mime = file.endsWith(".jpg") ? "jpeg" : "webp";
	return {
		width,
		height,
		src: `data:image/${mime};base64,${readFileSync(`public/${file}`, "base64")}`,
	};
}
const {
	models,
	featured: { bikes },
} = catalog;
const payload = {
	examples: bikes.map((bike, i) => example(bike, bikes[1 - i], embed)),
	models: models.map(({ id, name }) => ({ id, name })),
	thumbs: views.map((v) => embed(`images/angles/240/${v}.webp`, {}).src),
};
mkdirSync("outputs", { recursive: true });
writeFileSync(
	"outputs/MotoMatch-Studio.html",
	`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MotoMatch · Подготовка модели</title><style>${css}</style></head>
<body><div id="app"></div>
<script id="data" type="application/json">${JSON.stringify(payload).replaceAll("<", "\\u003c")}</script>
<script>${js.replaceAll("</script", "<\\/script")}</script>
<!-- ${readFileSync("public/fonts/LICENSE.txt", "utf8")} --></body></html>`,
);
console.log("outputs/MotoMatch-Studio.html");
