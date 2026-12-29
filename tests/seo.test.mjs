import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { catalog } from "../shared/catalog.ts";
import { photoVariant, photoWidths } from "../shared/responsive.ts";
import { views } from "../shared/site.ts";
import { serve } from "./serve.mjs";

const origin = "https://motomatch.chernikov.pro/";
const canonical = new URL(catalog.featured.path, origin).href;
const paths = catalog.featured.bikes.map((b) => b.photos);
function anglePaths(size, active) {
	return views.map(
		(view, i) =>
			`images/angles/${size}/${view}${i === active ? "-active" : ""}.webp`,
	);
}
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
async function visit(t, js, setup, deviceScaleFactor = 1, width = 390) {
	const p = await browser.newPage({
		javaScriptEnabled: js,
		deviceScaleFactor,
		reducedMotion: "reduce",
		viewport: { width, height: 844 },
	});
	const issues = [];
	p.on("console", (msg) => {
		if (/hydration/i.test(msg.text())) issues.push(msg.text());
	});
	p.on("pageerror", (e) => issues.push(e.message));
	// Chromium blocks Nuxt's modulepreload when JS is deliberately disabled.
	const blockedModules = [];
	p.on("requestfailed", (req) => {
		if (
			!js &&
			req.failure()?.errorText === "csp" &&
			req.url().startsWith(`${host.url}_nuxt/`) &&
			req.url().endsWith(".js")
		) {
			blockedModules.push(req.url());
		} else issues.push(req.url());
	});
	p.on("response", (response) => {
		if (!response.ok() || !response.url().startsWith(host.url))
			issues.push(response.url());
	});
	p.setDefaultTimeout(4000);
	t.after(async () => {
		for (const url of blockedModules)
			assert.equal((await p.request.get(url)).status(), 200);
		await p.close();
		assert.deepEqual(issues, []);
	});
	await setup?.(p);
	await p.goto(host.url);
	return p;
}
test("Initial HTML is readable without scripts and names the canonical host", async (t) => {
	const p = await visit(t, false);
	assert.equal(await p.locator("h1").count(), 1);
	assert.equal(
		await p.locator("h1").textContent(),
		"VOGE R800 vs CFMOTO 675NK",
	);
	assert.equal(await p.locator("tbody tr:has(td):visible").count(), 32);
	assert.equal(
		await p.locator('tbody th[scope="rowgroup"]:visible').count(),
		4,
	);
	assert.equal(await p.locator("#specs input").count(), 0);
	assert.equal(await p.getByText(/Только отличия|Преимущества/).count(), 0);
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
	assert.equal(await p.locator('a[href^="mailto:"]').count(), 0);
	assert.equal(
		await p.locator('a[href="https://t.me/fps20only"]').isVisible(),
		true,
	);
	const repo = p.getByRole("link", { name: "Код на GitHub" });
	assert.equal(await repo.isVisible(), true);
	assert.equal(
		await repo.getAttribute("href"),
		"https://github.com/fps20only/motomatch",
	);
	assert.equal(
		await p.locator('link[rel="canonical"]').getAttribute("href"),
		canonical,
	);
	assert.equal(
		await p.locator('meta[property="og:url"]').getAttribute("content"),
		canonical,
	);
	const schema = JSON.parse(
		await p.locator('script[type="application/ld+json"]').textContent(),
	);
	const [site, page] = schema["@graph"];
	assert.equal(site.url, origin);
	assert.equal(page.url, canonical);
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
	assert.equal(await p.locator("tbody tr:has(td):visible").count(), 32);
	assert.equal(
		await p.locator('tbody th[scope="rowgroup"]:visible').count(),
		4,
	);
	for (let i = 0; i < 8; i++) {
		await p.locator(".shot").nth(i).click();
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
	}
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
test("The shared rail fetches only one thumbnail per angle for the display density", async (t) => {
	for (const [density, variant] of [
		[1, 240],
		[2, 480],
	]) {
		const p = await visit(t, true, undefined, density);
		await p.locator(".thumb img").first().waitFor();
		const selected = await p
			.locator(".thumb img")
			.evaluateAll(async (nodes) => {
				await Promise.all(nodes.map((img) => img.decode()));
				return nodes.map((img) => img.currentSrc);
			});
		const expected = anglePaths(variant, 0).map((path) => host.url + path);
		assert.deepEqual(selected, expected);
		const fetched = await p.evaluate(() =>
			performance
				.getEntriesByType("resource")
				.map((entry) => entry.name)
				.filter(
					(name) => name.includes("/images/angles/") || name.includes("-small"),
				),
		);
		assert.deepEqual(fetched.sort(), expected.sort());
		await p.locator(".shot").nth(7).click();
		const current = await p.locator(".thumb img").evaluateAll((nodes) =>
			Promise.all(
				nodes.map(async (img) => {
					await img.decode();
					return img.currentSrc;
				}),
			),
		);
		assert.deepEqual(
			current,
			anglePaths(variant, 7).map((path) => host.url + path),
		);
	}
});
test("Only adjacent full-size views load after the active pair, including wraparound", async (t) => {
	const p = await visit(t, true, undefined, 1, 1280);
	const originals = paths.flat().map((file) => host.url + file);
	async function checkDownloads(left, right) {
		const expected = [left, right].flatMap((angles, bike) =>
			angles.map((i) => host.url + paths[bike][i]),
		);
		await p.waitForFunction(
			(urls) => urls.every((url) => performance.getEntriesByName(url).length),
			expected,
		);
		const loaded = await p.evaluate(
			(urls) =>
				performance
					.getEntriesByType("resource")
					.filter((entry) => urls.includes(entry.name))
					.map(({ name, startTime, responseEnd }) => ({
						name,
						startTime,
						responseEnd,
					})),
			originals,
		);
		assert.deepEqual(loaded.map((row) => row.name).sort(), expected.sort());
		return loaded;
	}
	const first = await checkDownloads([0, 1, 7], [0, 1, 7]);
	const active = first.filter((row) =>
		paths.some((list) => host.url + list[0] === row.name),
	);
	const ready = Math.max(...active.map((row) => row.responseEnd));
	for (const row of first)
		if (!active.includes(row)) assert.ok(row.startTime >= ready);
	await p.locator(".shot").nth(1).click();
	await checkDownloads([0, 1, 2, 7], [0, 1, 2, 7]);
	await p.locator(".shot").nth(4).click();
	await p
		.locator(".thumb img")
		.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
	assert.equal(
		await p.locator('.thumb img[src^="/images/angles/240/"]').count(),
		8,
	);
	await checkDownloads([0, 1, 2, 3, 4, 5, 7], [0, 1, 2, 3, 4, 5, 7]);
});
test("Only the selected paint set loads, including adjacent angles", async (t) => {
	const p = await visit(t, true, undefined, 1, 1280);
	const downloads = () =>
		p.evaluate(() =>
			performance
				.getEntriesByType("resource")
				.map((entry) => new URL(entry.name).pathname)
				.filter((path) => path.startsWith("/images/mono/"))
				.sort(),
		);
	await p.waitForLoadState("networkidle");
	assert.deepEqual(await downloads(), []);
	await p.locator("#mono").click();
	const checkMono = async (indices) => {
		const expected = catalog.featured.bikes
			.flatMap((bike) => indices.map((i) => `/${bike.monoPhotos[i]}`))
			.sort();
		await p.waitForFunction(
			(files) =>
				files.every(
					(file) => performance.getEntriesByName(location.origin + file).length,
				),
			expected,
		);
		assert.deepEqual(await downloads(), expected);
	};
	await checkMono([0, 1, 7]);
	await p.locator(".shot").nth(1).click();
	const current = await p.locator(".frame img").evaluateAll((nodes) =>
		Promise.all(
			nodes.map(async (img) => {
				await img.decode();
				return new URL(img.currentSrc).pathname;
			}),
		),
	);
	assert.deepEqual(
		current,
		catalog.featured.bikes.map((bike) => `/${bike.monoPhotos[1]}`),
	);
	await checkMono([0, 1, 2, 7]);
	for (const files of paths)
		assert.equal(
			await p.evaluate(
				(file) =>
					performance.getEntriesByName(`${location.origin}/${file}`).length,
				files[2],
			),
			0,
		);
});
test("Data saver skips speculative downloads but still allows rotation", async (t) => {
	const p = await visit(t, true, (page) =>
		page.addInitScript(() =>
			Object.defineProperty(navigator, "connection", {
				value: { saveData: true },
			}),
		),
	);
	await p.waitForLoadState("networkidle");
	await p.locator(".shot").nth(3).click();
	await p
		.locator(".frame img")
		.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
	const loaded = await p.evaluate(() =>
		performance.getEntriesByType("resource").map((entry) => entry.name),
	);
	const photos = loaded.filter(
		(url) => url.includes("/images/") && !url.includes("/angles/"),
	);
	assert.deepEqual(
		photos.sort(),
		paths
			.flatMap((list) =>
				[0, 3].map((i) => host.url + photoVariant(list[i], 768)),
			)
			.sort(),
	);
});
test("Nuxt restores the comparison from a copied URL and keeps the original canonical", async (t) => {
	const p = await visit(t, true);
	await p.setViewportSize({ width: 1280, height: 840 });
	await p.locator(".shot").first().waitFor();
	assert.equal(await p.locator("#color").getAttribute("aria-pressed"), "true");
	assert.equal(await p.locator("#stage.pair img[data-index='0']").count(), 2);
	const historyLength = await p.evaluate(() => history.length);
	await p.locator(".shot").nth(2).click();
	await p.locator("#mono").click();
	await p.locator('[data-mode="wipe"]').click();
	assert.equal(
		await p.locator("h1").textContent(),
		"VOGE R800 vs CFMOTO 675NK",
	);
	assert.equal(await p.locator("#scalePicker, [data-scale]").count(), 0);
	assert.equal(await p.getByText("По шинам", { exact: false }).count(), 0);
	assert.equal(
		await p.locator("#stage.wipe img[src^='/images/mono/']:visible").count(),
		2,
	);
	assert.equal(await p.locator(".frame img[data-index='2']").count(), 2);
	await p.locator(".shot").nth(5).click();
	await p.locator(".stageRange").press("ArrowRight");
	await p.getByRole("button", { name: "Двигатель", exact: true }).click();
	assert.deepEqual(
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => nodes.map((img) => img.dataset.index)),
		["5", "5"],
	);
	const saved = new URL(p.url());
	assert.equal(await p.evaluate(() => history.length), historyLength);
	assert.deepEqual(Object.fromEntries(saved.searchParams), {
		view: "rear-right",
		mode: "wipe",
		cut: "51",
		mono: "1",
		specs: "engine",
	});
	// Complete speculative requests before navigating so the browser does
	// not abort them when it discards this document.
	await p.waitForLoadState("networkidle");
	await p.reload({ waitUntil: "networkidle" });
	await p.locator(".shot").first().waitFor();
	assert.equal(await p.locator("#mono").getAttribute("aria-pressed"), "true");
	assert.equal(await p.locator(".wipe .stageRange").inputValue(), "51");
	assert.deepEqual(
		await p
			.locator(".wipe .frame img")
			.evaluateAll((nodes) => nodes.map((img) => img.getAttribute("src"))),
		catalog.featured.bikes.map((bike) => `/${bike.monoPhotos[5]}`),
	);
	assert.equal(await p.locator(".rail").count(), 1);
	assert.deepEqual(
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => nodes.map((img) => img.dataset.index)),
		["5", "5"],
	);
	assert.equal(
		await p.locator(".tabs [aria-pressed=true] span").first().textContent(),
		"Двигатель",
	);
	assert.equal(
		await p.locator('link[rel="canonical"]').getAttribute("href"),
		canonical,
	);
	assert.equal(
		await p.locator('meta[property="og:url"]').getAttribute("content"),
		canonical,
	);
	assert.equal(p.url(), saved.href);
	await p.goto(host.url);
	await p.locator(".shot").first().waitFor();
	assert.equal(await p.locator("#color").getAttribute("aria-pressed"), "true");
	assert.equal(await p.locator("#stage.pair img[data-index='0']").count(), 2);
	assert.equal(await p.locator("tbody tr:visible").count(), 9);
});
test("Back and Forward restore gallery and tab across anchor navigation", async (t) => {
	const p = await visit(t, true);
	await p.locator(".shot").nth(2).click();
	await p.getByRole("button", { name: "Все", exact: true }).click();
	const first = p.url();
	await p.locator("a.brand").click();
	await p.waitForURL(`${first}#compare`);
	await p.locator(".shot").nth(4).click();
	await p.getByRole("button", { name: "Шасси", exact: true }).click();
	const second = p.url();
	await p.goBack();
	await p.locator("#stage img[data-index='2']").first().waitFor();
	assert.equal(p.url(), first);
	assert.equal(await p.locator("tbody tr:has(td)").count(), 32);
	await p.goForward();
	await p.locator("#stage img[data-index='4']").first().waitFor();
	assert.equal(p.url(), second);
	assert.equal(
		await p
			.getByRole("button", { name: "Шасси", exact: true })
			.getAttribute("aria-pressed"),
		"true",
	);
});
test("Sitemap and robots agree with production URLs and all original shots exist", async (t) => {
	const p = await visit(t, true);
	const images = [];
	for (let i = 0; i < 8; i++) {
		await p.locator(".shot").nth(i).click();
		const files = await p
			.locator(".frame img")
			.evaluateAll((nodes) =>
				nodes.map((img) => new URL(img.src).pathname.slice(1)),
			);
		images[i] = files[0];
		images[i + 8] = files[1];
	}
	const robots = readFileSync(".output/public/robots.txt", "utf8");
	assert.ok(robots.includes(`Sitemap: ${origin}sitemap.xml`));
	assert.ok(statSync(".output/public/index.html").size < 50000);
	const map = readFileSync(".output/public/sitemap.xml", "utf8");
	const pages = await p.evaluate((text) => {
		const xml = new DOMParser().parseFromString(text, "application/xml");
		return Array.from(xml.querySelectorAll("url"), (entry) => ({
			url: entry.querySelector("loc")?.textContent,
			imgs: Array.from(
				entry.getElementsByTagNameNS(
					"http://www.google.com/schemas/sitemap-image/1.1",
					"loc",
				),
				(n) => n.textContent,
			),
		}));
	}, map);
	assert.deepEqual(
		pages.map((page) => page.url),
		catalog.routes.map((path) => new URL(path, origin).href),
	);
	const parsed = pages.find((page) => page.url === canonical);
	assert.ok(parsed);
	assert.equal(parsed.imgs.length, 16);
	assert.deepEqual(
		parsed.imgs,
		images.map((name) => origin + name),
	);
	for (const file of images) assert.ok(existsSync(`.output/public/${file}`));
});

