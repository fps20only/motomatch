import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { catalog } from "../shared/catalog.ts";
import { views } from "../shared/site.ts";

const { bikes } = catalog.featured;

let browser;
const url = pathToFileURL("outputs/MotoMatch.html").href;
before(async () => {
	browser = await chromium.launch(
		existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
	);
});
after(async () => await browser.close());
async function visit(t, width = 1280) {
	const page = await browser.newPage({
		viewport: { width, height: 860 },
		isMobile: width < 600,
		hasTouch: width < 600,
		reducedMotion: "reduce",
		offline: true,
	});
	const issues = [];
	page.on("pageerror", (e) => issues.push(e.message));
	page.on("request", (r) => {
		if (/^https?:/.test(r.url())) issues.push(r.url());
	});
	t.after(async () => {
		await page.close();
		assert.deepEqual(issues, []);
	});
	page.setDefaultTimeout(3000);
	await page.goto(url);
	await page.locator(".shot").first().waitFor();
	return page;
}
const angles = (p) =>
	p
		.locator(".frame img")
		.evaluateAll((nodes) => nodes.map((i) => Number(i.dataset.index)));
async function drag(p, x1, x2, y1 = 0.5, y2 = 0.5) {
	const r = await p.locator("#stage").boundingBox();
	await p.mouse.move(r.x + x1 * r.width, r.y + y1 * r.height);
	await p.mouse.down();
	await p.mouse.move(r.x + x2 * r.width, r.y + y2 * r.height, { steps: 10 });
	await p.mouse.up();
}
test("Model accents match across gallery and specs", async (t) => {
	const p = await visit(t);
	await p.getByRole("button", { name: "Все", exact: true }).click();
	for (const [i, bike] of bikes.entries()) {
		const rgb = bike.accent
			.slice(1)
			.match(/../g)
			.map((hex) => Number.parseInt(hex, 16));
		const color = `rgb(${rgb.join(", ")})`;
		for (const area of ["h1", "thead"]) {
			const label = p.locator(`${area} .bikeName`).nth(i);
			assert.equal((await label.textContent()).trim(), bike.name);
			assert.equal(
				await label.evaluate(
					(el) => getComputedStyle(el, "::before").backgroundColor,
				),
				color,
			);
		}
		const bars = p.locator(`td[data-bike="${bike.id}"] .bar i`);
		const colors = await bars.evaluateAll((nodes) =>
			nodes.map((el) => getComputedStyle(el).backgroundColor),
		);
		assert.ok(colors.length > 0 && colors.every((value) => value === color));
	}
});
test("Angle buttons keep full hover and accessible names without visible captions", async (t) => {
	const p = await visit(t);
	const titles = [
		"Слева",
		"Спереди слева",
		"Спереди",
		"Спереди справа",
		"Справа",
		"Сзади справа",
		"Сзади",
		"Сзади слева",
	];
	const shots = p.locator(".shot");
	assert.deepEqual(
		await shots.evaluateAll((buttons) =>
			buttons.map((button) => [
				button.textContent.trim(),
				button.title,
				button.getAttribute("aria-label"),
			]),
		),
		titles.map((title) => ["", title, title]),
	);
	await shots.nth(1).hover();
	assert.deepEqual(await angles(p), [0, 0]);
});
test("One offline rail decodes eight compact embedded thumbnails", async (t) => {
	const p = await visit(t);
	const widths = await p.locator(".thumb img").evaluateAll((nodes) =>
		Promise.all(
			nodes.map(async (img) => {
				await img.decode();
				return img.currentSrc.startsWith("data:image/webp;")
					? img.naturalWidth
					: 0;
			}),
		),
	);
	assert.deepEqual(widths, Array(8).fill(480));
	assert.deepEqual(
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => nodes.map((img) => img.naturalWidth)),
		[2560, 2560],
	);
});
test("The active neutral-bike thumbnail follows the shared angle independently of paint mode", async (t) => {
	const p = await visit(t, 390);
	const rail = p.locator(".thumb img");
	for (const [i, view] of views.entries()) {
		await p.locator(".shot").nth(i).tap();
		if (i === 2) await p.locator("#mono").tap();
		assert.equal(await p.locator(".shot[aria-pressed=true]").count(), 1);
		assert.equal(
			await p.locator(".shot").nth(i).getAttribute("aria-pressed"),
			"true",
		);
		const files = await rail.evaluateAll((nodes) =>
			Promise.all(
				nodes.map(async (img) => {
					await img.decode();
					return img.currentSrc.split(",")[1];
				}),
			),
		);
		for (const [j, angle] of views.entries()) {
			const suffix = i === j ? "-active" : "";
			const expected = readFileSync(
				`public/images/angles/480/${angle}${suffix}.webp`,
				"base64",
			);
			assert.ok(files[j] === expected, `${view} / ${angle}`);
		}
		assert.equal(
			await p
				.locator(".thumb .cover,.thumb .trim,.thumb [data-filter]")
				.count(),
			0,
		);
	}
});
test("One rail, keyboard and dragging either bike rotate both photos together", async (t) => {
	const p = await visit(t);
	for (let i = 0; i < 8; i++) {
		await p.locator(".shot").nth(i).click();
		await p
			.locator(".frame img")
			.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
		assert.deepEqual(await angles(p), [i, i]);
	}
	await p.locator(".rail .round").last().click();
	assert.deepEqual(await angles(p), [0, 0]);
	await drag(p, 0.36, 0.27);
	assert.deepEqual(await angles(p), [1, 1]);
	assert.equal(
		await p.locator("#sync, .tools input[type=checkbox]").count(),
		0,
	);
	assert.equal(await p.locator(".rail").count(), 1);
	await drag(p, 0.73, 0.82);
	assert.deepEqual(await angles(p), [0, 0]);
	await p.keyboard.press("ArrowLeft");
	assert.deepEqual(await angles(p), [7, 7]);
	await p.locator(".shot").nth(1).click();
	await p.keyboard.press("ArrowRight");
	assert.deepEqual(await angles(p), [2, 2]);
});
test("Wipe position, zoom, panning, overlay, reset and expanded view", async (t) => {
	const p = await visit(t);
	await p.locator("[data-mode=wipe]").click();
	const wipe = p.getByRole("slider", { name: "Положение шторки" });
	await drag(p, 0.5, 0.75);
	assert.equal(await wipe.inputValue(), "75");
	await wipe.press("ArrowLeft");
	assert.equal(await wipe.inputValue(), "74");
	await p.locator("#magnify").click();
	await drag(p, 0.3, 0.43);
	assert.equal(await wipe.inputValue(), "74");
	assert.match(await p.locator("#stage").getAttribute("style"), /--dx: 13/);
	await p.locator("[data-mode=blend]").click();
	await p.getByRole("slider", { name: "Видимость CFMOTO" }).press("End");
	assert.equal(
		await p
			.locator(".cell")
			.first()
			.evaluate((n) => n.style.opacity),
		"0",
	);
	await p.locator("#full").click();
	assert.equal(await p.locator("body").getAttribute("class"), "focus");
	await p.keyboard.press("Escape");
	assert.equal(await p.locator("#specs").evaluate((e) => e.inert), false);
	await p.locator("#reset").click();
	assert.equal(
		await p.locator(".modes [aria-pressed=true]").innerText(),
		"Рядом",
	);
});
test("Expanded gallery keeps photo margins out of the horizontal scroll area", async (t) => {
	const p = await visit(t);
	await p.locator("#full").click();
	for (const [width, height] of [
		[1366, 768],
		[390, 844],
		[844, 390],
	]) {
		await p.setViewportSize({ width, height });
		for (const mode of ["pair", "wipe", "blend"]) {
			await p.locator(`[data-mode="${mode}"]`).click();
			for (let angle = 0; angle < 8; angle++) {
				await p.locator(".shot").nth(angle).click();
				assert.equal(
					await p
						.locator("#compare")
						.evaluate((el) => el.scrollWidth - el.clientWidth),
					0,
					JSON.stringify({ width, height, mode, angle }),
				);
			}
		}
	}
});
test("Switching modes preserves headings, stage and controls in both layouts", async (t) => {
	const p = await visit(t);
	for (const width of [320, 390, 680, 768, 1280, 1920]) {
		await p.setViewportSize({ width, height: 900 });
		for (const expanded of [false, true]) {
			if (expanded) await p.locator("#full").click();
			let initial;
			for (const mode of ["pair", "wipe", "blend"]) {
				await p.locator(`[data-mode="${mode}"]`).click();
				const boxes = await p
					.locator(".studio, h1, h1 .bikeName, #stage, .under, #rails")
					.evaluateAll((nodes) =>
						nodes.map((n) => {
							const r = n.getBoundingClientRect();
							return [
								r.x,
								r.y,
								r.width,
								r.height,
								getComputedStyle(n).fontSize,
							];
						}),
					);
				// In portrait full view the two captions travel with their stacked photos.
				if (expanded && width <= 680) {
					const [, heading, first, second, stage] = boxes;
					const cells = await p
						.locator(".cell")
						.evaluateAll((nodes) =>
							nodes.map((el) => el.getBoundingClientRect().toJSON()),
						);
					for (const [i, label] of [first, second].entries()) {
						assert.equal(label[3], heading[3]);
						assert.equal(label[4], heading[4]);
						assert.equal(label[2], mode === "pair" ? width : width / 2);
						assert.equal(label[0], mode === "pair" ? 0 : (i * width) / 2);
						if (mode === "pair") {
							assert.ok(label[1] + label[3] <= cells[i].top + 1);
							if (i === 1) assert.ok(label[1] > cells[0].bottom);
						} else assert.equal(label[1], heading[1]);
					}
					assert.ok(stage[1] >= heading[1] + heading[3]);
					boxes.splice(2, 2);
				}
				initial ??= boxes;
				assert.deepEqual(
					boxes,
					initial,
					JSON.stringify({ width, expanded, mode }),
				);
			}
			if (expanded) await p.locator("#full").click();
		}
	}
});
async function assertBlend(p, fade) {
	const slider = p.locator(".blend .stageRange");
	assert.equal(await slider.inputValue(), String(fade));
	assert.deepEqual(
		await p
			.locator(".cell")
			.evaluateAll((nodes) =>
				nodes.map((n) => Number(getComputedStyle(n).opacity)),
			),
		[(100 - fade) / 100, fade / 100],
	);
}
test("Space compares the two bikes without scrolling or activating other controls", async (t) => {
	const p = await visit(t);
	await p.locator("[data-mode=blend]").click();
	const top = await p.evaluate(() => scrollY);
	await p.keyboard.down("Space");
	await p.keyboard.down("Space");
	await assertBlend(p, 0);
	await p.keyboard.up("Space");
	await assertBlend(p, 100);
	await p.locator(".shot").nth(2).click();
	await p.keyboard.press("ArrowRight");
	await p.keyboard.down("Space");
	await assertBlend(p, 0);
	await p.keyboard.up("Space");
	await assertBlend(p, 100);
	assert.deepEqual(await angles(p), [3, 3]);
	assert.equal(await p.evaluate(() => scrollY), top);
	await p.locator(".brand").focus();
	await p.keyboard.press("Tab");
	assert.equal(await p.locator(".theme-picker input:checked:focus").count(), 1);
	await p.keyboard.press("Space");
	await assertBlend(p, 100);
	await p.keyboard.press("Tab");
	assert.equal(await p.locator("#mono:focus").count(), 1);
	await p.keyboard.press("Space");
	assert.equal(await p.locator("#mono").getAttribute("aria-pressed"), "true");
	await p.locator(".stageRange").press("ArrowLeft");
	await p.keyboard.down("Space");
	await assertBlend(p, 0);
	await p.evaluate(() => window.dispatchEvent(new Event("blur")));
	await p.keyboard.up("Space");
	await assertBlend(p, 99);
	await p.keyboard.down("Space");
	await p.locator("[data-mode=wipe]").click();
	await p.keyboard.up("Space");
	assert.equal(await p.locator(".wipe .stageRange").inputValue(), "50");
	await p.locator("[data-mode=blend]").click();
	await assertBlend(p, 99);
});
test("Holding a zoomed photo switches bikes without moving the frame", async (t) => {
	const p = await visit(t);
	await p.locator("[data-mode=blend]").click();
	await p.locator("#full").click();
	await p.locator("#magnify").click();
	await drag(p, 0.4, 0.53);
	const stage = p.locator("#stage");
	const position = await stage.getAttribute("style");
	await stage.hover();
	await p.mouse.down();
	await p.waitForFunction(
		() => document.querySelector(".stageRange").value === "0",
	);
	await assertBlend(p, 0);
	await p.mouse.up();
	await assertBlend(p, 100);
	assert.equal(await stage.getAttribute("style"), position);
});
test("Touch holds compare bikes, while swipes and cancelled touches preserve the mix", async (t) => {
	const p = await visit(t, 390);
	await p.locator("[data-mode=blend]").tap();
	const box = await p.locator("#stage").boundingBox();
	const session = await p.context().newCDPSession(p);
	const touch = (type, offset = 0) =>
		session.send("Input.dispatchTouchEvent", {
			type,
			touchPoints:
				type === "touchEnd" || type === "touchCancel"
					? []
					: [{ x: box.x + box.width / 2 + offset, y: box.y + box.height / 2 }],
		});
	const hold = async () => {
		await touch("touchStart");
		await p.waitForFunction(
			() => document.querySelector(".stageRange").value === "0",
		);
		await assertBlend(p, 0);
	};
	await hold();
	await touch("touchCancel");
	await assertBlend(p, 50);
	await hold();
	await touch("touchMove", 49);
	await touch("touchEnd");
	await assertBlend(p, 75);
	await hold();
	await touch("touchEnd");
	await assertBlend(p, 100);
	await touch("touchStart");
	await touch("touchMove", -98);
	await touch("touchEnd");
	await assertBlend(p, 50);
	await p.locator("#stage").tap();
	await assertBlend(p, 50);
});
test("Dragging a blended photo along either axis changes opacity without rotating", async (t) => {
	const p = await visit(t);
	await p.locator("[data-mode=blend]").click();
	const mix = p.getByRole("slider", { name: "Видимость CFMOTO" });
	const opacity = () =>
		p
			.locator(".cell")
			.evaluateAll((nodes) => nodes.map((n) => Number(n.style.opacity)));
	assert.equal(await p.locator(".under input,.opacity").count(), 0);
	assert.deepEqual(await opacity(), [0.5, 0.5]);
	await drag(p, 0.4, 0.6);
	assert.deepEqual(await opacity(), [0, 1]);
	await drag(p, 0.7, 0.3);
	assert.deepEqual(await opacity(), [1, 0]);
	await drag(p, 0.5, 0.5, 0.9, 0.1);
	assert.deepEqual(await opacity(), [0, 1]);
	await drag(p, 0.5, 0.5, 0.25, 0.625);
	assert.deepEqual(await opacity(), [0.5, 0.5]);
	assert.deepEqual(await angles(p), [0, 0]);
	await mix.press("ArrowLeft");
	assert.equal(await mix.inputValue(), "49");
	await p.locator("#magnify").click();
	await drag(p, 0.4, 0.53);
	assert.equal(await mix.inputValue(), "49");
	assert.match(await p.locator("#stage").getAttribute("style"), /--dx: 13/);
	await p.locator("#reset").click();
	await p.locator("[data-mode=blend]").click();
	assert.deepEqual(await opacity(), [0.5, 0.5]);
});
test("Offline URL commits finished gestures and restores pan, zoom and full view", async (t) => {
	const p = await visit(t);
	await p.goto(url + "?utm_source=chat#compare");
	await p.locator("[data-mode=blend]").click();
	const initial = p.url();
	await p.keyboard.down("Space");
	await assertBlend(p, 0);
	assert.equal(p.url(), initial);
	await p.keyboard.up("Space");
	await assertBlend(p, 100);
	assert.equal(new URL(p.url()).searchParams.get("fade"), "100");
	await p.locator(".stageRange").press("ArrowLeft");
	await p.locator("#full").click();
	await p.locator("#magnify").click();
	const box = await p.locator("#stage").boundingBox();
	const before = p.url();
	await p.mouse.move(box.x + 400, box.y + 200);
	await p.mouse.down();
	await p.mouse.move(box.x + 528, box.y + 150, { steps: 10 });
	assert.equal(p.url(), before);
	await p.mouse.up();
	await p.waitForURL((address) => address.searchParams.has("x"));
	const saved = new URL(p.url());
	assert.equal(saved.hash, "#compare");
	assert.equal(saved.searchParams.get("utm_source"), "chat");
	assert.equal(saved.searchParams.get("x"), "10");
	assert.ok(Number(saved.searchParams.get("y")) < 0);
	await p.reload();
	await p.locator("body.focus .studio.zoomed").waitFor();
	await assertBlend(p, 99);
	assert.equal(await p.locator("#specs").evaluate((e) => e.inert), true);
	assert.match(await p.locator("#stage").getAttribute("style"), /--dx: 10%/);
	await p.locator("#full").click();
	await p.locator("#reset").click();
	assert.equal(p.url(), url + "?utm_source=chat#compare");
});
test("Invalid URL values fall back safely and legacy view2 is removed", async (t) => {
	const p = await visit(t);
	await p.goto(
		url +
			"?mode=bad&view=unknown&view2=9&mono=0&cut=-1&fade=NaN&specs=bad&zoom=no&full=no",
	);
	await p.locator(".shot").first().waitFor();
	assert.deepEqual(await angles(p), [0, 0]);
	assert.equal(await p.locator(".rail").count(), 1);
	assert.equal(await p.locator("#stage.pair").count(), 1);
	assert.equal(await p.locator("tbody tr:visible").count(), 9);
	assert.equal(p.url(), url);
	await p.goto(url + "?view2=rear&utm_source=test#compare");
	await p.locator(".shot").first().waitFor();
	assert.equal(p.url(), url + "?utm_source=test#compare");
	assert.deepEqual(await angles(p), [0, 0]);
	await p.getByRole("button", { name: "Все", exact: true }).click();
	await p.reload();
	await p.locator(".shot").first().waitFor();
	assert.equal(await p.locator(".rail").count(), 1);
	assert.deepEqual(await angles(p), [0, 0]);
	assert.equal(await p.locator("tbody tr:has(td)").count(), 32);
});
test("Six specification tabs include matching values and comparable weights", async (t) => {
	const p = await visit(t);
	const rows = p.locator("tbody tr:has(td):visible");
	const weight = rows.filter({ hasText: "Снаряжённая масса" });
	assert.deepEqual(await weight.locator(".value").allTextContents(), [
		"188 кг",
		"189 кг",
	]);
	assert.equal(await p.locator("#specs input").count(), 0);
	assert.equal(await p.getByText("Только отличия").count(), 0);
	const groups = [
		["Основные", 9, "Высота седла"],
		["Все", 32, "Мощность"],
		["Двигатель", 11, "Охлаждение"],
		["Габариты", 8, "Высота седла"],
		["Шасси", 7, "Передняя шина"],
		["Оснащение", 10, "Контроль тяги"],
	];
	const overview = p.getByRole("group", { name: "Обзор характеристик" });
	const sections = p.getByRole("group", { name: "По разделам" });
	assert.equal(await overview.getByRole("button").count(), 2);
	assert.deepEqual(await overview.locator(".spec-count").allTextContents(), [
		"9",
		"32",
	]);
	assert.deepEqual(
		await sections.locator("button span:first-child").allInnerTexts(),
		groups.slice(2).map(([name]) => name),
	);
	for (const [name, count, label] of groups) {
		const tab = p.getByRole("button", { name, exact: true });
		assert.equal(await tab.locator(".spec-count").innerText(), String(count));
		await tab.click();
		assert.equal(await tab.getAttribute("aria-pressed"), "true");
		assert.equal(await p.locator('.tabs [aria-pressed="true"]').count(), 1);
		assert.equal(
			await p.locator('th[scope="rowgroup"]').count(),
			name === "Все" ? 4 : 0,
		);
		assert.equal(await rows.count(), count);
		const values = await rows
			.filter({ has: p.getByText(label, { exact: true }) })
			.locator(".value")
			.allTextContents();
		assert.equal(values.length, 2);
		assert.equal(values[0], values[1]);
	}
	await p.locator(".tabs button").first().click();
	assert.equal(await rows.count(), 9);
});
test("All specifications appear once under their section headings", async (t) => {
	const p = await visit(t, 375);
	await p.getByRole("button", { name: "Все", exact: true }).click();
	const headings = p.locator('tbody th[scope="rowgroup"]:visible');
	assert.deepEqual(await headings.allInnerTexts(), [
		"Двигатель",
		"Габариты",
		"Шасси",
		"Оснащение",
	]);
	const labels = await p
		.locator("tbody")
		.evaluateAll((groups) =>
			groups.map((group) =>
				Array.from(
					group.querySelectorAll('th[scope="row"]'),
					(cell) => cell.textContent,
				),
			),
		);
	assert.deepEqual(
		labels.map((group) => group.length),
		[11, 8, 5, 8],
	);
	assert.equal(new Set(labels.flat()).size, 32);
	for (const width of [320, 390, 1280]) {
		await p.setViewportSize({ width, height: 800 });
		assert.ok(
			await headings.evaluateAll((nodes) =>
				nodes.every(
					(node) =>
						node.colSpan === 3 &&
						getComputedStyle(node, "::before").content === "none" &&
						getComputedStyle(node).backgroundColor === "rgb(242, 242, 242)" &&
						Math.abs(node.offsetWidth - node.closest("table").offsetWidth) <= 1,
				),
			),
		);
	}
	await p.getByRole("button", { name: "Шасси", exact: true }).click();
	assert.equal(await headings.count(), 0);
	assert.equal(await p.locator("tbody tr:visible").count(), 7);
	await p.getByRole("button", { name: "Все", exact: true }).click();
	assert.equal(await headings.count(), 4);
});
test("Overview and section controls fit without horizontal scrolling", async (t) => {
	const p = await visit(t, 390);
	for (const width of [
		320, 375, 390, 480, 481, 680, 760, 761, 880, 881, 960, 961, 1051, 1280,
	]) {
		await p.setViewportSize({ width, height: 820 });
		const tabs = p.locator(".tabs");
		assert.ok(await tabs.evaluate((el) => el.scrollWidth <= el.clientWidth));
		assert.ok(
			await tabs.locator("fieldset").evaluateAll((groups) =>
				groups.every((group) => {
					const bounds = group.getBoundingClientRect();
					return (
						getComputedStyle(group).borderTopWidth === "1px" &&
						Array.from(group.querySelectorAll("button")).every((button) => {
							const rect = button.getBoundingClientRect();
							return (
								rect.left >= bounds.left &&
								rect.right <= bounds.right &&
								button.scrollWidth <= button.clientWidth
							);
						})
					);
				}),
			),
		);
		const [overview, sections] = await tabs
			.locator("fieldset")
			.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect()));
		if (width <= 760) assert.ok(overview.bottom < sections.top);
		else assert.ok(overview.right < sections.left);
	}
});
test("Advantages show the correct model and margin, without ranking ties or missing data", async (t) => {
	const p = await visit(t, 390);
	const wins = p.locator("tbody .advantage:visible");
	assert.equal(await wins.count(), 4);
	for (const text of [
		"Мощность",
		"Высота седла",
		"Цилиндры",
		"Рабочий объём",
	]) {
		assert.equal(
			await p
				.locator("tr")
				.filter({ hasText: text })
				.locator(".advantage")
				.count(),
			0,
		);
	}
	await p.getByRole("button", { name: "Все", exact: true }).click();
	assert.equal(await wins.count(), 5);
	for (const [name, id, gap] of [
		["Крутящий момент", "voge-r800", "+11 Н·м"],
		["Топливный бак", "voge-r800", "+1,5 л"],
		["Снаряжённая масса", "voge-r800", "Легче на 1 кг"],
		["Дорожный просвет", "cfmoto-675nk", "+5 мм"],
		["Диагональ дисплея", "voge-r800", "+2″"],
	]) {
		const row = p.locator("tbody tr:visible").filter({ hasText: name });
		assert.equal(await row.locator(".advantage").count(), 1);
		assert.ok(
			(
				await row.locator(`td[data-bike="${id}"] .advantage`).textContent()
			).endsWith(gap),
		);
	}
	for (const width of [320, 375, 680, 768, 1024, 1440]) {
		await p.setViewportSize({ width, height: 900 });
		assert.ok(
			await wins.evaluateAll((nodes) =>
				nodes.every(
					(n) =>
						n.getBoundingClientRect().right <=
						n.closest("td").getBoundingClientRect().right,
				),
			),
		);
	}
	await p.getByRole("button", { name: "Оснащение" }).click();
	assert.equal(await wins.count(), 1);
});
test("The brand and theme picker scroll away with the page", async (t) => {
	const p = await visit(t);
	for (const width of [1440, 390, 320]) {
		await p.setViewportSize({ width, height: 820 });
		await p.evaluate(() => window.scrollTo(0, 0));
		assert.equal(await p.locator("header nav,header button,dialog").count(), 0);
		assert.equal(await p.locator("header a").count(), 1);
		assert.equal(await p.locator("header input[name=theme]").count(), 3);
		const brand = p.locator("header .brand");
		const logo = await brand.boundingBox();
		assert.ok(logo.y >= 0 && logo.x >= 0 && logo.x + logo.width <= width);
		await brand.click();
		assert.ok(p.url().endsWith("#compare"));
		assert.ok(Math.abs((await p.locator("#compare").boundingBox()).y) < 1);
		await p
			.locator("table")
			.evaluate((table) =>
				window.scrollBy(0, table.getBoundingClientRect().top + 100),
			);
		const header = await p.locator("header").boundingBox();
		assert.ok(header.y + header.height <= 0);
		assert.ok(Math.abs((await p.locator("thead").boundingBox()).y) < 1);
	}
});
test("The logo wipes once in both directions and respects reduced motion", async (t) => {
	const p = await visit(t);
	const logo = p.getByRole("link", { name: "MotoMatch", exact: true });
	assert.equal(await logo.getAttribute("href"), "#compare");
	const [letters, mask, line] = await logo
		.locator("#mm-logo, #mm-reveal, .handle > g")
		.evaluateAll((nodes) =>
			nodes.map((node) => {
				const { c, e, f } = new DOMMatrix(getComputedStyle(node).transform);
				return { c, e, f };
			}),
		);
	assert.ok(letters.c < 0);
	assert.equal(mask.c, letters.c);
	assert.equal(line.c, letters.c);
	assert.equal(line.e, mask.e);
	assert.equal(line.f, mask.f);
	await logo.hover();
	assert.equal(
		await logo.evaluate((el) => el.getAnimations({ subtree: true }).length),
		0,
	);
	await p.mouse.move(0, 0);
	await p.emulateMedia({ reducedMotion: "no-preference" });
	// Sample the animation deterministically, even on a busy CI runner.
	await p.addStyleTag({
		content: ".brand .sweep { animation-play-state: paused !important }",
	});
	const original = await logo.screenshot();
	await logo.hover();
	const verifyFrame = async (fraction, expected) => {
		const positions = await logo.evaluate((el, f) => {
			for (const animation of el.getAnimations({ subtree: true })) {
				animation.currentTime =
					animation.effect.getComputedTiming().endTime * f;
			}
			const width = el.querySelector("svg").viewBox.baseVal.width;
			return Array.from(
				el.querySelectorAll(".sweep"),
				(layer) => new DOMMatrix(getComputedStyle(layer).transform).e / width,
			);
		}, fraction);
		assert.equal(positions.length, 2);
		for (const x of positions) assert.ok(Math.abs(x - expected) < 0.001);
	};
	await verifyFrame(0.25, 0.5);
	await verifyFrame(0.5, 1);
	assert.ok(!original.equals(await logo.screenshot()));
	await verifyFrame(0.75, 0.5);
	await logo.evaluate((el) => {
		for (const a of el.getAnimations({ subtree: true })) a.finish();
	});
	await p.locator(".brand.sweeping").waitFor({ state: "detached" });
	assert.ok(original.equals(await logo.screenshot()));
});
test("Comparison requests go directly to Telegram only", async (t) => {
	const p = await visit(t);
	const request = p.getByRole("region", {
		name: "Какие мотоциклы сравнить дальше?",
	});
	assert.match(await request.innerText(), /За чашку кофе/);
	assert.match(await request.innerText(), /в личке/);
	assert.equal(await request.getByRole("link").count(), 1);
	assert.equal(await p.locator('a[href^="mailto:"]').count(), 0);
	const telegram = request.getByRole("link", { name: "Telegram @fps20only" });
	assert.equal(await telegram.getAttribute("href"), "https://t.me/fps20only");
	assert.equal(await telegram.getAttribute("rel"), "noopener");
	for (const width of [320, 390, 581, 760, 761, 768, 961, 1280, 1920]) {
		await p.setViewportSize({ width, height: 820 });
		await request.scrollIntoViewIfNeeded();
		const box = await request.boundingBox();
		const column = await p.locator("#sources").boundingBox();
		const title = await request.getByRole("heading").boundingBox();
		const copy = await request.locator("p").boundingBox();
		const chat = await telegram.boundingBox();
		assert.ok(box.x >= 0 && box.x + box.width <= width);
		assert.ok(box.x < column.x && box.width > column.width);
		assert.ok(Math.abs(title.x - column.x) < 1);
		assert.ok(Math.abs(chat.x + chat.width - (column.x + column.width)) < 1);
		assert.ok(chat.x >= box.x && chat.x + chat.width <= box.x + box.width);
		assert.ok(chat.height >= 44);
		assert.ok(copy.x + copy.width < chat.x || copy.y + copy.height < chat.y);
	}
});
test("Offline footer keeps both links accessible on narrow and wide screens", async (t) => {
	const p = await visit(t);
	const repo = p.getByRole("link", { name: "Код на GitHub" });
	assert.equal(
		await repo.getAttribute("href"),
		"https://github.com/fps20only/motomatch",
	);
	assert.equal(await repo.getAttribute("target"), "_blank");
	assert.equal(await repo.getAttribute("rel"), "noopener");
	const back = p.getByRole("link", { name: "К сравнению" });
	for (const width of [320, 390, 1440]) {
		await p.setViewportSize({ width, height: 820 });
		await repo.scrollIntoViewIfNeeded();
		const request = await p.locator(".request").boundingBox();
		const footer = p.locator(".project-links");
		assert.equal(
			await footer.evaluate((el) => getComputedStyle(el).borderTopWidth),
			"0px",
		);
		const left = await back.boundingBox();
		const right = await repo.boundingBox();
		const gap = left.y - request.y - request.height;
		assert.ok(gap >= 0 && gap <= 12);
		assert.ok(left.x >= 0 && left.x + left.width < right.x);
		assert.ok(right.x + right.width <= width && right.height >= 44);
	}
	await back.click();
	assert.ok(p.url().endsWith("#compare"));
});
test("Small screen touch, shared angle and layout across breakpoints", async (t) => {
	const p = await visit(t, 390);
	assert.equal(await p.locator(".shot").count(), 8);
	const tiles = await p
		.locator(".shot")
		.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top));
	assert.equal(new Set(tiles).size, 2);
	assert.equal(tiles.filter((y) => y === tiles[0]).length, 4);
	await p.locator(".shot").nth(3).tap();
	assert.deepEqual(await angles(p), [3, 3]);
	await p.locator("[data-mode=wipe]").tap();
	await p.locator("#stage").tap({ position: { x: 115, y: 140 } });
	assert.equal(await p.locator(".wipe .stageRange").inputValue(), "29");
	for (const width of [
		320, 375, 430, 680, 690, 768, 801, 960, 1024, 1100, 1440,
	]) {
		await p.setViewportSize({ width, height: 820 });
		assert.equal(
			await p.evaluate(() => document.documentElement.scrollWidth),
			width,
			`overflow at ${width}`,
		);
	}
});
test("Monochrome is reversible at every angle and independent of zoom and split", async (t) => {
	const p = await visit(t);
	const mode = async (on) => {
		assert.equal(
			await p.locator("#mono").getAttribute("aria-pressed"),
			String(on),
		);
		assert.equal(
			await p.locator("#color").getAttribute("aria-pressed"),
			String(!on),
		);
		assert.ok(
			await p
				.locator(".studio,.rail,.head,#specs,#sources")
				.evaluateAll((nodes) =>
					nodes.every((el) => getComputedStyle(el).filter === "none"),
				),
		);
		assert.deepEqual(
			await p
				.locator("h1 .bikeName")
				.evaluateAll((nodes) =>
					nodes.map((el) => getComputedStyle(el, "::before").backgroundColor),
				),
			["rgb(255, 204, 0)", "rgb(0, 172, 217)"],
		);
		assert.equal(
			await p.locator(".brand svg").evaluate((el) => getComputedStyle(el).fill),
			"rgb(36, 91, 244)",
		);
		assert.equal(await p.locator(".frame svg, #pearl, #graphite").count(), 0);
		const shots = await p.locator(".frame img").evaluateAll(async (nodes) =>
			Promise.all(
				nodes.map(async (img) => {
					await img.decode();
					return {
						src: img.currentSrc,
						index: Number(img.dataset.index),
						width: img.naturalWidth,
						height: img.naturalHeight,
					};
				}),
			),
		);
		assert.equal(shots.length, bikes.length);
		for (const [i, bike] of bikes.entries()) {
			const { src, index, width, height } = shots[i];
			const file = (on ? bike.monoPhotos : bike.photos)[index];
			assert.ok(
				src.split(",")[1] === readFileSync(`public/${file}`, "base64"),
				file,
			);
			assert.deepEqual(
				[width, height],
				[bike.gallery.width, bike.gallery.height],
			);
		}
	};
	await mode(false);
	await p.locator("#mono").click();
	await mode(true);
	await p.locator(".shot").nth(5).click();
	await p.locator("[data-mode=wipe]").click();
	await drag(p, 0.5, 0.61);
	await p.locator("#magnify").click();
	await p.locator("#full").click();
	for (const on of [false, true]) {
		await p.locator(on ? "#mono" : "#color").click();
		await mode(on);
		assert.deepEqual(await angles(p), [5, 5]);
		assert.equal(await p.locator(".wipe .stageRange").inputValue(), "61");
		assert.equal(await p.locator(".studio.zoomed").count(), 1);
		assert.equal(await p.locator("body.focus").count(), 1);
	}
	await p.locator("#full").click();
	await p.locator("#reset").click();
	for (let n = 0; n < 8; n++) {
		await p.locator(".shot").nth(n).click();
		await p.locator("#color").click();
		await mode(false);
		await p.locator("#mono").click();
		await mode(true);
		assert.deepEqual(await angles(p), [n, n]);
	}
	for (const width of [320, 375, 390, 680, 704, 980, 1001, 1024, 1440]) {
		await p.setViewportSize({ width, height: 820 });
		const actions = await p.locator(".actions").boundingBox();
		const tones = await p.locator(".tones").boundingBox();
		const modes = await p.locator(".modes").boundingBox();
		assert.ok(
			tones.x + tones.width <= actions.x &&
				(modes.y + modes.height <= Math.min(tones.y, actions.y) ||
					(tones.x + tones.width <= modes.x &&
						modes.x + modes.width <= actions.x)) &&
				Math.abs(modes.x + modes.width / 2 - width / 2) < 1,
			`controls overlap at ${width}`,
		);
	}
});

