import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "playwright";
import { renderCovers } from "./src/plates.ts";
import { renderRows } from "./src/table.ts";
import { serve } from "./tests/serve.mjs";

const base = "https://motomatch.chernikov.pro/";
const read = (path) => readFileSync(path, "utf8").replace(/^\uFEFF/, "");
const data = (mime, path) =>
	`data:${mime};base64,${readFileSync(path, "base64")}`;
const write = (name, body) => writeFileSync(`dist/${name}`, body);
const fonts = [
	"@fontsource-variable/inter",
	"@fontsource/barlow-semi-condensed",
];
const fontLicenses = fonts
	.map((name) => read(`node_modules/${name}/LICENSE`))
	.join("\n\n");
const models = ["voge-r800", "cfmoto-675nk"];
const views = [
	"left",
	"front-left",
	"front",
	"front-right",
	"right",
	"rear-right",
	"rear",
	"rear-left",
];
const paths = models.map((model, i) =>
	views.map((view) => `images/${model}-${view}.${i ? "jpg" : "webp"}`),
);
const thumbs = views.map((view) => `images/voge-r800-${view}-small.webp`);
const assets = paths.map((list, b) =>
	list.map((_, n) => `assets/${b ? "c" : "v"}${n}.${b ? "jpg" : "webp"}`),
);
const template = read("src/index.html")
	.replace("<!--ROWS-->", renderRows)
	.replace("<!--COVERS-->", renderCovers);
const css = read("src/style.css");
const js = stripTypeScriptTypes(read("src/app.ts"));
function styles(standalone) {
	return css.replace(/FONT\((.*?)\)/g, (_, name) => {
		const path = `node_modules/${fonts[+name.startsWith("barlow")]}/files/${name}.woff2`;
		if (standalone) return data("font/woff2", path);
		copyFileSync(path, `dist/fonts/${name}.woff2`);
		return `fonts/${name}.woff2`;
	});
}
const title = template.match(/<title>(.*?)<\/title>/)[1];
const description = template.match(
	/<meta name="description" content="([^"]+)"/,
)[1];
const image = `${base}images/voge-r800-vs-cfmoto-675nk.jpg`;
const graph = {
	"@context": "https://schema.org",
	"@graph": [
		{
			"@type": "WebSite",
			"@id": `${base}#website`,
			url: base,
			name: "MotoMatch",
			inLanguage: "ru",
		},
		{
			"@type": "WebPage",
			"@id": `${base}#webpage`,
			url: base,
			name: title,
			description,
			inLanguage: "ru",
			isPartOf: { "@id": `${base}#website` },
			primaryImageOfPage: {
				"@type": "ImageObject",
				url: image,
				width: 1200,
				height: 630,
			},
			about: ["VOGE", "CFMOTO"].map((brand, b) => {
				const model = ["R800", "675NK"][b];
				return {
					"@type": "Motorcycle",
					name: `${brand} ${model}`,
					brand: { "@type": "Brand", name: brand },
					model,
					image: base + paths[b][0],
					sameAs: [
						"https://www.vogeglobal.com/r800",
						"https://cfmoto-moto.ru/product/cfmoto-675nk-abs/",
					][b],
				};
			}),
		},
	],
};
const meta = `<link rel="canonical" href="${base}">
<link rel="icon" type="image/svg+xml" href="icon.svg">
<link rel="preload" as="font" type="font/woff2" crossorigin href="fonts/barlow-semi-condensed-latin-800-italic.woff2">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="MotoMatch">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${base}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:alt" content="VOGE R800 и CFMOTO 675NK в профиль">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="VOGE R800 и CFMOTO 675NK в профиль">
<script type="application/ld+json">${JSON.stringify(graph)}</script>`;

mkdirSync("outputs", { recursive: true });
mkdirSync("dist/images", { recursive: true });
mkdirSync("dist/fonts", { recursive: true });
const offline = template
	.replace("<!--META-->", "")
	.replace(/ src="(?:VOGE|CFMOTO)_PHOTO"/g, "")
	.replace("/*STYLES*/", () => styles(true))
	.replace('"__DATA__"', () =>
		JSON.stringify(
			assets.map((list, b) =>
				list.map((path) => data(b ? "image/jpeg" : "image/webp", path)),
			),
		),
	)
	.replace("/*APP*/", () => js)
	.replace("<!--FONTS-->", () => `<!-- ${fontLicenses} -->`);
writeFileSync("outputs/MotoMatch.html", offline);
for (const [b, list] of paths.entries()) {
	for (const [i, name] of list.entries())
		copyFileSync(assets[b][i], `dist/${name}`);
}
for (const [i, name] of thumbs.entries())
	copyFileSync(`assets/thumb${i}.webp`, `dist/${name}`);
write("fonts/LICENSE.txt", fontLicenses);
write("style.css", styles(false));
write("app.js", js);
write(
	"index.html",
	template
		.replace("<!--META-->", () => meta)
		.replace("VOGE_PHOTO", paths[0][0])
		.replace("CFMOTO_PHOTO", paths[1][0])
		.replace(
			"<style>/*STYLES*/</style>",
			'<link rel="stylesheet" href="style.css">',
		)
		.replace('"__DATA__"', () => JSON.stringify([...paths, thumbs]))
		.replace("<script>/*APP*/</script>", '<script src="app.js" defer></script>')
		.replace("<!--FONTS-->", ""),
);
write(
	"icon.svg",
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect width="56" height="56" rx="12" fill="#245bf4"/><path transform="translate(5 13)" fill="white" d="M0 28 13 2h9L9 28zm13 0L26 2h9l-3 14L41 2h5v26h-8V17l-7 11h-7l2-11-5 11Z"/></svg>`,
);
write(
	"robots.txt",
	`User-agent: *
Allow: /

Sitemap: ${base}sitemap.xml
`,
);
write(
	"sitemap.xml",
	`<?xml version="1.0" encoding="UTF-8"?>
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
`,
);

// Render a social card from the same page, with the original photos and fonts.
const browser = await chromium.launch(
	existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
);
const host = await serve();
try {
	const page = await browser.newPage({
		viewport: { width: 1200, height: 630 },
		reducedMotion: "reduce",
	});
	await page.goto(host.url);
	await page.locator(".shot").first().waitFor();
	await page.locator("#color").click();
	await page.addStyleTag({
		content: `
header{height:92px}nav,.tools,.hint,#rails{display:none}
.brand{font-size:38px}.brand svg{width:53px;height:36px}
.head{display:flex;justify-content:space-between}
.head:after{content:"Сравнение мотоциклов";font-size:25px;font-weight:600}
.studio{height:538px}h1{font-size:60px;margin-top:30px}
#stage{height:340px;margin-top:19px}
.under{font-size:23px;font-weight:630;display:grid;grid-template-columns:1fr 1fr;text-align:center}
.under:before{content:"798 см³   ·   70 кВт   ·   81 Н·м"}
.under:after{content:"674 см³   ·   70 кВт   ·   70 Н·м"}
`,
	});
	await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all(
			[...document.querySelectorAll(".frame img")].map((img) => img.decode()),
		);
	});
	await page.screenshot({
		path: `dist/${image.slice(base.length)}`,
		type: "jpeg",
		quality: 93,
	});
} finally {
	host.close();
	await browser.close();
}
