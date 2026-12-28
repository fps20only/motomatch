import { at } from "./at.ts";
import type { Bike, Shot } from "./site.ts";
export function geometry(bikes: Bike[]) {
	const layout = bikes.map((bike) => bike.gallery.shots);
	// Centre the combined silhouettes about a shared tyre edge. Express the
	// offset in metres so both photos move by the same screen distance.
	const offsets = at(layout, 0).map((_, a) => {
		if (a % 2 === 0) return 0;
		const shots = layout.map((views) => at(views, a));
		const left = Math.min(...shots.map(([x, , , l, , ref]) => (l - x) / ref));
		const right = Math.max(...shots.map(([x, , , , r, ref]) => (r - x) / ref));
		return (left + right) / 2;
	});
	function centre(shot: Shot, a: number) {
		const [x, , , , , ref] = shot;
		return x + at(offsets, a) * ref;
	}
	// Fit both photographs together, even when only one selector is moving.
	function sharedScale(a: number, w: number, h: number, thumb: boolean) {
		const maxHeight = h * (thumb ? 0.83 : a % 4 === 0 ? 0.905 : 0.88);
		const halfWidth = w * (thumb ? 0.46 : 0.45);
		return Math.min(
			...layout.map((views) => {
				const shot = at(views, a);
				const [, ground, top, left, right, reference] = shot;
				const mid = centre(shot, a);
				return (
					reference *
					Math.min(
						halfWidth / Math.max(mid - left, right - mid),
						maxHeight / (ground - top),
					)
				);
			}),
		);
	}
	// Use the same geometry for the prerendered profile as for interactive frames.
	const staticFrames = layout.map((row, index) => {
		const [x, ground, , , , reference] = at(row, 0);
		const scale = (w: number, h: number) =>
			(sharedScale(0, w, h, false) * 1000) / reference;
		const bikeHeight =
			(at(bikes, index).gallery.height * 1000) / at(bikes, index).gallery.width;
		return {
			"--photo-width": `min(${scale(100, Infinity)}cqw, ${scale(Infinity, 100)}cqh)`,
			"--photo-anchor": `translate(-${x / 10}%, -${(ground * 100) / bikeHeight}%)`,
		};
	});

	return { layout, centre, sharedScale, staticFrames };
}