test("Photos share scale and ground across shared views and zoom without a grid", async (t) => {
	const p = await visit(t);
	assert.equal(await p.getByRole("button", { name: "Сетка" }).count(), 0);
	async function verify() {
		assert.equal(
			await p.locator(".photo-grid,.measurements,.grid-key").count(),
			0,
		);
		const [v, c] = await p.evaluate(() => {
			// Independent landmarks: wheelbase, mirror height or rear tyre diameter.
			const refs = [
				{
					0: [552.5, 1.405, 635],
					2: [645.5, 1.16, 737.5],
					5: [322, 0.6298, 733],
				},
				{ 0: [430, 1.4, 530.5], 2: [437, 1.155, 552], 5: [205, 0.6298, 540.5] },
			];
			return Array.from(document.querySelectorAll(".frame img"), (img, i) => {
				const photo = img.getBoundingClientRect();
				const [size, metres, floor] = refs[i][img.dataset.index];
				const unit = photo.width / 1000;
				return {
					metre: (size * unit) / metres,
					ground: photo.y + floor * unit,
				};
			});
		});
		assert.ok(v.metre > 0 && Math.abs(v.metre - c.metre) < 0.1);
		assert.ok(Math.abs(v.ground - c.ground) < 0.1);
		return v.metre;
	}
	await verify();
	await p.locator(".shot").nth(2).click();
	await verify();
	await p.locator(".shot").nth(5).click();
	await verify();
	await p.locator("[data-mode=wipe]").click();
	const normal = await verify();
	await p.locator("#magnify").click();
	await drag(p, 0.25, 0.38);
	assert.ok(Math.abs((await verify()) / normal - 1.75) < 0.01);
	assert.deepEqual(await angles(p), [5, 5]);
	await p.locator("[data-mode=blend]").click();
	await verify();
	await p.setViewportSize({ width: 390, height: 840 });
	await p.locator("[data-mode=pair]").click();
	await verify();
});