test("Catalog routes have unique static pages, canonical URLs and local assets", async (t) => {
	const p = await visit(t, true);
	const titles = new Set();
	for (const path of catalog.routes) {
		const res = await p.request.get(new URL(path, host.url).href);
		assert.equal(res.status(), 200, path);
		const html = await res.text();
		const title = html.match(/<title>(.+?)<\/title>/)?.[1];
		assert.ok(title && !titles.has(title), path);
		titles.add(title);
		assert.ok(
			html.includes(`rel="canonical" href="${new URL(path, origin).href}"`),
			path,
		);
		assert.equal(html.match(/<h1[ >]/g)?.length, 1, path);
	}
	for (const pair of catalog.comparisons)
		assert.ok(statSync(`.output/public/${pair.card}`).size > 10000);
	for (const bike of catalog.models) {
		for (const file of [...bike.photos, ...bike.monoPhotos]) {
			assert.ok(existsSync(`.output/public/${file}`), file);
			for (const width of photoWidths.filter(
				(size) => size < bike.gallery.width,
			)) {
				const variant = photoVariant(file, width);
				assert.ok(existsSync(`.output/public/${variant}`), variant);
			}
		}
	}
	for (const size of [240, 480]) {
		for (const view of views)
			for (const suffix of ["", "-active"]) {
				const file = `.output/public/images/angles/${size}/${view}${suffix}.webp`;
				assert.ok(existsSync(file), file);
			}
	}
	assert.equal(
		(await p.request.get(`${host.url}compare/unknown/`)).status(),
		404,
	);
});
test("Catalog links, model tables and saved views work on nested URLs", async (t) => {
	const p = await visit(t, true);
	const pair = catalog.featured;
	const bike = pair.bikes[0];
	async function go(path) {
		await p.waitForLoadState("networkidle");
		await p.goto(new URL(path, host.url).href, { waitUntil: "networkidle" });
		assert.equal(
			await p.evaluate(() => document.documentElement.scrollWidth),
			390,
		);
	}
	await go("/compare/");
	assert.equal(await p.locator(".card").count(), catalog.comparisons.length);
	assert.equal(await p.locator(`.card[href="${pair.path}"]`).count(), 1);
	await go("/bikes/");
	assert.equal(await p.locator(".card").count(), catalog.models.length);
	await p.locator(`.card[href="${bike.path}"]`).click();
	await p.waitForURL(new URL(bike.path, host.url).href);
	await p.waitForLoadState("networkidle");
	assert.equal((await p.locator("h1").textContent()).trim(), bike.name);
	assert.equal(await p.locator(`.card[href="${pair.path}"]`).count(), 1);
	await p.getByRole("button", { name: "Все", exact: true }).click();
	assert.equal(await p.locator("tbody td:visible").count(), 32);
	assert.equal(await p.locator(".advantage").count(), 0);
	await go(
		`${pair.path}?view=front&view2=rear&mode=wipe&cut=64&mono=1&specs=engine`,
	);
	assert.equal(await p.locator(".wipe .stageRange").inputValue(), "64");
	assert.deepEqual(
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => nodes.map((img) => img.dataset.index)),
		["2", "2"],
	);
	assert.equal(new URL(p.url()).searchParams.has("view2"), false);
	assert.equal(await p.locator("#sync").count(), 0);
	assert.equal(await p.locator("#mono").getAttribute("aria-pressed"), "true");
	assert.equal(
		await p.locator(".tabs [aria-pressed=true] span").first().textContent(),
		"Двигатель",
	);
	assert.equal(
		await p.locator('link[rel="canonical"]').getAttribute("href"),
		canonical,
	);
	assert.equal(
		await p.locator('meta[property="og:image"]').getAttribute("content"),
		origin + pair.card,
	);
});

