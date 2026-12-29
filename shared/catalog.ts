import { added } from "./added.ts";
import { at } from "./at.ts";
import cf from "./bikes/cfmoto-675nk.ts";
import voge from "./bikes/voge-r800.ts";
import { geometry } from "./geometry.ts";
import { type Bike, createCatalog, highlights } from "./site.ts";

export const catalog = createCatalog(
	[voge, cf, ...added.map(({ bike }) => bike)],
	[
		{
			ids: [voge.id, cf.id],
			description:
				"Чем отличаются VOGE R800 и CFMOTO 675NK при одинаковой мощности 70 кВт? Сравните крутящий момент, массу, габариты и оснащение. Фото в восьми ракурсах.",
			topics: [
				{
					title: "Двигатель и обороты",
					paragraphs: [
						"Оба мотоцикла развивают 70 кВт. Двухцилиндровый VOGE R800 выходит на пик мощности при 9 000 об/мин, трёхцилиндровый CFMOTO 675NK — при 11 000 об/мин.",
						"У R800 максимальный крутящий момент на 11 Н·м больше и достигается на 1 750 об/мин раньше. Чтобы сравнить тягу на низких оборотах, нужны графики момента обоих двигателей.",
					],
				},
				{
					title: "Посадка и габариты",
					paragraphs: [
						"Высота седла одинаковая — 810 мм. В снаряжённом состоянии R800 весит 188 кг, а 675NK — 189 кг.",
						"Если в гараже мало места, сравните габариты. CFMOTO короче на 90 мм, а VOGE у́же на 69 мм. Дорожный просвет у 675NK на 5 мм больше — 145 мм против 140 мм.",
					],
				},
				{
					title: "Бак и оснащение",
					paragraphs: [
						"В бак VOGE входит 16,5 л, в бак CFMOTO — 15 л. Чтобы узнать, какой мотоцикл проедет дальше на одной заправке, нужно также сравнить расход топлива в одинаковых условиях.",
						"У R800 экран диагональю 7 дюймов, у 675NK — 5 дюймов. Для обеих моделей заявлены ABS, контроль тяги и рулевой демпфер.",
					],
				},
			],
		},
		...added.flatMap(({ bike, against }) =>
			against.map((id) => ({ ids: [id, bike.id] as [string, string] })),
		),
	],
);

function listing(bikes: Bike[]) {
	const { staticFrames } = geometry(bikes);
	return bikes.map((bike, index) => {
		const {
			id,
			name,
			accent,
			gallery: { width, height },
		} = bike;
		return {
			id,
			name,
			accent,
			width,
			height,
			summary: highlights(bike),
			frame: at(staticFrames, index),
			photo: `/${at(bike.photos, 0)}`,
		};
	});
}
export type Listing = { path: string; models: ReturnType<typeof listing> };
export const comparisons: Listing[] = catalog.comparisons.map((pair) => ({
	path: pair.path,
	models: listing(pair.bikes),
}));
export const models: Listing[] = catalog.models.map((bike) => ({
	path: bike.path,
	models: listing([bike]),
}));