test("Three-quarter views align the outer edges of the near tyres", async (t) => {
	const p = await visit(t);
	// Outer tread x, contact y and projected wheel height in the original photos.
	const pairs = [
		[1, [411, 1838, 794], [713, 1396, 512]],
		[3, [2152, 1807, 794], [1881, 1395, 512]],
		[5, [401, 1876, 824], [729, 1384, 525]],
		[7, [2137, 1804, 817], [1872, 1381, 525]],
	];
	for (const width of [390, 1440]) {
		await p.setViewportSize({ width, height: 900 });
		for (const mode of ["pair", "wipe", "blend"]) {
			await p.locator(`[data-mode="${mode}"]`).click();
			for (const [angle, ...points] of pairs) {
				await p.locator(".shot").nth(angle).click();
				const [v, c] = await p.locator(".frame img").evaluateAll(
					async (images, marks) =>
						Promise.all(
							images.map(async (img, i) => {
								await img.decode();
								const [x, y, height] = marks[i];
								const photo = img.getBoundingClientRect();
								const cell = img.closest(".cell").getBoundingClientRect();
								const unit = photo.width / img.naturalWidth;
								return {
									edge: photo.x - cell.x + x * unit,
									ground: photo.y + y * unit,
									height: height * unit,
								};
							}),
						),
					points,
				);
				const context = JSON.stringify({ width, mode, angle, v, c });
				assert.ok(Math.abs(v.edge - c.edge) < 0.1, context);
				assert.ok(Math.abs(v.ground - c.ground) < 0.5, context);
				assert.ok(Math.abs(v.height - c.height) < 0.5, context);
			}
		}
	}
});

