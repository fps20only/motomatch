import { defineBike } from "../site.ts";
import { tyre } from "../specs.ts";
import * as masks from "./voge-r800-masks.ts";
export default defineBike({
	id: "voge-r800",
	brand: "VOGE",
	model: "R800",
	accent: "#ffcc00",
	format: "webp",
	thumbWidth: 130,

	market: "Глобальная версия",
	url: "https://www.vogeglobal.com/r800",
	notes: [
		{
			before: "Размер дисплея R800 и данные о вилке приведены по ",
			label: "обзору VOGE",
			url: "https://www.vogeglobal.com/voge-r800-mech-inspired-design",
			after:
				". Для максимальной скорости взято значение из таблицы R800 (200 км/ч). В обзоре VOGE указано 210 км/ч.",
		},
	],
	dimensions: {
		length: 2110,
		width: 780,
		height: 1160,
		wheelbase: 1405,
		front: tyre(120, 70, 17),
		rear: tyre(180, 55, 17),
	},
	specs: {
		displacement: "798 см³",
		power: ["70 кВт", "95,2 л. с."],
		peakPower: "9 000 об/мин",
		torque: ["81 Н·м", "при 6 500 об/мин"],
		peakTorque: "6 500 об/мин",
		cylinders: "2 в ряд",
		cooling: "Жидкостное",
		injection: "Электронный (EFI)",
		compression: "12 : 1",
		gearbox: "6 ступеней",
		speed: "200 км/ч",
		seat: "810 мм",
		tank: "16,5 л",
		weight: "188 кг",

		clearance: "140 мм",

		fork: "KYB",
		damper: "Есть",
		display: "7″ TFT",
		abs: "Есть",
		traction: "Есть",
		modes: "4",
		quickshifter: "Вверх и вниз",
		navigation: "Есть",
		cruise: "Есть",
		heatedSeat: "Есть",
		heatedGrips: "Есть",
	},
	gallery: {
		width: 2560,
		height: 2048,
		filter: "pearl",
		viewBox: "0 0 1000 800",
		...masks,
		shadow: {
			tilts: [0, -9.6, 0, 9, 0, -16, 0, 12],
			contact: [0, 278.5, 0, 721.5, 0, 277.5, 0, 708],
			span: [0, 462, 0, 461, 0, 457, 0, 453],
		},
		shots: [
			[483.5, 635, 123, 90, 918, 552.5],
			[160.55, 718, 71, 160, 875, 310],
			[506, 737.5, 92, 291, 728],
			[840.63, 706, 55, 126, 841, 310],
			[523, 636, 129, 84, 921, 555.5],
			[156.64, 733, 72, 114, 836, 322],
			[505, 743, 71, 296, 705],
			[834.77, 704.5, 76, 160, 873, 319],
		],
	},
});
