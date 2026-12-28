import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { card } from "../shared/site.ts";
import { serve } from "../tests/serve.mjs";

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
		path: `public/${card}`,
		type: "jpeg",
		quality: 93,
	});
} finally {
	host.close();
	await browser.close();
}
