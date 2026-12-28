function tyre(width: number, aspect: number, rim: number) {
	return {
		label: `${width}/${aspect} ZR${rim}`,
		diameter: rim * 25.4 + (2 * width * aspect) / 100,
	};
}

// Catalogue sizes in mm. Keep the table, photo calibration and captions together.
export const dimensions = [
	{
		length: 2110,
		width: 780,
		height: 1160,
		wheelbase: 1405,
		front: tyre(120, 70, 17),
		rear: tyre(180, 55, 17),
	},
	{
		length: 2020,
		width: 849,
		height: 1155,
		wheelbase: 1400,
		front: tyre(120, 70, 17),
		rear: tyre(180, 55, 17),
	},
] as const;

export function sizes(
	key: keyof (typeof dimensions)[number],
): [string, string] {
	const format = (value: number | ReturnType<typeof tyre>) =>
		typeof value === "number"
			? `${String(value).replace(/(\d)(\d{3})$/, "$1 $2")} мм`
			: value.label;
	return [format(dimensions[0][key]), format(dimensions[1][key])];
}
