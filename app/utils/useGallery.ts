import {
	computed,
	nextTick,
	onMounted,
	onUnmounted,
	reactive,
	ref,
	useTemplateRef,
	watch,
} from "vue";
import { views } from "../../shared/site";
import { at } from "./at";
import { dimensions } from "./dimensions";
import { useUrlState } from "./useUrlState";

function percentage(value: string | null) {
	return value && /^\d{1,3}$/.test(value) && Number(value) <= 100
		? Number(value)
		: 50;
}

function offset(value: string | null) {
	return value && /^-?\d{1,2}(\.\d)?$/.test(value) ? Number(value) / 100 : 0;
}

export function useGallery(images: string[][]) {
	const $ = <T extends HTMLElement = HTMLElement>(s: string) => {
		const node = document.querySelector<T>(s);
		if (!node) throw new Error(s);
		return node;
	};
	const all = <T extends HTMLElement = HTMLElement>(s: string) =>
		Array.from(document.querySelectorAll<T>(s));

	const labels = [
		"Слева",
		"¾ слева",
		"Спереди",
		"¾ справа",
		"Справа",
		"Сзади справа",
		"Сзади",
		"Сзади слева",
	];
	const names = [
		"слева",
		"спереди слева",
		"спереди",
		"спереди справа",
		"справа",
		"сзади справа",
		"сзади",
		"сзади слева",
	];
	// Coordinates in the original photograph scaled to a width of 1000 units.
	// x = midpoint between axles in profile, tread centre head-on, or the
	// outward edge of the near tyre in three-quarter views (excluding the fender).
	// All references are photo units per metre, measured at the near wheel in ¾.
	type Shot = [
		x: number,
		ground: number,
		top: number,
		left: number,
		right: number,
		reference: number,
	];
	const perMetre = (span: number, mm: number) => (span * 1000) / mm;
	// Scale front and rear views from ground contact to the highest mirror.
	function headOn(
		heightMm: number,
		x: number,
		ground: number,
		top: number,
		left: number,
		right: number,
	): Shot {
		return [x, ground, top, left, right, perMetre(ground - top, heightMm)];
	}
	const [voge, cf] = dimensions;
	const layout: Shot[][] = [
		[
			[483.5, 635, 123, 90, 918, perMetre(552.5, voge.wheelbase)],
			[160.55, 718, 71, 160, 875, perMetre(310, voge.front.diameter)],
			headOn(voge.height, 506, 737.5, 92, 291, 728),
			[840.63, 706, 55, 126, 841, perMetre(310, voge.front.diameter)],
			[523, 636, 129, 84, 921, perMetre(555.5, voge.wheelbase)],
			[156.64, 733, 72, 114, 836, perMetre(322, voge.rear.diameter)],
			headOn(voge.height, 505, 743, 71, 296, 705),
			[834.77, 704.5, 76, 160, 873, perMetre(319, voge.rear.diameter)],
		],
		[
			[499.5, 530.5, 137, 191, 809, perMetre(430, cf.wheelbase)],
			[278.52, 545.5, 121, 278, 722, perMetre(200, cf.front.diameter)],
			headOn(cf.height, 497.5, 552, 115, 351, 649),
			[734.77, 545, 122, 265, 736, perMetre(200, cf.front.diameter)],
			[500, 529, 137, 194, 805, perMetre(425, cf.wheelbase)],
			[284.77, 540.5, 126, 284, 716, perMetre(205, cf.rear.diameter)],
			headOn(cf.height, 500, 544, 122.5, 365, 635),
			[731.25, 539.5, 127, 268, 732, perMetre(205, cf.rear.diameter)],
		],
	];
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
	type Mode = "pair" | "wipe" | "blend";
	type Config = {
		mode: Mode;
		angles: [number, number];
		linked: boolean;
		cut: number;
		fade: number;
	};
	const defaults = (): Config => ({
		mode: "pair",
		angles: [0, 0],
		linked: true,
		cut: 50,
		fade: 50,
	});

	const state = reactive(defaults());
	const mono = ref(false);
	const mounted = ref(false);
	const zoomed = ref(false);
	const wide = ref(false);
	const stageRef = useTemplateRef<HTMLElement>("stage");
	const heldBy = ref<"space" | "pointer" | null>(null);
	const hint = computed(() => {
		if (zoomed.value)
			return state.mode === "wipe"
				? "Тяните за линию или за фото"
				: "Перетащите для осмотра";
		if (state.mode === "blend") return "Тяните для смены прозрачности";
		return state.mode === "wipe" ? "Двигайте шторку" : "Потяните для поворота";
	});
	// Native keyboard and screen-reader control for the same gesture area.
	const comparisonValue = computed({
		get: () => {
			if (state.mode !== "blend") return state.cut;
			return heldBy.value ? 0 : state.fade;
		},
		set: (value: number) => {
			if (state.mode === "blend") state.fade = value;
			else state.cut = value;
		},
	});
	const positionOffset = reactive({ x: 0, y: 0 });
	const dragging = ref(false);
	function alignLayer(
		img: HTMLImageElement,
		b: number,
		a: number,
		kind: "cover" | "trim",
	) {
		const ns = "http://www.w3.org/2000/svg";
		let layer = img.parentElement?.querySelector<SVGSVGElement>(`.${kind}`);
		if (!layer) {
			layer = document.createElementNS(ns, "svg");
			layer.setAttribute("class", kind);
			layer.setAttribute("aria-hidden", "true");
			layer.setAttribute(
				"viewBox",
				b === 0 ? "0 0 1000 800" : "0 0 1024 682.8",
			);
			layer.setAttribute("preserveAspectRatio", "none");
			layer.append(document.createElementNS(ns, "use"));
			img.parentElement?.append(layer);
		}
		layer.style.cssText = img.style.cssText;
		layer.firstElementChild?.setAttribute("href", `#${kind}-${b}-${a}`);
	}

	function position(
		img: HTMLImageElement,
		b: number,
		a: number,
		w: number,
		h: number,
		scale?: number,
	) {
		const thumb = scale === undefined;
		const shot = at(at(layout, b), a);
		const [, ground, , left, right, reference] = shot;
		const mid = centre(shot, a);
		const unit = (scale ?? sharedScale(a, w, h, true)) / reference;
		const baseline = h * (thumb ? 0.92 : 0.934);
		Object.assign(img.style, {
			width: `${1000 * unit}px`,
			height: `${(b === 0 ? 800 : 1707 / 2.56) * unit}px`,
			left: `${w * 0.5 - mid * unit}px`,
			top: `${baseline - ground * unit}px`,
		});
		alignLayer(img, b, a, "cover");
		if (b === 1) alignLayer(img, b, a, "trim");
		// The upright 675NK series already includes a studio shadow.
		if (!thumb && b === 0) {
			const shadow = $(".shade");
			shadow.className = `shade${a % 4 === 2 ? " front" : a % 2 ? " angle" : ""}`;
			const nearLeft = a % 4 === 1;
			const tilts = [0, -9.6, 0, 9, 0, -16, 0, 12];
			shadow.style.setProperty("--tilt", `${at(tilts, a)}deg`);

			const anchor = nearLeft ? 0.175 : 0.825;
			shadow.style.setProperty("--origin", `${100 * anchor}%`);
			// The two shadow lobes are 65% of the shade width apart.
			const contact = [0, 278.5, 0, 721.5, 0, 277.5, 0, 708];
			const span = [0, 462, 0, 461, 0, 457, 0, 453];
			const size =
				a % 2
					? (at(span, a) * unit) / 0.65
					: (right - left) * unit * (a % 4 === 2 ? 0.8 : 0.98);
			const offset =
				a % 2 ? (at(contact, a) - mid) * unit - size * anchor : -size / 2;
			shadow.style.width = `${size}px`;
			shadow.style.left = `${w / 2 + offset}px`;
		}
	}

	function resize() {
		const stage = stageRef.value;
		if (!stage) return;
		const cells = all(".cell");
		const photos = all<HTMLImageElement>(".frame img");
		const width = at(cells, 0).clientWidth;
		const height = stage.clientHeight;
		// One physical scale, including independently selected angles.
		const metre = Math.min(
			...state.angles.map((a) => sharedScale(a, width, height, false)),
		);
		photos.forEach((img, b) => {
			position(img, b, at(state.angles, b), width, height, metre);
		});
		for (const thumb of all<HTMLImageElement>(".thumb img")) {
			const box = thumb.parentElement;
			if (box)
				position(
					thumb,
					Number(thumb.dataset.b),
					Number(thumb.dataset.a),
					box.clientWidth,
					box.clientHeight,
				);
		}
	}
	function choose(b: number, a: number) {
		const i = (a + 8) % 8;
		if (state.linked) state.angles = [i, i];
		else state.angles[b] = i;
	}

	function scrollSelected() {
		for (const el of all(".strip .shot[aria-pressed=true]")) {
			const strip = el.parentElement;
			if (!strip || strip.scrollWidth <= strip.clientWidth) continue;
			const rect = el.getBoundingClientRect(),
				outer = strip.getBoundingClientRect();
			if (rect.right > outer.right - 5 || rect.left < outer.left + 5)
				strip.scrollLeft +=
					rect.left - outer.left - strip.clientWidth / 2 + rect.width / 2;
		}
	}
	function pan(x = 0, y = 0) {
		const stage = stageRef.value;
		if (!stage) return;
		positionOffset.x = Math.max(-0.365, Math.min(0.365, x));
		positionOffset.y = Math.max(-0.365, Math.min(0.365, y));
		stage.style.setProperty("--dx", `${positionOffset.x * 100}%`);
		stage.style.setProperty("--dy", `${positionOffset.y * 100}%`);
	}

	function setZoom(next: boolean) {
		cancelInteraction();
		zoomed.value = next;
		pan();
	}
	function reset() {
		Object.assign(state, defaults());
		setZoom(false);
	}
	function focusView() {
		cancelInteraction();
		wide.value = !wide.value;
		document.body.classList.toggle("focus", wide.value);
		$("header").inert = $("#specs").inert = $("#sources").inert = wide.value;
		$("#compare").scrollTop = 0;
		resize();
	}
	watch(
		() => state.linked,
		(linked) => {
			if (linked) state.angles[1] = state.angles[0];
		},
	);
	useUrlState(
		(params) => {
			cancelInteraction();
			const mode = params.get("mode");
			const first = Math.max(0, views.indexOf(params.get("view") ?? ""));
			const second = views.indexOf(params.get("view2") ?? "");
			state.mode = mode === "wipe" || mode === "blend" ? mode : "pair";
			state.linked = second < 0;
			state.angles = [first, state.linked ? first : second];
			state.cut = percentage(params.get("cut"));
			state.fade = percentage(params.get("fade"));
			mono.value = params.get("mono") === "1";
			zoomed.value = params.get("zoom") === "1";
			if (zoomed.value) pan(offset(params.get("x")), offset(params.get("y")));
			else pan();
			if (wide.value !== (params.get("full") === "1")) focusView();
		},
		() => {
			// Commit one URL per completed drag, never transient hold previews.
			if (dragging.value) return null;
			return {
				mode: state.mode === "pair" ? undefined : state.mode,
				view: state.angles[0] ? views[state.angles[0]] : undefined,
				view2: state.linked ? undefined : views[state.angles[1]],
				cut: state.cut === 50 ? undefined : state.cut,
				fade: state.fade === 50 ? undefined : state.fade,
				mono: mono.value ? 1 : undefined,
				zoom: zoomed.value ? 1 : undefined,
				x: Math.round(positionOffset.x * 1000) / 10 || undefined,
				y: Math.round(positionOffset.y * 1000) / 10 || undefined,
				full: wide.value ? 1 : undefined,
			};
		},
	);
	watch(mono, (on) => document.documentElement.classList.toggle("mono", on));
	const warmed = new Set<string>();
	watch(
		[mounted, () => state.angles[0], () => state.angles[1]],
		async ([ready], _, onCleanup) => {
			if (!ready) return;
			const { connection } = navigator as Navigator & {
				connection?: { saveData?: boolean; effectiveType?: string };
			};
			if (connection?.saveData || connection?.effectiveType?.endsWith("2g"))
				return;

			// A fast drag can change the selected pair while it is decoding.
			let stale = false;
			onCleanup(() => {
				stale = true;
			});
			const frames = all<HTMLImageElement>(".frame img");
			await Promise.allSettled(frames.map((img) => img.decode()));
			if (stale) return;
			state.angles.forEach((angle, bike) => {
				const shots = at(images, bike);
				if (at(frames, bike).naturalWidth) warmed.add(at(shots, angle));
				for (const step of [-1, 1]) {
					const src = at(shots, (angle + step + shots.length) % shots.length);
					if (warmed.has(src)) continue;
					warmed.add(src);
					const image = new Image();
					image.fetchPriority = "low";
					image.decoding = "async";
					image.src = src;
					image.decode().catch(() => warmed.delete(src));
				}
			});
		},
		{ flush: "post" },
	);
	watch(
		() => [state.angles[0], state.angles[1], state.linked, state.mode],
		() => {
			resize();
			scrollSelected();
		},
		{ flush: "post" },
	);
	let gesture: {
		pointer: number;
		x: number;
		y: number;
		b: number;
		angle: number;
		sx: number;
		sy: number;
		action: "wipe" | "blend" | "pan" | "rotate";
		fade: number;
		axis?: "x" | "y";
		holdTimer?: number;
	} | null = null;
	// Leave focus on the selected angle for arrow keys. Tab restores native
	// Space activation on buttons reached by keyboard.
	let clickedButton: Element | null = null;
	function rememberButton(e: PointerEvent) {
		clickedButton =
			e.target instanceof Element ? e.target.closest("button") : null;
	}
	function pointerDown(e: PointerEvent) {
		const stage = stageRef.value;
		if (!stage) return;
		if (e.button !== 0 || gesture || heldBy.value) return;
		const bounds = stage.getBoundingClientRect();
		const x = e.clientX - bounds.left;
		const b = Number(x > bounds.width / 2);
		const nearDivider =
			state.mode === "wipe" &&
			Math.abs(x - (bounds.width * state.cut) / 100) < 34;
		const action =
			zoomed.value && !nearDivider
				? "pan"
				: state.mode === "pair"
					? "rotate"
					: state.mode;
		gesture = {
			pointer: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			b,
			angle: at(state.angles, b),
			sx: positionOffset.x,
			sy: positionOffset.y,
			action,
			fade: state.fade,
		};
		stage.setPointerCapture(e.pointerId);
		dragging.value = true;
		stage.classList.add("dragging");
		if (state.mode === "blend") {
			// Give a normal fade or pan time to start without flashing a single bike.
			gesture.holdTimer = window.setTimeout(() => {
				heldBy.value = "pointer";
			}, 160);
		}
		if (action === "wipe" || action === "blend")
			$(".stageRange").focus({ preventScroll: true });
		if (action === "wipe") state.cut = Math.round((x / bounds.width) * 100);
	}
	function pointerMove(e: PointerEvent) {
		const stage = stageRef.value;
		if (!stage) return;
		if (!gesture || gesture.pointer !== e.pointerId) return;
		const g = gesture;
		const bounds = stage.getBoundingClientRect();
		const x = e.clientX - g.x;
		const y = e.clientY - g.y;
		if (g.holdTimer !== undefined) {
			if (Math.max(Math.abs(x), Math.abs(y)) < 6) return;
			window.clearTimeout(g.holdTimer);
			g.holdTimer = undefined;
			heldBy.value = null;
		}
		if (g.action === "blend") {
			// Lock to the first deliberate direction so diagonal drift cannot
			// reverse a fade. Keep the current mix when a new drag starts.
			if (!g.axis) {
				g.axis = Math.abs(x) >= Math.abs(y) ? "x" : "y";
			}
			const delta =
				g.axis === "x"
					? x / Math.min(bounds.width / 2, 440)
					: -y / (bounds.height * 0.75);
			state.fade = Math.max(0, Math.min(100, Math.round(g.fade + delta * 100)));
		} else if (g.action === "wipe") {
			state.cut = Math.max(
				0,
				Math.min(
					100,
					Math.round(((e.clientX - bounds.left) / bounds.width) * 100),
				),
			);
		} else if (g.action === "pan")
			pan(g.sx + x / $(".cell").clientWidth, g.sy + y / bounds.height);
		else {
			const step = Math.round(
				-x / Math.max(58, Math.min(120, $(".cell").clientWidth * 0.19)),
			);
			const next = (g.angle + step + 80) % 8;
			if (next !== state.angles[g.b]) choose(g.b, next);
		}
	}
	function stopDrag(e?: PointerEvent) {
		if (!gesture || (e && gesture.pointer !== e.pointerId)) return;
		window.clearTimeout(gesture.holdTimer);
		if (heldBy.value === "pointer") {
			if (e?.type === "pointerup") state.fade = 100;
			heldBy.value = null;
		}
		gesture = null;
		dragging.value = false;
		stageRef.value?.classList.remove("dragging");
	}
	function cancelInteraction() {
		stopDrag();
		heldBy.value = null;
	}
	function keyup(e: KeyboardEvent) {
		if (e.code === "Space" && heldBy.value === "space") {
			e.preventDefault();
			heldBy.value = null;
			state.fade = 100;
		}
	}
	function keydown(e: KeyboardEvent) {
		if (e.key === "Tab") clickedButton = null;
		if (
			e.code === "Space" &&
			state.mode === "blend" &&
			!e.altKey &&
			!e.ctrlKey &&
			!e.metaKey &&
			!e.shiftKey
		) {
			if (heldBy.value === "space") {
				e.preventDefault();
				return;
			}
			const bounds = stageRef.value?.getBoundingClientRect();
			if (
				!bounds ||
				bounds.bottom <= 0 ||
				bounds.top >= window.innerHeight ||
				!(e.target instanceof Element) ||
				(e.target !== clickedButton &&
					!e.target.matches('body, #stage .stageRange, [data-mode="blend"]'))
			)
				return;
			e.preventDefault();
			if (!gesture && !e.repeat) heldBy.value = "space";
			return;
		}
		if (e.key === "Escape") {
			if (heldBy.value) cancelInteraction();
			else if (zoomed.value) setZoom(false);
			else if (wide.value) focusView();
		}
		if (
			(!(e.target instanceof HTMLInputElement) || e.target.id === "sync") &&
			!e.altKey &&
			!e.ctrlKey &&
			!e.metaKey &&
			["ArrowRight", "ArrowLeft"].includes(e.key)
		) {
			const b =
				e.target instanceof HTMLElement &&
				e.target.closest(".rail") === $("#rails").children[1]
					? 1
					: 0;
			choose(b, at(state.angles, b) + (e.key === "ArrowRight" ? 1 : -1));
			e.preventDefault();
		}
	}
	let observer: ResizeObserver | undefined;
	onMounted(async () => {
		mounted.value = true;
		document.addEventListener("keydown", keydown);
		document.addEventListener("keyup", keyup);
		window.addEventListener("blur", cancelInteraction);
		document.addEventListener("visibilitychange", cancelInteraction);
		window.addEventListener("resize", resize);
		await nextTick();
		if (!stageRef.value) return;
		observer = new ResizeObserver(resize);
		observer.observe(stageRef.value);
		resize();
	});
	onUnmounted(() => {
		cancelInteraction();
		observer?.disconnect();
		document.removeEventListener("keydown", keydown);
		document.removeEventListener("keyup", keyup);
		window.removeEventListener("blur", cancelInteraction);
		document.removeEventListener("visibilitychange", cancelInteraction);
		window.removeEventListener("resize", resize);
		document.body.classList.remove("focus");
		document.documentElement.classList.remove("mono");
	});
	return {
		state,
		mono,
		mounted,
		zoomed,
		wide,
		hint,
		heldBy,
		rememberButton,
		comparisonValue,
		labels,
		names,
		choose,
		setZoom,
		reset,
		focusView,
		pointerDown,
		pointerMove,
		stopDrag,
	};
}
