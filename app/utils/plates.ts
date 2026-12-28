import { at } from "../../shared/at";
import type { Pair } from "../../shared/site";
export function renderCovers(bikes: Pair) {
	const gradients = new Map<string, string>();
	const symbols = bikes.flatMap(({ gallery: { covers = [], panels } }, b) =>
		covers.map((areas, a) => {
			const paths = areas
				.map(([d, start, end, paint]) => {
					// Match the unfiltered yellow panel at equal luminance so the
					// whole tank goes through the same light-grey paint curve once.
					const shade = (n: number) =>
						paint === "tank"
							? `rgb(${n + 24},${n + 8},${n - 150})`
							: paint === "silver"
								? `rgb(${n - 5},${n},${n + 13})`
								: `rgb(${n},${n},${n})`;
					let fill = shade(start);
					if (end !== undefined) {
						const key = `tone-${paint ?? "neutral"}-${start}-${end}`;
						gradients.set(
							key,
							`<linearGradient id="${key}" x1="25%" x2="46%" y1="0%" y2="100%"><stop stop-color="${shade(start)}"/><stop offset="1" stop-color="${shade(end)}"/></linearGradient>`,
						);
						fill = `url(#${key})`;
					}
					const edge = paint === "silver" ? ' filter="url(#soft-edge)"' : "";
					return `<path fill="${fill}" d="${d}"${edge}/>`;
				})
				.join("");
			const panel = panels
				? `<path fill="${a === 7 ? "#fff6df" : a === 5 ? "#fff9ef" : "#fffbf6"}" opacity="${at(panels, a)[0]}" d="${at(panels, a)[1]}"/>`
				: "";
			return `<g id="cover-${b}-${a}">${paths}${panel}</g>`;
		}),
	);
	const trimPaths = bikes.flatMap(({ gallery: { trim = [] } }, b) =>
		trim.map((d, a) => `<path id="trim-${b}-${a}" fill="#888" d="${d}"/>`),
	);
	return [...gradients.values(), ...symbols, ...trimPaths].join("\n");
}
