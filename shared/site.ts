import type { Area } from "./masks.ts";
import { type Dimensions, readings, type Specs } from "./specs.ts";

export const base = "https://motomatch.chernikov.pro/";
export const views = [
	"left",
	"front-left",
	"front",
	"front-right",
	"right",
	"rear-right",
	"rear",
	"rear-left",
];

// Coordinates at 1000 px wide. The last number measures the wheelbase in
// profile or the nearest tyre in ¾. Front and rear use the mirror height.
type Landmarks = [
	x: number,
	ground: number,
	top: number,
	left: number,
	right: number,
	span?: number,
];
export type Shot = [number, number, number, number, number, number];
type PhotoSet = {
	width: number;
	height: number;
	filter: "pearl" | "graphite" | "neutral";
	viewBox?: string;
	covers?: Area[][];
	trim?: string[];
	panels?: [number, string][];
	shadow?: { tilts: number[]; contact: number[]; span: number[] };
	shots: Landmarks[];
};
type Model = {
	id: string;
	brand: string;
	model: string;
	accent: `#${string}`;
	format: "webp" | "jpg";
	market: string;
	url: string;
	notes: { before: string; url: string; label: string; after: string }[];
	dimensions: Dimensions;
	specs: Specs;
	gallery: PhotoSet;
};

export function defineBike(model: Model) {
	const { id, brand, dimensions: d, gallery: g } = model;
	for (const list of [
		g.shots,
		g.covers,
		g.trim,
		g.panels,
		g.shadow?.tilts,
		g.shadow?.contact,
		g.shadow?.span,
	]) {
		if (list && list.length !== views.length)
			throw Error(`Проверьте восемь ракурсов ${id}`);
	}
	const shots = g.shots.map(([x, ground, top, left, right, span], i): Shot => {
		const mm =
			i % 4 === 0
				? d.wheelbase
				: i % 4 === 2
					? d.height
					: i < 4
						? d.front.diameter
						: d.rear.diameter;
		const reference = i % 4 === 2 ? ground - top : span;
		if (
			!reference ||
			reference <= 0 ||
			mm <= 0 ||
			ground <= top ||
			left >= right
		)
			throw Error(`Неверная геометрия ${id}/${views[i]}`);
		return [x, ground, top, left, right, (reference * 1000) / mm];
	});
	return {
		...model,
		name: `${brand} ${model.model}`,
		path: `/bikes/${id}/`,
		gallery: { ...g, shots },
		specs: readings(d, model.specs),
		photos: views.map((view) => `images/${id}-${view}.${model.format}`),
	};
}
export type Bike = ReturnType<typeof defineBike>;
export type Pair = [Bike, Bike];
type Entry = {
	ids: [string, string];
	description?: string;
	topics?: { title: string; paragraphs: string[] }[];
};
export function createCatalog(models: Bike[], entries: Entry[]) {
	const registry = new Map<string, Bike>();
	for (const bike of models) {
		if (
			!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(bike.id) ||
			bike.id.includes("-vs-") ||
			registry.has(bike.id)
		)
			throw Error(`Неверный или повторный id модели: ${bike.id}`);
		registry.set(bike.id, bike);
	}
	const seen = new Set<string>();
	const comparisons = entries.map(
		({ ids: [a, b], description, topics = [] }) => {
			const first = registry.get(a),
				second = registry.get(b);
			const key = [a, b].sort().join("/");
			if (!first || !second || a === b || seen.has(key))
				throw Error(`Неверная или повторная пара: ${a}, ${b}`);
			seen.add(key);
			const bikes: Pair = [first, second];
			const slug = `${a}-vs-${b}`;
			const title = `${first.name} vs ${second.name}`;
			return {
				slug,
				title,
				bikes,
				topics,
				path: `/compare/${slug}/`,
				card: `images/${slug}.jpg`,
				description:
					description ??
					`Сравните ${first.name} и ${second.name} в восьми ракурсах. Мощность, масса, размеры и оснащение обеих моделей.`,
			};
		},
	);
	const featured = comparisons[0];
	if (!featured) throw Error("Нужна хотя бы одна пара для главной");
	const routes = [
		"/compare/",
		"/bikes/",
		...comparisons.map((c) => c.path),
		...models.map((b) => b.path),
	];
	return { models, comparisons, featured, routes };
}
export type Comparison = ReturnType<typeof createCatalog>["featured"];
type Thumbnail = { src: string; srcset?: string };
export function angleThumbnails(
	source: (small: string, dense: string) => Thumbnail,
) {
	return views.map((view) => {
		const image = (suffix: string) => {
			const file = `${view}${suffix}.webp`;
			return source(`images/angles/240/${file}`, `images/angles/480/${file}`);
		};
		return { regular: image(""), active: image("-active") };
	});
}
export type GalleryImages = {
	photos: string[][];
	thumbs: ReturnType<typeof angleThumbnails>;
};
export function webImages(bikes: Pair): GalleryImages {
	return {
		photos: bikes.map((bike) => bike.photos.map((file) => `/${file}`)),
		thumbs: angleThumbnails((small, dense) => ({
			srcset: `/${dense} 2x`,
			src: `/${small}`,
		})),
	};
}
export function highlights(bike: Bike) {
	const { displacement, power, torque } = bike.specs;
	return [displacement, power, torque]
		.map((v) => (Array.isArray(v) ? v[0] : v))
		.join("   ·   ");
}