test("Front and rear tyres stay centred at the height-based scale", async (t) => {
	const p = await visit(t);
	for (const width of [1250, 390]) {
		await p.setViewportSize({ width, height: 840 });
		for (const angle of [2, 6]) {
			await p.locator(".shot").nth(angle).click();
			await p
				.locator(".frame img")
				.evaluateAll((nodes) => Promise.all(nodes.map((img) => img.decode())));
			const png = await p.locator("#stage").screenshot();
			const [a, b] = await p.evaluate(
				async ({ src, angle }) => {
					const img = new Image();
					img.src = src;
					await img.decode();
					const canvas = document.createElement("canvas");
					canvas.width = img.width;
					canvas.height = img.height;
					const ctx = canvas.getContext("2d");
					ctx.drawImage(img, 0, 0);
					// Scan the full tread below the fork or swingarm, away from the contact patch.
					const y = Math.round(img.height * (angle === 2 ? 0.872 : 0.838));
					const row = ctx.getImageData(0, y, img.width, 1).data;
					return [0.25, 0.75].map((fraction) => {
						const x = Math.floor(img.width * fraction);
						let left = x,
							right = x;
						while (left > 0 && row[left * 4] < 118) left--;
						while (right < img.width && row[right * 4] < 118) right++;
						return { size: right - left - 1, offset: (right + left) / 2 - x };
					});
				},
				{ src: `data:image/png;base64,${png.toString("base64")}`, angle },
			);
			assert.ok(a.size > 8 && b.size > 8);
			// Compare each tread against its own photo, preserving perspective.
			const widths = await p
				.locator(".frame img")
				.evaluateAll((nodes) =>
					nodes.map((img) => img.getBoundingClientRect().width),
				);
			const tread = angle === 2 ? [68, 42.5] : [106, 62.5];
			for (const [i, tyre] of [a, b].entries()) {
				assert.ok(
					Math.abs(tyre.size - (widths[i] * tread[i]) / 1000) <= 1,
					JSON.stringify({ width, angle, a, b, widths }),
				);
			}
			assert.ok(Math.abs(a.offset) <= 1 && Math.abs(b.offset) <= 1);
		}
	}
});

