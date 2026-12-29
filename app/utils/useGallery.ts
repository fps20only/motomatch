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
import { at } from "../../shared/at";
import { geometry } from "../../shared/geometry";
import { photoSources } from "../../shared/responsive";
import { type GalleryImages, type Pair, views } from "../../shared/site";

import { useUrlState } from "./useUrlState";

function percentage(value: string | null) {
	return value && /^\d{1,3}$/.test(value) && Number(value) <= 100
		? Number(value)
		: 50;
}

function offset(value: string | null) {
	return value && /^-?\d{1,3}(\.\d)?$/.test(value) ? Number(value) / 100 : 0;
}

export function useGallery(bikes: Pair, images: GalleryImages) {
	const $ = <T extends HTMLElement = HTMLElement>(s: string) => {
		const node = document.querySelector<T>(s);
		if (!node) throw new Error(s);
		return node;
	};
	const all = <T extends HTMLElement = HTMLElement>(s: string) =>
		Array.from(document.querySelectorAll<T>(s));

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
	const { layout, centre, sharedScale, staticFrames } = geometry(bikes);
	type Mode = "pair" | "wipe" | "blend";
	type Config = {
		mode: Mode;
		angle: number;
		cut: number;
		fade: number;
	};
	const defaults = (): Config => ({
		mode: "pair",
		angle: 0,
		cut: 50,
		fade: 50,
	});

	const state = reactive(defaults());
	const mono = ref(false);
	const mounted = ref(false);
	const magnification = ref(1);
	const zoomed = computed(() => magnification.value > 1);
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
	function position(
		img: HTMLImageElement,
		b: number,
		a: number,
		w: number,
		h: number,
		scale: number,
	) {
		const gallery = at(bikes, b).gallery;
		const shot = at(at(layout, b), a);
		const [, ground, , left, right, reference] = shot;
		const mid = centre(shot, a);
		const unit = scale / reference;
		const baseline = h * 0.934;
		Object.assign(img.style, {
			width: `${1000 * unit}px`,
			height: `${((gallery.height * 1000) / gallery.width) * unit}px`,
			left: `${w * 0.5 - mid * unit}px`,
			top: `${baseline - ground * unit}px`,
		});
		if (gallery.shadow) {
			const { tilts, contact, span } = gallery.shadow;
			const shadow = $(`.cell[data-id="${b}"] .shade`);
			shadow.className = `shade${a % 4 === 2 ? " front" : a % 2 ? " angle" : ""}`;
			const nearLeft = a % 4 === 1;
			shadow.style.setProperty("--tilt", `${at(tilts, a)}deg`);

			const anchor = nearLeft ? 0.175 : 0.825;
			shadow.style.setProperty("--origin", `${100 * anchor}%`);
			// The two shadow lobes are 65% of the shade width apart.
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
		const height = at(cells, 0).clientHeight;
		const metre = sharedScale(state.angle, width, height);
		photos.forEach((img, b) => {
			position(img, b, state.angle, width, height, metre);
		});
	}
	function choose(angle: number) {
		state.angle = ((angle % views.length) + views.length) % views.length;
	}

	function pan(x = 0, y = 0) {
		const stage = stageRef.value;
		if (!stage) return;
		const limit = (magnification.value - 1) / 2;
		positionOffset.x = Math.max(-limit, Math.min(limit, x));
		positionOffset.y = Math.max(-limit, Math.min(limit, y));
		stage.style.setProperty("--magnification", String(magnification.value));
		stage.style.setProperty("--dx", `${positionOffset.x * 100}%`);
		stage.style.setProperty("--dy", `${positionOffset.y * 100}%`);
	}

	function setZoom(next: boolean) {
		cancelInteraction();
		magnification.value = next ? 1.75 : 1;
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
	useUrlState(
		(params) => {
			cancelInteraction();
			const mode = params.get("mode");
			state.mode = mode === "wipe" || mode === "blend" ? mode : "pair";
			state.angle = Math.max(0, views.indexOf(params.get("view") ?? ""));
			state.cut = percentage(params.get("cut"));
			state.fade = percentage(params.get("fade"));
			mono.value = params.get("mono") === "1";
			const zoom = Number(params.get("zoom"));
			// Old shared links use 1 for the original magnifier button.
			magnification.value =
				zoom === 1 ? 1.75 : zoom > 1 && zoom <= 3 ? zoom : 1;
			if (zoomed.value) pan(offset(params.get("x")), offset(params.get("y")));
			else pan();
			if (wide.value !== (params.get("full") === "1")) focusView();
		},
		() => {
			// Commit one URL per completed drag, never transient hold previews.
			if (!mounted.value || dragging.value) return null;
			return {
				mode: state.mode === "pair" ? undefined : state.mode,
				view: state.angle ? views[state.angle] : undefined,
				// Drop the retired second angle from old comparison links.
				view2: undefined,
				cut: state.cut === 50 ? undefined : state.cut,
				fade: state.fade === 50 ? undefined : state.fade,
				mono: mono.value ? 1 : undefined,
				zoom: zoomed.value
					? magnification.value === 1.75
						? 1
						: magnification.value
					: undefined,
				x: Math.round(positionOffset.x * 1000) / 10 || undefined,
				y: Math.round(positionOffset.y * 1000) / 10 || undefined,
				full: wide.value ? 1 : undefined,
			};
		},
	);
	const photos = computed(() =>
		mono.value ? images.monoPhotos : images.photos,
	);
	const photoSizes = computed(() => {
		if (zoomed.value) return "2560px";
		if (state.mode !== "pair") return "(max-width: 1000px) 100vw, 2560px";
		if (wide.value)
			return "(max-width: 680px) and (orientation: portrait) 100vw, (max-width: 1000px) 59vw, 2560px";
		return "(max-width: 1000px) 59vw, 2560px";
	});
	const warmed = new Set<string>();
	watch(
		[mounted, () => state.angle, photos, photoSizes],
		async ([ready, angle, activePhotos, sizes], _, onCleanup) => {
			if (!ready || zoomed.value) return;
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
			activePhotos.forEach((shots, bike) => {
				if (at(frames, bike).naturalWidth) warmed.add(sizes + at(shots, angle));
				for (const step of [-1, 1]) {
					const src = at(shots, (angle + step + shots.length) % shots.length);
					const key = sizes + src;
					if (warmed.has(key)) continue;
					warmed.add(key);
					const image = new Image();
					image.fetchPriority = "low";
					image.decoding = "async";
					const candidates = photoSources(src, at(bikes, bike).gallery.width);
					if (candidates) {
						image.sizes = sizes;
						image.srcset = candidates;
					}
					image.src = src;
					image.decode().catch(() => warmed.delete(key));
				}
			});
		},
		{ flush: "post" },
	);
	watch(() => [state.angle, state.mode], resize, { flush: "post" });
	type Point = { x: number; y: number };
	let lastTap: (Point & { time: number; cut: number }) | null = null;
	let pinch: {
		first: Point;
		second: Point;
		secondId: number;
		distance: number;
		startZoom: number;
		frame: DOMRect;
		anchor: Point;
	} | null = null;
	function cellAt(x: number, y: number) {
		const [first, second] = all(".cell").map((el) =>
			el.getBoundingClientRect(),
		);
		if (!first || !second) throw Error("Missing comparison frame");
		return x >= second.left && y >= second.top ? second : first;
	}
	function relative(frame: DOMRect, x: number, y: number) {
		return {
			x: (x - frame.left) / frame.width - 0.5,
			y: (y - frame.top) / frame.height - 0.5,
		};
	}
	let gesture: {
		pointer: number;
		touch: boolean;
		startTime: number;
		current: Point;
		cut: number;
		moved: boolean;
		x: number;
		y: number;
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
		if (e.target instanceof Element && e.target.closest("button"))
			lastTap = null;
		clickedButton =
			e.target instanceof Element ? e.target.closest("button") : null;
	}
	function pointerDown(e: PointerEvent) {
		const stage = stageRef.value;
		if (!stage) return;
		if (e.button !== 0) return;
		const touch = e.pointerType === "touch";
		if (touch && gesture?.touch && !pinch && gesture.pointer !== e.pointerId) {
			const first = gesture.current;
			const second = { x: e.clientX, y: e.clientY };
			const frame = cellAt(first.x, first.y);
			const mid = relative(
				frame,
				(first.x + second.x) / 2,
				(first.y + second.y) / 2,
			);
			window.clearTimeout(gesture.holdTimer);
			heldBy.value = null;
			lastTap = null;
			state.cut = gesture.cut;
			const z = magnification.value;
			pinch = {
				first,
				second,
				secondId: e.pointerId,
				frame,
				startZoom: z,
				distance: Math.max(
					1,
					Math.hypot(first.x - second.x, first.y - second.y),
				),
				anchor: {
					x: (mid.x - positionOffset.x) / z,
					y: (mid.y - positionOffset.y) / z,
				},
			};
			stage.setPointerCapture(e.pointerId);
			return;
		}
		if (gesture || heldBy.value || !e.isPrimary) return;
		const bounds = stage.getBoundingClientRect();
		const x = e.clientX - bounds.left;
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
			touch,
			startTime: e.timeStamp,
			current: { x: e.clientX, y: e.clientY },
			cut: state.cut,
			moved: false,
			x: e.clientX,
			y: e.clientY,
			angle: state.angle,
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
		if (!gesture) return;
		if (pinch) {
			if (e.pointerId !== gesture.pointer && e.pointerId !== pinch.secondId)
				return;
			const { first, second, frame, anchor, distance, startZoom } = pinch;
			const point = e.pointerId === gesture.pointer ? first : second;
			point.x = e.clientX;
			point.y = e.clientY;
			// Keep the same detail under the midpoint of the two fingers.
			const mid = relative(
				frame,
				(first.x + second.x) / 2,
				(first.y + second.y) / 2,
			);
			const ratio =
				Math.hypot(first.x - second.x, first.y - second.y) / distance;
			const z = Math.max(
				1,
				Math.min(3, Math.round(startZoom * ratio * 100) / 100),
			);
			magnification.value = z;
			pan(mid.x - anchor.x * z, mid.y - anchor.y * z);
			return;
		}
		if (gesture.pointer !== e.pointerId) return;
		const g = gesture;
		g.current = { x: e.clientX, y: e.clientY };
		const bounds = stage.getBoundingClientRect();
		const x = e.clientX - g.x;
		const y = e.clientY - g.y;
		if (Math.hypot(x, y) > 8) g.moved = true;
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
			pan(
				g.sx + x / $(".cell").clientWidth,
				g.sy + y / $(".cell").clientHeight,
			);
		else {
			const step = Math.round(
				-x / Math.max(58, Math.min(120, $(".cell").clientWidth * 0.19)),
			);
			choose(g.angle + step);
		}
	}
	function stopDrag(e?: PointerEvent) {
		if (
			!gesture ||
			(e && gesture.pointer !== e.pointerId && pinch?.secondId !== e.pointerId)
		)
			return;
		const tap =
			!pinch &&
			gesture.touch &&
			!gesture.moved &&
			e?.type === "pointerup" &&
			!heldBy.value &&
			e.timeStamp - gesture.startTime < 250;
		if (tap && e) {
			if (
				lastTap &&
				e.timeStamp - lastTap.time < 320 &&
				Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24
			) {
				state.cut = lastTap.cut;
				const { x, y } = relative(
					cellAt(e.clientX, e.clientY),
					e.clientX,
					e.clientY,
				);
				magnification.value = zoomed.value ? 1 : 2;
				pan(-x, -y);
				lastTap = null;
			} else
				lastTap = {
					x: e.clientX,
					y: e.clientY,
					time: e.timeStamp,
					cut: gesture.cut,
				};
		} else lastTap = null;
		pinch = null;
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
		lastTap = null;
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
			!(e.target instanceof HTMLInputElement) &&
			!e.altKey &&
			!e.ctrlKey &&
			!e.metaKey &&
			["ArrowRight", "ArrowLeft"].includes(e.key)
		) {
			choose(state.angle + (e.key === "ArrowRight" ? 1 : -1));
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
		observer.observe($(".cell"));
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
	});
	return {
		staticFrames,
		state,
		mono,
		photos,
		photoSizes,
		mounted,
		zoomed,
		wide,
		hint,
		heldBy,
		rememberButton,
		comparisonValue,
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
