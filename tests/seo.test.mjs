import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { serve } from "./serve.mjs";

const origin = "https://motomatch.chernikov.pro/";
let host;
let browser;
before(async () => {
	host = await serve();
	browser = await chromium.launch(
		existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
	);
});
after(async () => {
	host.close();
	await browser.close();
});
async function visit(t, js) {
	const p = await browser.newPage({
		javaScriptEnabled: js,
		reducedMotion: "reduce",
		viewport: { width: 390, height: 844 },
	});
	const issues = [];
	p.on("pageerror", (e) => issues.push(e.message));
	p.on("requestfailed", (req) => issues.push(req.url()));
	p.on("response", (response) => {
		if (!response.ok() || !response.url().startsWith(host.url))
			issues.push(response.url());
	});
	p.setDefaultTimeout(4000);
	t.after(async () => {
		await p.close();
		assert.deepEqual(issues, []);
	});
	await p.goto(host.url);
	return p;
}
test("Initial HTML is readable without scripts and names the canonical host", async (t) => {
	const p = await visit(t, false);
	assert.equal(await p.locator("h1").count(), 1);
	assert.match(await p.locator("h1").textContent(), /VOGE R800.*CFMOTO 675NK/);
	assert.equal(await p.locator("tbody tr:visible").count(), 32);
	assert.equal(
		await p
			.locator(".frame img")
			.evaluateAll(
				(images) =>
					images.filter((i) => i.complete && i.naturalWidth > 0 && i.alt)
						.length,
			),
		2,
	);
	assert.equal(await p.locator(".tools").isVisible(), false);
	assert.equal(await p.locator(".summary h3").count(), 3);
	const repo = p.getByRole("link", { name: "Код на GitHub" });
	assert.equal(await repo.isVisible(), true);
	assert.equal(
		await repo.getAttribute("href"),
		"https://github.com/fps20only/motomatch",
	);
	assert.equal(
		await p.locator('link[rel="canonical"]').getAttribute("href"),
		origin,
	);
	assert.equal(
		await p.locator('meta[property="og:url"]').getAttribute("content"),
		origin,
	);
	const schema = JSON.parse(
		await p.locator('script[type="application/ld+json"]').textContent(),
	);
	const [site, page] = schema["@graph"];
	assert.equal(site.url, origin);
	assert.equal(page.url, origin);
	assert.deepEqual(
		page.about.map((vehicle) => vehicle.name),
		["VOGE R800", "CFMOTO 675NK"],
	);
	const preview = await p
		.locator('meta[property="og:image"]')
		.getAttribute("content");
	assert.equal(preview, page.primaryImageOfPage.url);
	assert.equal(
		preview,
		await p.locator('meta[name="twitter:image"]').getAttribute("content"),
	);
	const card = await p.goto(host.url + preview.slice(origin.length));
	assert.equal(card.ok(), true);
	assert.deepEqual(
		await p.locator("img").evaluate((i) => [i.naturalWidth, i.naturalHeight]),
		[1200, 630],
	);
});
test("All published gallery assets, table filters and mobile layout work", async (t) => {
	const p = await visit(t, true);
	await p.locator(".shot").first().waitFor();
	assert.equal(await p.locator("tbody tr:visible").count(), 9);
	await p.getByRole("button", { name: "Все", exact: true }).click();
	assert.equal(await p.locator("tbody tr:visible").count(), 32);
	for (let i = 0; i < 8; i++) {
		await p.locator(".shot").nth(i).click();
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
	}
	await p.locator(".tools label").click();
	await p
		.locator("img")
		.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
	assert.equal(
		await p.evaluate(() => document.documentElement.scrollWidth),
		390,
	);
	assert.equal(
		await p.evaluate(() => document.fonts.check("italic 800 24px Barlow")),
		true,
	);
});
test("Sitemap and robots agree with production URLs and all original shots exist", async (t) => {
	const p = await visit(t, true);
	const images = JSON.parse(await p.locator("#assets").textContent())
		.slice(0, 2)
		.flat();
	const robots = readFileSync("dist/robots.txt", "utf8");
	assert.ok(robots.includes(`Sitemap: ${origin}sitemap.xml`));
	assert.ok(statSync("dist/index.html").size < 50000);
	const map = readFileSync("dist/sitemap.xml", "utf8");
	const parsed = await p.evaluate((text) => {
		const xml = new DOMParser().parseFromString(text, "application/xml");
		return {
			url: xml.querySelector("url > loc")?.textContent,
			imgs: Array.from(
				xml.getElementsByTagNameNS(
					"http://www.google.com/schemas/sitemap-image/1.1",
					"loc",
				),
				(n) => n.textContent,
			),
		};
	}, map);
	assert.equal(parsed.url, origin);
	assert.equal(parsed.imgs.length, 16);
	assert.deepEqual(
		parsed.imgs,
		images.map((name) => origin + name),
	);
	for (const file of images) assert.ok(existsSync(`dist/${file}`));
});
