export function tyre(width: number, aspect: number, rim: number) {
	return {
		label: `${width}/${aspect} ZR${rim}`,
		diameter: rim * 25.4 + (2 * width * aspect) / 100,
	};
}

export const fields = [
	["displacement", "Рабочий объём", [0, 1]],
	["power", "Мощность", [0, 1]],
	["peakPower", "Пик мощности", [0, 1]],
	["torque", "Крутящий момент", [0, 1]],
	["peakTorque", "Пик момента", [1]],
	["cylinders", "Цилиндры", [0, 1]],
	["cooling", "Охлаждение", [1]],
	["injection", "Впрыск топлива", [1]],
	["compression", "Степень сжатия", [1]],
	["gearbox", "Коробка передач", [1]],
	["speed", "Максимальная скорость", [1]],
	["seat", "Высота седла", [0, 2]],
	["tank", "Топливный бак", [0, 2]],
	["weight", "Снаряжённая масса", [0, 2]],
	["length", "Длина", [2]],
	["width", "Ширина", [2]],
	["height", "Высота", [2]],
	["wheelbase", "Колёсная база", [2, 3]],
	["clearance", "Дорожный просвет", [0, 2, 3]],
	["front", "Передняя шина", [3]],
	["rear", "Задняя шина", [3]],
	["fork", "Передняя вилка", [3]],
	["damper", "Рулевой демпфер", [3, 4]],
	["display", "Диагональ дисплея", [4]],
	["abs", "ABS", [3, 4]],
	["traction", "Контроль тяги", [4]],
	["modes", "Режимы езды", [4]],
	["quickshifter", "Квикшифтер", [4]],
	["navigation", "Навигация на экране", [4]],
	["cruise", "Круиз-контроль", [4]],
	["heatedSeat", "Подогрев сиденья", [4]],
	["heatedGrips", "Подогрев ручек", [4]],
] as const;
export type Field = (typeof fields)[number][0];
export type Dimensions = {
	length: number;
	width: number;
	height: number;
	wheelbase: number;
	front: ReturnType<typeof tyre>;
	rear: ReturnType<typeof tyre>;
};
export type Specs = Record<
	Exclude<Field, keyof Dimensions>,
	string | [string, string]
>;
export function readings(dimensions: Dimensions, specs: Specs) {
	const size = (n: number) =>
		String(n).replace(/(\d)(\d{3})$/, "$1 $2") + " мм";
	return {
		...specs,
		length: size(dimensions.length),
		width: size(dimensions.width),
		height: size(dimensions.height),
		wheelbase: size(dimensions.wheelbase),
		front: dimensions.front.label,
		rear: dimensions.rear.label,
	};
}