// Check the catalogue photos themselves. A clip or a CSS rotation cannot fix a
// failed alignment between the tyre and the middle of the handlebars.
test("All 675NK photos keep their natural geometry and the steering is upright", async (t) => {
	const page = await visit(t);
	for (let angle = 0; angle < 8; angle++) {
		await page.locator(".shot").nth(angle).click();
		const cf = page.locator(".frame img").last();
		const info = await cf.evaluate(async (img, angle) => {
			await img.decode();
			const style = getComputedStyle(img);
			const { naturalWidth: w, naturalHeight: h } = img;
			const drift = [];
			if (angle === 2 || angle === 6) {
				const canvas = document.createElement("canvas");
				canvas.width = w;
				canvas.height = h;
				const ctx = canvas.getContext("2d");
				ctx.drawImage(img, 0, 0);
				// Midpoints of the bar ends and of the unobstructed tyre tread.
				const centre = (from, to) => {
					const pixels = ctx.getImageData(0, from, w, to - from).data;
					let left = w,
						right = 0;
					for (let i = 0; i < pixels.length; i += 4) {
						if (pixels[i] > 95) continue;
						const x = (i / 4) % w;
						left = Math.min(left, x);
						right = Math.max(right, x);
					}
					return { mid: (left + right) / 2, span: right - left };
				};
				const bar = centre(433, 512),
					tyre = centre(1210, 1320);
				drift.push(
					bar.span / w,
					tyre.span / w,
					Math.abs(bar.mid - tyre.mid) / w,
				);
			}
			return {
				w,
				h,
				transform: style.transform,
				clip: style.clipPath,
				ratio: parseFloat(style.width) / parseFloat(style.height),
				drift,
			};
		}, angle);
		assert.deepEqual([info.w, info.h], [2560, 1707]);
		assert.equal(info.transform, "none");
		assert.equal(info.clip, "none");
		assert.ok(Math.abs(info.ratio - info.w / info.h) < 0.001);
		if (info.drift.length) {
			const [bar, tyre, offset] = info.drift;
			assert.ok(bar > 0.22 && tyre > 0.035);
			assert.ok(offset < 0.01, JSON.stringify(info));
		}
		await page.locator("#color").click();
		assert.equal(
			await cf.evaluate((img) => getComputedStyle(img).transform),
			"none",
		);
		await page.locator("#mono").click();
	}
});

