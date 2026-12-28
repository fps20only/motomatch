import { defineBike } from "../site.ts";
import { tyre } from "../specs.ts";
import * as masks from "./cfmoto-675nk-masks.ts";
export default defineBike({
	id: "cfmoto-675nk",
	brand: "CFMOTO",
	model: "675NK",
	accent: "#00acd9",
	format: "jpg",
	thumbWidth: 162,

	market: "Россия",
	url: "https://cfmoto-moto.ru/product/cfmoto-675nk-abs/",
	notes: [
		{
			before: "Фотографии 675NK в цвете Tundra Grey взяты из ",
			label: "каталога CFMOTO Italia",
			url: "https://cfmotoitaly.it/675nk/",
			after: ".",
		},
		{
			before: "Снаряжённая масса CFMOTO составляет 189 кг по ",
			label: "руководству владельца, с. 11",
			url: "https://cfmoto-moto.ru/wp-content/uploads/2025/02/cf675nk_2025_na-sajt.pdf#page=11",
			after: ". В карточке 675NK указана сухая масса 173 кг.",
		},
	],
	dimensions: {
		length: 2020,
		width: 849,
		height: 1155,
		wheelbase: 1400,
		front: tyre(120, 70, 17),
		rear: tyre(180, 55, 17),
	},
	specs: {
		displacement: "674 см³",
		power: ["70 кВт", "95 л. с."],
		peakPower: "11 000 об/мин",
		torque: ["70 Н·м", "при 8 250 об/мин"],
		peakTorque: "8 250 об/мин",
		cylinders: "3 в ряд",
		cooling: "Жидкостное",
		injection: "Электронный (EFI)",
		compression: "11,5 : 1",
		gearbox: "6 ступеней",
		speed: "200 км/ч",
		seat: "810 мм",
		tank: "15 л",
		weight: "189 кг",

		clearance: "145 мм",

		fork: "KYB",
		damper: "Есть",
		display: "5″ TFT",
		abs: "Есть",
		traction: "Есть",
		modes: "Не указано",
		quickshifter: "Не уточняется",
		navigation: "Не указано",
		cruise: "Не указано",
		heatedSeat: "Не указано",
		heatedGrips: "Аксессуар",
	},
	gallery: {
		width: 2560,
		height: 1707,
		filter: "graphite",
		viewBox: "0 0 1024 682.8",
		...masks,

		shots: [
			[499.5, 530.5, 137, 191, 809, 430],
			[278.52, 545.5, 121, 278, 722, 200],
			[497.5, 552, 115, 351, 649],
			[734.77, 545, 122, 265, 736, 200],
			[500, 529, 137, 194, 805, 425],
			[284.77, 540.5, 126, 284, 716, 205],
			[500, 544, 122.5, 365, 635],
			[731.25, 539.5, 127, 268, 732, 205],
		],
	},
});
