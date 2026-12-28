import type { Bike } from "../../shared/site";
import { type Field, fields } from "../../shared/specs.ts";

const criteria = new Map<Field, { unit: string; lower?: boolean }>([
	["torque", { unit: " Н·м" }],
	["tank", { unit: " л" }],
	["weight", { unit: " кг", lower: true }],
	["clearance", { unit: " мм" }],
	["display", { unit: "″" }],
]);
const numbers = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

function comparison(key: Field, cells: { value: string }[]) {
	if (cells.length !== 2) return;
	const [a, b] = cells.map(({ value }) => {
		const match = value.match(/^([\d\s]+(?:[,.]\d+)?)(.*)$/);
		if (!match || /[/:]/.test(value.replace("об/мин", ""))) return undefined;
		const amount = Number(match[1]?.replaceAll(/\s/g, "").replace(",", "."));
		const unit = match[2]?.trim();
		return {
			amount,
			unit: key === "display" && unit?.startsWith("″") ? "″" : unit,
		};
	});
	if (!a || !b || a.unit !== b.unit) return;
	const max = Math.max(a.amount, b.amount);
	if (!Number.isFinite(max) || max <= 0) return;
	const widths = [a.amount, b.amount].map((n) => `${(100 * n) / max}%`);
	const rule = criteria.get(key);
	if (!rule || rule.unit.trim() !== a.unit || a.amount === b.amount)
		return { widths };
	const winner = a.amount > b.amount !== Boolean(rule.lower) ? 0 : 1;
	const gap = numbers.format(Math.abs(a.amount - b.amount));
	const detail = rule.lower
		? `Легче на ${gap}${rule.unit}`
		: `+${gap}${rule.unit}`;
	return { widths, winner, detail };
}
export function buildTable(bikes: readonly Bike[]) {
	return fields.map(([key, label, groups]) => {
		const readings = bikes.map((bike) => {
			const reading = bike.specs[key];
			const [value, note] = Array.isArray(reading) ? reading : [reading];
			return { bike, value, note };
		});
		const result = comparison(key, readings);
		return {
			label,
			groups: [...groups] as number[],
			cells: readings.map((cell, index) => ({
				...cell,
				badge: result?.winner === index ? result.detail : undefined,
				width: result?.widths[index],
			})),
		};
	});
}
