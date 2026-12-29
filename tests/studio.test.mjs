import assert from "node:assert/strict";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { addBike } from "../scripts/studio/import.mjs";
import { example, shot, toModel } from "../scripts/studio/model.mjs";
import { catalog } from "../shared/catalog.ts";
import { defineBike, views } from "../shared/site.ts";

const [voge, cf] = catalog.featured.bikes;
function project(bike = voge, other = cf) {
	const d = example(bike, other, (file, { width, height }) => ({
		width,
		height,
		src: `data:image/${file.endsWith(".jpg") ? "jpeg" : "webp"};base64,${readFileSync(`public/${file}`, "base64")}`,
	}));
	d.id = "test-draft-777";
	return d;
}
test("Studio marks reproduce the scale and anchors of all published reference views", () => {
	for (const [a, b] of [
		[voge, cf],
		[cf, voge],
	]) {
		const d = project(a, b);
		const result = defineBike(toModel(d, catalog.models));
		assert.deepEqual(result.gallery.shots, a.gallery.shots);
		assert.deepEqual(result.specs, a.specs);
		const { points } = d.frames[0];
		assert.throws(
			() => shot(0, { ...points, first: points.last }, 1000),
			/центр/,
		);
		assert.throws(() => shot(1, {}, 1000), /ориентир/);
		d.frames[0].mono = null;
		assert.throws(() => toModel(d, catalog.models), /Ч\/Б/);
		d.id = a.id;
		assert.throws(() => toModel(d, catalog.models), /уже занят/);
	}
});
test("Studio imports validated assets and registers pairs in an isolated catalog", async (t) => {
	const root = mkdtempSync(resolve("outputs", "studio-test-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const dir of ["public/images/mono", "shared/bikes"])
		mkdirSync(join(root, dir), { recursive: true });
	cpSync("shared", join(root, "shared"), { recursive: true });
	const d = project();
	d.against = [cf.id, voge.id];
	const draftFile = join(root, "shared/bikes/test-draft-777.ts");
	d.frames[7].mono.src = "data:image/webp;base64,AAAA";
	await assert.rejects(addBike(d, { root }), /формат/);
	assert.ok(!existsSync(draftFile));
	d.frames[7].mono = project().frames[7].mono;
	await addBike(d, { root });
	const module = await import(pathToFileURL(draftFile).href);
	const bike = module.default;
	for (const [i, view] of views.entries()) {
		assert.ok(
			readFileSync(join(root, "public", bike.photos[i])).equals(
				readFileSync(`public/${voge.photos[i]}`),
			),
			view,
		);
		assert.ok(
			readFileSync(join(root, "public", bike.monoPhotos[i])).equals(
				readFileSync(`public/${voge.monoPhotos[i]}`),
			),
			view,
		);
	}
	const isolated = await import(
		pathToFileURL(join(root, "shared/catalog.ts")).href
	);
	assert.equal(isolated.catalog.featured.slug, catalog.featured.slug);
	assert.deepEqual(
		isolated.catalog.comparisons.slice(-2).map((p) => p.slug),
		d.against.map((id) => `${id}-vs-${bike.id}`),
	);
	await assert.rejects(addBike(d, { root }));
});
test("Offline Studio can place, adjust, undo, save, reopen and export without requests", async (t) => {
	const b = await chromium.launch(
		existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
	);
	t.after(() => b.close());
	const p = await b.newPage({
		offline: true,
		viewport: { width: 1366, height: 900 },
	});
	p.setDefaultTimeout(4000);
	const errors = [];
	p.on("pageerror", (err) => errors.push(err.message));
	p.on("request", (r) => {
		if (/^https?:/.test(r.url())) errors.push(r.url());
	});
	p.on("dialog", (dialog) => dialog.accept());
	await p.goto(pathToFileURL("outputs/MotoMatch-Studio.html").href);
	const button = (name) => p.getByRole("button", { name, exact: true });
	await p.locator("select").selectOption("1");
	assert.match(await p.locator("h1").innerText(), /675NK/);
	await button("Данные").click();
	await p.locator('[name="id"]').fill("trial-bike");
	await button("Экспорт").click();
	assert.equal(await p.locator(".preview img").count(), 2);
	const download = async (name) => {
		const event = p.waitForEvent("download");
		await button(name).click();
		const file = await event;
		return await file.path();
	};
	const model = JSON.parse(
		readFileSync(await download("Скачать файл модели"), "utf8"),
	);
	assert.deepEqual(
		defineBike(toModel(model, catalog.models)).gallery.shots,
		cf.gallery.shots,
	);
	await button("＋ Новая модель").click();
	const upload = async (files) => {
		const chooser = p.waitForEvent("filechooser");
		await p.locator(".bottom button").first().click();
		await (await chooser).setFiles(files);
	};
	await upload(voge.photos.map((file) => `public/${file}`).reverse());
	await p.locator(".source").waitFor();
	await p.waitForFunction(() => document.querySelector(".source").complete);
	const surface = await p.locator(".surface").boundingBox();
	for (const [x, y] of [
		[0.25, 0.78],
		[0.4, 0.15],
		[0.1, 0.5],
		[0.9, 0.5],
		[0.2, 0.65],
		[0.78, 0.65],
	]) {
		await p.mouse.click(
			surface.x + surface.width * x,
			surface.y + surface.height * y,
		);
	}
	assert.equal(await p.locator(".pin").count(), 6);
	const points = p.locator(".result code");
	const row = await points.textContent();
	await button("+0,1").click();
	assert.notEqual(await points.textContent(), row);
	await button("↶ Отменить").click();
	assert.equal(await points.textContent(), row);
	const saved = await download("Сохранить черновик");
	await button("＋ Новая модель").click();
	const chooser = p.waitForEvent("filechooser");
	await button("Открыть").click();
	await (await chooser).setFiles(saved);
	assert.equal(await points.textContent(), row);
	for (const width of [320, 390, 900, 1440]) {
		await p.setViewportSize({ width, height: 800 });
		for (const name of ["Разметка", "Данные", "Экспорт"]) {
			await button(name).click();
			assert.equal(
				await p.evaluate(() => document.documentElement.scrollWidth),
				width,
				name,
			);
		}
	}
	assert.deepEqual(errors, []);
});
