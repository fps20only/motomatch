import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTable } from "../app/utils/table.ts";
import { catalog } from "../shared/catalog.ts";
import { createCatalog, webImages } from "../shared/site.ts";

const [a, b] = catalog.featured.bikes;
test("Pairs reuse a model in either position with independent routes and previews", () => {
	const c = { ...a, id: "third", name: "Third", path: "/bikes/third/" };
	const list = createCatalog(
		[a, b, c],
		[{ ids: [a.id, b.id] }, { ids: [b.id, c.id] }],
	);
	const second = list.comparisons[1];
	assert.equal(list.featured.bikes[1], second.bikes[0]);
	assert.equal(second.path, `/compare/${b.id}-vs-third/`);
	assert.equal(second.card, `images/${b.id}-vs-third.jpg`);
	assert.ok(second.description.includes(c.name));
	assert.equal(second.title, `${b.name} vs Third`);
	assert.deepEqual(second.topics, []);
	assert.deepEqual(
		webImages(second.bikes).thumbs,
		webImages(list.featured.bikes).thumbs,
	);
	assert.equal(webImages(second.bikes).photos[0][0], `/${b.photos[0]}`);
	assert.deepEqual(
		webImages(second.bikes).monoPhotos[0],
		b.monoPhotos.map((file) => `/${file}`),
	);
	assert.equal(list.routes.filter((path) => path === b.path).length, 1);
	assert.equal(new Set(list.routes).size, 7);
});
test("Invalid models and ambiguous or missing pairs fail at build time", () => {
	const pair = { ids: [a.id, b.id] };
	for (const entries of [
		[],
		[pair, pair],
		[pair, { ids: [b.id, a.id] }],
		[{ ids: [a.id, a.id] }],
		[{ ids: [a.id, "unknown"] }],
	])
		assert.throws(() => createCatalog([a, b], entries), /пара/);
	for (const id of [b.id, "a-vs-b", "../model"])
		assert.throws(
			() => createCatalog([a, b, { ...a, id }], [pair]),
			/id модели/,
		);
});

test("Badges follow their model, and different units or missing readings never win", () => {
	const weight = (bikes) =>
		buildTable(bikes).find((r) => r.label === "Снаряжённая масса").cells;
	const [first, second] = weight([b, a]);
	assert.equal(first.badge, undefined);
	assert.equal(second.badge, "Легче на 1 кг");
	for (const value of ["Не указано", "200 фунтов"]) {
		const cells = weight([a, { ...b, specs: { ...b.specs, weight: value } }]);
		assert.ok(cells.every((c) => !c.badge && !c.width));
	}
});
