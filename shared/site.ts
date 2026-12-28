export const base = "https://motomatch.chernikov.pro/";

function defineBike(bike: {
	id: string;
	brand: string;
	model: string;
	accent: `#${string}`;
	format: "webp" | "jpg";
	// Full image width at the largest 1x rail size, including catalogue margins.
	thumbWidth: number;
}) {
	return { ...bike, name: `${bike.brand} ${bike.model}` };
}

export const bikes = [
	defineBike({
		id: "voge-r800",
		brand: "VOGE",
		model: "R800",
		accent: "#ffcc00",
		format: "webp",
		thumbWidth: 130,
	}),
	defineBike({
		id: "cfmoto-675nk",
		brand: "CFMOTO",
		model: "675NK",
		accent: "#00acd9",
		format: "jpg",
		thumbWidth: 162,
	}),
] as const;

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
export const paths = bikes.map(({ id, format }) =>
	views.map((view) => `images/${id}-${view}.${format}`),
);
export const thumbs = bikes.map(({ id }) =>
	views.map((view) => ({
		small: `images/${id}-${view}-small.webp`,
		dense: `images/${id}-${view}-small-2x.webp`,
	})),
);
export type GalleryImages = {
	photos: string[][];
	thumbs: { src: string; srcset?: string }[][];
};
export const images: GalleryImages = {
	photos: paths.map((row) => row.map((file) => `/${file}`)),
	thumbs: thumbs.map((row) =>
		row.map(({ small, dense }) => ({
			srcset: `/${dense} 2x`,
			src: `/${small}`,
		})),
	),
};
export const card = "images/voge-r800-vs-cfmoto-675nk.jpg";