test("Front and rear views always use catalogue height with a shared ground line", async (t) => {
	const p = await visit(t);
	const picker = p.locator("#scalePicker, [data-scale]");
	assert.equal(await picker.count(), 0);
	for (const width of [1250, 390]) {
		await p.setViewportSize({ width, height: 840 });
		for (const mode of ["pair", "wipe", "blend"]) {
			await p.locator(`[data-mode="${mode}"]`).click();
			for (const angle of [2, 6]) {
				await p.locator(".shot").nth(angle).click();
				assert.equal(await picker.count(), 0);
				assert.equal(await p.locator(".hint").isVisible(), true);
				assert.equal(await p.locator(".under input").count(), 0);
				const [v, c] = await p.locator(".frame img").evaluateAll(
					async (nodes, a) =>
						Promise.all(
							nodes.map(async (n, b) => {
								await n.decode();
								// Independent landmarks (mirror edge, tyre contact), native pixels.
								const [top, bottom] = (
									a === 2
										? [
												[236, 1888],
												[295, 1413],
											]
										: [
												[182, 1902],
												[314, 1393],
											]
								)[b];
								const rect = n.getBoundingClientRect();
								const unit = rect.height / n.naturalHeight;
								return {
									height: (bottom - top) * unit,
									ground: rect.y + bottom * unit,
									stretch: Math.abs(rect.width / n.naturalWidth - unit),
								};
							}),
						),
					angle,
				);
				assert.ok(Math.abs((v.height * 1155) / 1160 - c.height) < 0.6);
				assert.ok(Math.abs(v.ground - c.ground) < 0.25);
				assert.ok(v.stretch < 0.0001 && c.stretch < 0.0001);
			}
		}
	}
	await p.locator("#reset").click();
	await p.locator(".shot").nth(2).click();
	assert.equal(await picker.count(), 0);
	assert.equal(await p.locator(".hint").isVisible(), true);
});

