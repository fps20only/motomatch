import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { catalog } from "../shared/catalog.ts";
import { highlights } from "../shared/site.ts";
import { serve } from "../tests/serve.mjs";

// Normal builds reuse reviewed cards. A new pair still gets a complete
// static output even if its card has not yet been committed.
const missing = process.argv.includes("--missing");
const pairs = catalog.comparisons.filter(
	({ card }) => !missing || !existsSync(`.output/public/${card}`),
);
if (!pairs.length) process.exit(0);
const browser = await chromium.launch(
	existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
);
const host = await serve();
try {
	const page = await browser.newPage({
		colorScheme: "light",
		viewport: { width: 1200, height: 630 },
		reducedMotion: "reduce",
	});
	for (const { path, card, bikes } of pairs) {
		const response = await page.goto(new URL(path, host.url).href);
		if (!response?.ok())
			throw Error(`Не найдена страница ${path}. Выполните npm run generate.`);
		await page.locator(".shot").first().waitFor();
		await page.locator("#color").click();
		await page.addStyleTag({
			content: `
header{height:92px}.tools,.hint,#rails,.head .theme-picker{display:none}
header .head .brand svg{width:216px}
.head{display:flex;justify-content:space-between}
.head:after{content:"Сравнение мотоциклов";font-size:25px;font-weight:600}
.studio{height:538px}h1{font-size:60px;margin-top:30px}
#stage{height:340px;margin-top:19px}
.under{font-size:23px;font-weight:630;display:grid;grid-template-columns:1fr 1fr;text-align:center}
.under:before{content:${JSON.stringify(highlights(bikes[0]))}}
.under:after{content:${JSON.stringify(highlights(bikes[1]))}}
`,
		});
		await page.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all(
				[...document.querySelectorAll(".frame img")].map((img) => img.decode()),
			);
		});
		await page.screenshot({
			path: `${missing ? ".output/public" : "public"}/${card}`,
			type: "jpeg",
			quality: 93,
		});
	}
} finally {
	host.close();
	await browser.close();
}