test("The favicon and home screen icon are linked and decodable", async (t) => {
	const p = await visit(t, true);
	const icons = await p
		.locator('link[rel="icon"], link[rel="apple-touch-icon"]')
		.evaluateAll((links) =>
			Promise.all(
				links.map(async (link) => {
					const image = new Image();
					image.src = link.href;
					await image.decode();
					return [
						link.rel,
						new URL(link.href).pathname,
						image.naturalWidth,
						image.naturalHeight,
					];
				}),
			),
		);
	assert.deepEqual(icons, [
		["icon", "/favicon.ico", 48, 48],
		["icon", "/icon.svg", 48, 48],
		["apple-touch-icon", "/apple-touch-icon.png", 180, 180],
	]);
});

test("Theme overrides apply before hydration and persist on the catalog and bike pages", async (t) => {
	const page = await visit(t, true, (p) =>
		p.emulateMedia({ colorScheme: "dark" }),
	);
	const system = page.getByRole("radio", { name: "Системная" });
	await system.waitFor();
	assert.ok(await system.isChecked());
	const color = () =>
		page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	const dark = await color();
	await page.getByRole("radio", { name: "Светлая" }).check();
	const light = await color();
	assert.notEqual(light, dark);
	for (const path of [
		"bikes/",
		catalog.models[0].path.slice(1),
		"compare/",
		catalog.featured.path.slice(1),
	]) {
		await page.waitForLoadState("networkidle");
		await page.goto(host.url + path);
		const selected = page.getByRole("radio", { name: "Светлая" });
		await selected.waitFor();
		assert.ok(await selected.isChecked());
		assert.equal(await color(), light);
		assert.ok(
			await page
				.locator("head script:not([src])")
				.evaluateAll((nodes) =>
					nodes.some((n) => n.textContent.includes("motomatch-theme")),
				),
		);
	}
	await system.check();
	await page.waitForLoadState("networkidle");
	assert.equal(await color(), dark);
});
test("The system palette works on static HTML and the switch works without storage", async (t) => {
	const noJs = await visit(t, false, (p) =>
		p.emulateMedia({ colorScheme: "dark" }),
	);
	const dark = await noJs.evaluate(
		() => getComputedStyle(document.body).backgroundColor,
	);
	assert.equal(await noJs.locator(".theme-picker").count(), 0);
	const page = await visit(t, true, (p) =>
		p.addInitScript(() =>
			Object.defineProperty(window, "localStorage", {
				get() {
					throw new Error("blocked");
				},
			}),
		),
	);
	await page.getByRole("radio", { name: "Тёмная" }).check();
	assert.equal(
		await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
		dark,
	);
});

