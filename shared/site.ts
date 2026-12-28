export const base = "https://motomatch.chernikov.pro/";

function defineBike(bike: {
	id: string;
	brand: string;
	model: string;
	accent: `#${string}`;
	format: "webp" | "jpg";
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
	}),
	defineBike({
		id: "cfmoto-675nk",
		brand: "CFMOTO",
		model: "675NK",
		accent: "#00acd9",
		format: "jpg",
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
	views.map((view) => `images/${id}-${view}-small.webp`),
);
export const images = [...paths, ...thumbs].map((list) =>
	list.map((file) => `/${file}`),
);
export const card = "images/voge-r800-vs-cfmoto-675nk.jpg";