test("Only monochrome neutralises the 675NK headlight trim and front fender", async (t) => {
	const p = await visit(t, 1440);
	for (const [angle, x, y] of [
		[0, 321, 278],
		[2, 509, 342],
	]) {
		await p.locator(".shot").nth(angle).click();
		const cf = p.locator(".frame img").last();
		await cf.evaluate((img) => img.decode());
		const box = await cf.boundingBox();
		const sample = async () => {
			await cf.evaluate((img) => img.decode());
			const png = await p.screenshot({
				clip: {
					x: Math.round(box.x + (x * box.width) / 1024) - 2,
					y: Math.round(box.y + (y * box.width) / 1024) - 2,
					width: 4,
					height: 4,
				},
			});
			return p.evaluate(
				async (src) => {
					const img = new Image();
					img.src = src;
					await img.decode();
					const ctx = document.createElement("canvas").getContext("2d");
					ctx.drawImage(img, 0, 0);
					const data = ctx.getImageData(0, 0, 4, 4).data;
					let tint = 0;
					for (let i = 0; i < data.length; i += 4)
						tint += data[i + 2] - data[i];
					return tint / 16;
				},
				`data:image/png;base64,${png.toString("base64")}`,
			);
		};
		const original = await sample();
		assert.ok(original > 12);
		await p.locator("#mono").click();
		assert.ok(Math.abs(await sample()) <= 5);
		await p.locator("#color").click();
		assert.equal(await sample(), original);
	}
});