test("Phone photos load one responsive size, including neighbours, and use masters on zoom", async (t) => {
	const p = await visit(t, true, undefined, 2);
	const loaded = () =>
		p.evaluate(() =>
			performance
				.getEntriesByType("resource")
				.map((e) => new URL(e.name).pathname.slice(1))
				.filter(
					(path) => path.startsWith("images/") && !path.includes("/angles/"),
				)
				.sort(),
		);
	const expected = [];
	async function check(mono, width, angles) {
		const active = catalog.featured.bikes.map((bike) =>
			(mono ? bike.monoPhotos : bike.photos).map((src) =>
				width ? photoVariant(src, width) : src,
			),
		);
		expected.push(...active.flatMap((list) => angles.map((i) => list[i])));
		await p.waitForFunction(
			(files) =>
				files.every(
					(file) =>
						performance.getEntriesByName(new URL(file, location.origin).href)
							.length,
				),
			expected,
		);
		const current = await p
			.locator(".frame img")
			.evaluateAll((nodes) =>
				nodes.map((el) => new URL(el.currentSrc).pathname.slice(1)),
			);
		assert.deepEqual(
			current,
			active.map((list) => list[angles[0]]),
		);
		assert.deepEqual(await loaded(), expected.sort());
	}
	await check(false, 768, [0, 1, 7]);
	await p.locator("#mono").click();
	await check(true, 768, [0, 1, 7]);
	await p.locator("#full").click();
	await check(true, 1280, [0, 1, 7]);
	await p.locator("#magnify").click();
	await check(true, null, [0]);
});
