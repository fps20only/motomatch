export const base = "https://motomatch.chernikov.pro/";
const models = ["voge-r800", "cfmoto-675nk"];
const views = [
	"left",
	"front-left",
	"front",
	"front-right",
	"right",
	"rear-right",
	"rear",
	"rear-left",
];
export const paths = models.map((model, i) =>
	views.map((view) => `images/${model}-${view}.${i ? "jpg" : "webp"}`),
);
export const thumbs = views.map(
	(view) => `images/voge-r800-${view}-small.webp`,
);
export const images = [...paths, thumbs].map((list) =>
	list.map((file) => `/${file}`),
);
export const card = "images/voge-r800-vs-cfmoto-675nk.jpg";