test("Only dark photos share a single halo across comparison modes", async (t) => {
	const p = await visit(t);
	const group = p.locator("#stage .photo-halo");
	const effect = () => group.evaluate((el) => getComputedStyle(el).filter);
	const floor = () =>
		p
			.locator("#stage")
			.evaluate((el) => getComputedStyle(el, "::before").content);
	const frames = () =>
		p
			.locator(".frame img")
			.evaluateAll((nodes) =>
				nodes.map((el) => el.getBoundingClientRect().toJSON()),
			);
	assert.equal(await effect(), "none");
	assert.equal(await floor(), "none");
	const before = await frames();
	await p.emulateMedia({ colorScheme: "dark" });
	assert.deepEqual(await frames(), before);
	const halo = await effect();
	assert.match(halo, /^drop-shadow\(/);
	assert.notEqual(await floor(), "none");
	for (const mode of ["pair", "wipe", "blend"]) {
		await p.locator(`[data-mode=${mode}]`).click();
		assert.equal(await group.locator(".cell").count(), 2);
		assert.equal(await effect(), halo);
		assert.equal(await group.locator(".divider, .stageRange").count(), 0);
	}
	await p.locator('input[value="light"]').check();
	assert.equal(await effect(), "none");
	assert.equal(await floor(), "none");
	await p.locator('input[value="dark"]').check();
	assert.equal(await effect(), halo);
	assert.notEqual(await floor(), "none");
});
test("Offline theme follows the system, remembers an override and leaves the gallery alone", async (t) => {
	const page = await visit(t, 390);
	const radio = (value) => page.locator(`input[name=theme][value="${value}"]`);
	const background = () =>
		page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	const checkBrand = async () => {
		const colors = await page
			.locator(".brand svg")
			.evaluate((svg) => [
				getComputedStyle(svg).fill,
				getComputedStyle(svg.querySelector("use[clip-path]")).color,
				getComputedStyle(svg.querySelector(".handle > g path:last-child"))
					.stroke,
				getComputedStyle(svg.querySelector(".handle circle")).fill,
			]);
		assert.deepEqual(colors, Array(4).fill("rgb(36, 91, 244)"));
	};
	const system = radio("system");
	assert.ok(await system.isChecked());
	await page.locator(".shot").nth(3).tap();
	await page.locator("#mono").tap();
	const url = page.url();
	const light = await background();
	await checkBrand();
	await page.emulateMedia({ colorScheme: "dark" });
	const dark = await background();
	assert.notEqual(dark, light);
	await checkBrand();
	await radio("light").tap();
	assert.equal(await background(), light);
	assert.equal(page.url(), url);
	assert.deepEqual(await angles(page), [3, 3]);
	assert.equal(
		await page.locator("#mono").getAttribute("aria-pressed"),
		"true",
	);
	await page.reload();
	await radio("light").waitFor();
	assert.ok(await radio("light").isChecked());
	assert.equal(await background(), light);
	await radio("light").press("ArrowRight");
	assert.ok(await radio("dark").isChecked());
	assert.deepEqual(await angles(page), [3, 3]);
	await page.emulateMedia({ colorScheme: "light" });
	assert.equal(await background(), dark);
	await checkBrand();
	await system.tap();
	assert.equal(await background(), light);
	await page.reload();
	await system.waitFor();
	assert.ok(await system.isChecked());
});

test("Portrait comparison stacks the photos, keeps one scale and fits on phones", async (t) => {
	const p = await visit(t, 390);
	const boxes = () =>
		p
			.locator(".cell")
			.evaluateAll((nodes) =>
				nodes.map((el) => el.getBoundingClientRect().toJSON()),
			);
	const width = () =>
		p
			.locator(".frame img")
			.first()
			.evaluate((el) => el.getBoundingClientRect().width);
	const initial = await width();
	await p.locator("#full").tap();
	assert.ok((await width()) > initial * 1.8);
	for (const [w, h] of [
		[320, 568],
		[375, 667],
		[390, 844],
		[430, 932],
		[568, 320],
		[667, 375],
		[844, 390],
		[932, 430],
	]) {
		await p.setViewportSize({ width: w, height: h });
		for (const mode of ["pair", "wipe", "blend"]) {
			await p.locator(`[data-mode=${mode}]`).tap();
			const [a, b] = await boxes();
			assert.equal(a.width, b.width);
			assert.ok(Math.abs(a.height - b.height) <= 1);
			if (mode !== "pair") assert.deepEqual(a, b);
			else if (h > w) assert.ok(a.bottom < b.top && a.width === w);
			else assert.ok(a.right === b.left && a.top === b.top);
			const viewport = await p
				.locator("#compare")
				.evaluate((el) => [el.scrollWidth, el.scrollHeight]);
			assert.deepEqual(viewport, [w, h]);
			const controls = await p
				.locator(".actions,.modes,.tones,.shot")
				.evaluateAll((nodes) =>
					nodes.map((el) => el.getBoundingClientRect().toJSON()),
				);
			for (const r of controls)
				assert.ok(r.left >= 0 && r.right <= w && r.top >= 0 && r.bottom <= h);
			assert.ok(
				controls[1].bottom <= controls[0].top ||
					(controls[0].right <= controls[1].left &&
						controls[1].right <= controls[2].left),
			);
		}
	}
});
test("Touch zoom follows the selected detail on both bikes and restores the URL", async (t) => {
	const p = await visit(t, 390);
	await p.locator("#full").tap();
	const session = await p.context().newCDPSession(p);
	const touch = (type, points = []) =>
		session.send("Input.dispatchTouchEvent", {
			type,
			touchPoints: points.map(([x, y], id) => ({ x, y, id })),
		});
	const box = await p.locator(".cell").last().boundingBox();
	const y = Math.round(box.y + box.height / 2);
	const pinch = async (start, end) => {
		await touch("touchStart", [
			[130 - start, y],
			[130 + start, y],
		]);
		await touch("touchMove", [
			[130 - end, y],
			[130 + end, y],
		]);
		await touch("touchEnd");
	};
	const scale = () =>
		p
			.locator(".frame")
			.evaluateAll((nodes) =>
				nodes.map((el) => new DOMMatrix(getComputedStyle(el).transform).a),
			);
	await pinch(40, 90);
	assert.deepEqual(await scale(), [2.25, 2.25]);
	assert.deepEqual(await angles(p), [0, 0]);
	const params = new URL(p.url()).searchParams;
	assert.equal(params.get("zoom"), "2.25");
	assert.ok(Math.abs(Number(params.get("x")) - 20.8) < 0.2);
	await p.reload();
	await p.locator("body.focus .studio.zoomed").waitFor();
	assert.deepEqual(await scale(), [2.25, 2.25]);
	await pinch(90, 35);
	assert.deepEqual(await scale(), [1, 1]);
	await p.touchscreen.tap(275, y);
	await p.touchscreen.tap(275, y);
	assert.deepEqual(await scale(), [2, 2]);
	assert.ok(Number(new URL(p.url()).searchParams.get("x")) < 0);
	await p.touchscreen.tap(275, y);
	await p.touchscreen.tap(275, y);
	assert.deepEqual(await scale(), [1, 1]);
	for (const mode of ["wipe", "blend"]) {
		await p.locator(`[data-mode=${mode}]`).tap();
		await pinch(30, 100);
		assert.deepEqual(await scale(), [3, 3]);
		assert.equal(await p.locator(".stageRange").inputValue(), "50");
		await p.locator("#reset").tap();
		assert.deepEqual(await scale(), [1, 1]);
	}
});
