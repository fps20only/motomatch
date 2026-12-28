type Row = [string, string, string, number[], string?, string?];
const rows: Row[] = [
	["Рабочий объём", "798 см³", "674 см³", [0, 1]],
	["Мощность", "70 кВт", "70 кВт", [0, 1], "95,2 л. с.", "95 л. с."],
	["Пик мощности", "9 000 об/мин", "11 000 об/мин", [0, 1]],
	[
		"Крутящий момент",
		"81 Н·м",
		"70 Н·м",
		[0, 1],
		"при 6 500 об/мин",
		"при 8 250 об/мин",
	],
	["Пик момента", "6 500 об/мин", "8 250 об/мин", [1]],
	["Цилиндры", "2 в ряд", "3 в ряд", [0, 1]],
	["Охлаждение", "Жидкостное", "Жидкостное", [1]],
	["Впрыск топлива", "Электронный (EFI)", "Электронный (EFI)", [1]],
	["Степень сжатия", "12 : 1", "11,5 : 1", [1]],
	["Коробка передач", "6 ступеней", "6 ступеней", [1]],
	["Максимальная скорость", "200 км/ч", "200 км/ч", [1]],
	["Высота седла", "810 мм", "810 мм", [0, 2]],
	["Топливный бак", "16,5 л", "15 л", [0, 2]],
	["Снаряжённая масса", "188 кг", "189 кг", [0, 2]],
	["Длина", "2 110 мм", "2 020 мм", [2]],
	["Ширина", "780 мм", "849 мм", [2]],
	["Высота", "1 160 мм", "1 155 мм", [2]],
	["Колёсная база", "1 405 мм", "1 400 мм", [2, 3]],
	["Дорожный просвет", "140 мм", "145 мм", [0, 2, 3]],
	["Передняя шина", "120/70 ZR17", "120/70 ZR17", [3]],
	["Задняя шина", "180/55 ZR17", "180/55 ZR17", [3]],
	["Передняя вилка", "KYB", "KYB", [3]],
	["Рулевой демпфер", "Есть", "Есть", [3, 4]],
	["Диагональ дисплея", "7″ TFT", "5″ TFT", [4]],
	["ABS", "Есть", "Есть", [3, 4]],
	["Контроль тяги", "Есть", "Есть", [4]],
	["Режимы езды", "4", "Не указано", [4]],
	["Квикшифтер", "Вверх и вниз", "Не уточняется", [4]],
	["Навигация на экране", "Есть", "Не указано", [4]],
	["Круиз-контроль", "Есть", "Не указано", [4]],
	["Подогрев сиденья", "Есть", "Не указано", [4]],
	["Подогрев ручек", "Есть", "Аксессуар", [4]],
];
// Only rank measurements with a clear direction and comparable units.
const criteria = new Map<string, { unit: string; lower?: boolean }>([
	["Крутящий момент", { unit: " Н·м" }],
	["Топливный бак", { unit: " л" }],
	["Снаряжённая масса", { unit: " кг", lower: true }],
	["Дорожный просвет", { unit: " мм" }],
	["Диагональ дисплея", { unit: "″" }],
]);
const numbers = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
function compare(row: Row) {
	const [label, a, b] = row;
	const values = [a, b].map((x) =>
		Number.parseFloat(x.replaceAll(" ", "").replace(",", ".")),
	);
	const meter =
		values.every(Number.isFinite) && !/[/:]/.test(a.replace("об/мин", ""));
	const rule = criteria.get(label);
	if (!meter || !rule || values[0] === values[1]) return { row, values, meter };
	const winner = values[0] > values[1] !== Boolean(rule.lower) ? 0 : 1;
	const gap = numbers.format(Math.abs(values[0] - values[1]));
	const detail = rule.lower
		? `Легче на ${gap}${rule.unit}`
		: `+${gap}${rule.unit}`;
	return { row, values, meter, advantage: { winner, detail } };
}
const comparisons = rows.map(compare);
export function renderRows() {
	return comparisons
		.map(
			({
				row: [label, a, b, groups, noteA, noteB],
				values,
				meter,
				advantage,
			}) => {
				const cells = [a, b]
					.map((x, i) => {
						const extra = i ? noteB : noteA;
						const ratio = (100 * values[i]) / Math.max(...values);
						const badge =
							advantage?.winner === i
								? `<span class="advantage"><svg aria-hidden="true"><use href="#advantage"/></svg><span class="sr">Преимущество </span>${advantage.detail}</span>`
								: "";
						return `<td class="${i ? "c" : "v"}"><div class="reading"><span class="value">${x}</span>${extra ? ` <small>${extra}</small>` : ""}${badge}</div>${meter ? `<span class="bar" aria-hidden="true"><i style="width:${ratio}%"></i></span>` : ""}</td>`;
					})
					.join("");
				return `<tr data-groups="${groups.join(" ")}" data-equal="${a === b}"><th scope="row">${label}</th>${cells}</tr>`;
			},
		)
		.join("\n");
}
