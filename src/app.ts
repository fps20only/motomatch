(() => {
	const $ = <T extends HTMLElement = HTMLElement>(s: string) => {
		const node = document.querySelector<T>(s);
		if (!node) throw new Error(s);
		return node;
	};
	const all = <T extends HTMLElement = HTMLElement>(s: string) =>
		Array.from(document.querySelectorAll<T>(s));
	function setMonochrome(on: boolean) {
		document.documentElement.classList.toggle("mono", on);
		$("#mono").setAttribute("aria-pressed", String(on));
		$("#color").setAttribute("aria-pressed", String(!on));
	}
	$("#mono").onclick = () => setMonochrome(true);
	$("#color").onclick = () => setMonochrome(false);
	const icon = (key: string) =>
		`<svg aria-hidden="true"><use href="#${key}"/></svg>`;
	const images: string[][] = JSON.parse($("#assets").textContent || "[]");
	const models = ["VOGE R800", "CFMOTO 675NK"];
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
	// x = centre between wheels (profile) or centre of the near tyre (other views).
	// Reference lengths are comparable within a view:
	// axle spacing per metre in profile, tyre width head-on, projected near wheel
	// height in three-quarter views. Only uniform scaling and translation are needed.
	type Shot = [
		x: number,
		ground: number,
		top: number,
		left: number,
		right: number,
		reference: number,
	];
	const layout: Shot[][] = [
		[
			[483.5, 635, 123, 90, 918, 552.5 / 1.405],
			[278.5, 718, 71, 160, 875, 310],
			[506, 737.5, 92, 291, 728, 68],
			[721.5, 706, 55, 126, 841, 310],
			[523, 636, 129, 84, 921, 555.5 / 1.405],
			[277.5, 733, 72, 114, 836, 322],
			[505, 743, 71, 296, 705, 106],
			[708, 704.5, 76, 160, 873, 319],
		],
		[
			[499.5, 530.5, 137, 191, 809, 430 / 1.4],
			[343, 545.5, 121, 278, 722, 200],
			[497.5, 552, 115, 351, 649, 42.5],
			[666.5, 545, 122, 265, 736, 200],
			[500, 529, 137, 194, 805, 425 / 1.4],
			[355, 540.5, 126, 284, 716, 205],
			[500, 544, 122.5, 365, 635, 62.5],
			[664.5, 539.5, 127, 268, 732, 205],
		],
	];
	// A nearby tyre can look disproportionately large in a short-lens photo.
	// Match the full silhouette from tyre contact to the highest mirror by default.
	const heightMm = [1160, 1155];
	const axial = (a: number) => a === 2 || a === 6;
	function referenceFor(b: number, a: number) {
		const [, ground, top, , , detail] = layout[b][a];
		return axial(a) && state.scale === "height"
			? ((ground - top) * 1000) / heightMm[b]
			: detail;
	}
	function centre(shot: Shot, a: number) {
		const [x, , , , , ref] = shot;
		if (a % 2 === 0) return x;
		return x + (a % 4 === 1 ? 1 : -1) * 0.72 * ref;
	}
	// Fit both photographs together, even when only one selector is moving.
	function sharedScale(a: number, w: number, h: number, thumb: boolean) {
		const maxHeight = h * (thumb ? 0.83 : a % 4 === 0 ? 0.905 : 0.88);
		const halfWidth = w * (thumb ? 0.46 : 0.45);
		return Math.min(
			...layout.map((views, b) => {
				const shot = views[a];
				const [, ground, top, left, right] = shot;
				const mid = centre(shot, a);
				return (
					referenceFor(b, a) *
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
		scale: "height" | "tyres";
		angles: number[];
		linked: boolean;
		cut: number;
		fade: number;
		category: number;
		differences: boolean;
	};
	const defaults = (): Config => ({
		mode: "pair",
		scale: "height",
		angles: [0, 0],
		linked: true,
		cut: 50,
		fade: 50,
		category: 0,
		differences: false,
	});
	let state = defaults();
	const stage = $("#stage"),
		studio = $(".studio"),
		sync = $<HTMLInputElement>("#sync"),
		diff = $<HTMLInputElement>("#diff");
	const wipe = $<HTMLInputElement>(".wipeRange"),
		fade = $<HTMLInputElement>(".opacity input");
	const railBox = $("#rails");
	const photos = all<HTMLImageElement>(".frame img"),
		cells = all(".cell");
	let zoom = false,
		wide = false,
		dx = 0,
		dy = 0;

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
		thumb = false,
	) {
		const shot = layout[b][a];
		const [, ground, , left, right] = shot;
		const mid = centre(shot, a);
		const unit = sharedScale(a, w, h, thumb) / referenceFor(b, a);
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
			shadow.style.setProperty("--tilt", `${tilts[a]}deg`);

			const anchor = nearLeft ? 0.175 : 0.825;
			shadow.style.setProperty("--origin", `${100 * anchor}%`);
			// The two shadow lobes are 65% of the shade width apart.
			const span = [0, 462, 0, 461, 0, 457, 0, 453];
			const size =
				a % 2
					? (span[a] * unit) / 0.65
					: (right - left) * unit * (a % 4 === 2 ? 0.8 : 0.98);
			const offset = a % 2 ? (shot[0] - mid) * unit - size * anchor : -size / 2;
			shadow.style.width = `${size}px`;
			shadow.style.left = `${w / 2 + offset}px`;
		}
	}
	function resize() {
		photos.forEach((img, b) => {
			position(
				img,
				b,
				state.angles[b],
				cells[b].clientWidth,
				stage.clientHeight,
			);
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
					true,
				);
		}
	}
	function choose(b: number, a: number) {
		const i = (a + 8) % 8;
		if (state.linked) state.angles = [i, i];
		else state.angles[b] = i;
		paint();
	}
	function rail(b: number) {
		const row = document.createElement("div");
		row.className = "rail";
		const button = (name: string, dir: number) => {
			const n = document.createElement("button");
			n.className = "round";
			n.setAttribute(
				"aria-label",
				(dir === 1 ? "Следующий ракурс" : "Предыдущий ракурс") +
					(state.linked ? "" : ` ${models[b]}`),
			);
			n.innerHTML = icon(name);
			n.onclick = () => choose(b, state.angles[b] + dir);
			return n;
		};
		if (!state.linked)
			row.innerHTML = `<strong class="bikeName ${b ? "c" : "v"}">${b ? "675NK" : "R800"}</strong>`;
		row.append(button("prev", -1));
		const strip = document.createElement("div");
		strip.className = "strip";
		strip.setAttribute("role", "group");
		strip.setAttribute("aria-label", state.linked ? "Общий ракурс" : models[b]);
		labels.forEach((label, a) => {
			const shot = document.createElement("button");
			shot.className = "shot";
			shot.title = names[a][0].toUpperCase() + names[a].slice(1);
			shot.setAttribute(
				"aria-label",
				shot.title + (state.linked ? "" : ` ${models[b]}`),
			);
			shot.innerHTML = `<span class="thumb"><img draggable="false" alt="" data-b="${b}" data-a="${a}"></span>${label}`;
			const img = shot.querySelector("img");
			if (img) img.src = b === 0 && images[2] ? images[2][a] : images[b][a];
			shot.onclick = () => choose(b, a);
			strip.append(shot);
		});
		row.append(strip, button("next", 1));
		railBox.append(row);
	}
	function updateSliders() {
		stage.style.setProperty("--cut", `${state.cut}%`);
		const blend = state.mode === "blend";
		cells[0].style.opacity = blend ? String(1 - state.fade / 100) : "1";
		cells[1].style.opacity = blend ? String(state.fade / 100) : "1";

		wipe.setAttribute(
			"aria-valuetext",
			`VOGE ${state.cut}%, CFMOTO ${100 - state.cut}%`,
		);
	}
	const scalePicker = $("#scalePicker");
	const scaleButtons = all<HTMLButtonElement>("#scalePicker button");
	function updateScalePicker() {
		const show = state.angles.some(axial);
		scalePicker.hidden = !show;
		$(".hint").hidden = show || state.mode === "blend";
		for (const btn of scaleButtons)
			btn.setAttribute(
				"aria-pressed",
				String(btn.dataset.scale === state.scale),
			);
	}
	for (const btn of scaleButtons)
		btn.onclick = () => {
			state.scale = btn.dataset.scale === "tyres" ? "tyres" : "height";
			updateScalePicker();
			resize();
		};
	function paint() {
		updateScalePicker();
		photos.forEach((img, b) => {
			const a = state.angles[b];
			if (img.dataset.index !== String(a)) {
				img.src = images[b][a];
				img.dataset.index = String(a);
				img.alt = `${models[b]}, вид ${names[a]}`;
			}
		});
		all(".strip").forEach((strip, b) => {
			Array.from(strip.children).forEach((el, i) => {
				const selected = state.angles[b] === i;
				el.setAttribute("aria-pressed", String(selected));
				if (
					selected &&
					el instanceof HTMLElement &&
					strip.scrollWidth > strip.clientWidth
				) {
					const rect = el.getBoundingClientRect(),
						outer = strip.getBoundingClientRect();
					if (rect.right > outer.right - 5 || rect.left < outer.left + 5)
						strip.scrollLeft +=
							rect.left - outer.left - strip.clientWidth / 2 + rect.width / 2;
				}
			});
		});
		$("#status").textContent = photos.map((img) => img.alt).join(". ");
		resize();
	}
	function pan(x = 0, y = 0) {
		dx = Math.max(-0.365, Math.min(0.365, x));
		dy = Math.max(-0.365, Math.min(0.365, y));
		stage.style.setProperty("--dx", `${dx * 100}%`);
		stage.style.setProperty("--dy", `${dy * 100}%`);
	}
	function action(id: string, label: string, key: string) {
		const btn = $(id);
		btn.title = label;
		btn.setAttribute("aria-label", label);
		btn.innerHTML = icon(key);
	}
	function setZoom(next: boolean) {
		zoom = next;
		pan();
		studio.classList.toggle("zoomed", zoom);
		action(
			"#magnify",
			zoom ? "Отдалить" : "Приблизить",
			zoom ? "minus" : "zoom",
		);
		const hint = $(".hint");
		hint.innerHTML = zoom
			? `${icon("swipe")}Перетащите для осмотра`
			: state.mode === "wipe"
				? `${icon("swipe")}Двигайте шторку`
				: `${icon("turn")}Потяните для поворота`;
		if (zoom && state.mode === "wipe")
			hint.innerHTML = `${icon("swipe")}Тяните за линию или за фото`;
	}
	function render() {
		stage.className = state.mode;
		studio.classList.toggle("merged", state.mode !== "pair");
		sync.checked = state.linked;
		diff.checked = state.differences;
		wipe.hidden = $(".divider").hidden = state.mode !== "wipe";
		fade.value = String(state.fade);
		wipe.value = String(state.cut);
		$(".opacity").hidden = state.mode !== "blend";
		for (const btn of all(".modes button"))
			btn.setAttribute("aria-pressed", String(btn.dataset.mode === state.mode));
		setZoom(false);
		updateSliders();
		railBox.replaceChildren();
		rail(0);
		if (!state.linked) rail(1);
		paint();
	}
	for (const btn of all(".modes button"))
		btn.onclick = () => {
			state.mode = btn.dataset.mode as Mode;
			render();
		};
	sync.onchange = () => {
		state.linked = sync.checked;
		if (state.linked) state.angles[1] = state.angles[0];
		render();
	};
	wipe.oninput = () => {
		state.cut = Number(wipe.value);
		updateSliders();
	};
	fade.oninput = () => {
		state.fade = Number(fade.value);
		updateSliders();
	};
	$("#reset").onclick = () => {
		state = {
			...defaults(),
			category: state.category,
			differences: state.differences,
		};
		render();
	};
	$("#magnify").onclick = () => setZoom(!zoom);
	function focusView() {
		wide = !wide;
		document.body.classList.toggle("focus", wide);
		$("header").inert = $("#specs").inert = $("#sources").inert = wide;
		action(
			"#full",
			wide ? "Выйти из полноэкранного режима" : "На весь экран",
			wide ? "close" : "expand",
		);
		$("#compare").scrollTop = 0;
		resize();
	}
	$("#full").onclick = focusView;
	let gesture: {
		pointer: number;
		x: number;
		y: number;
		b: number;
		angle: number;
		sx: number;
		sy: number;
		slide: boolean;
	} | null = null;
	stage.addEventListener("pointerdown", (e) => {
		if (e.button !== 0 || gesture) return;
		const bounds = stage.getBoundingClientRect();
		const x = e.clientX - bounds.left;
		const b =
			state.mode === "pair"
				? Number(x > bounds.width / 2)
				: Number(x > (bounds.width * state.fade) / 100);
		const slide =
			state.mode === "wipe" &&
			(!zoom || Math.abs(x - (bounds.width * state.cut) / 100) < 34);
		gesture = {
			pointer: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			b,
			angle: state.angles[b],
			sx: dx,
			sy: dy,
			slide,
		};
		stage.setPointerCapture(e.pointerId);
		stage.classList.add("dragging");
		if (slide) {
			wipe.focus({ preventScroll: true });
			state.cut = Math.round((x / bounds.width) * 100);
			wipe.value = String(state.cut);
			updateSliders();
		}
	});
	stage.addEventListener("pointermove", (e) => {
		if (!gesture || gesture.pointer !== e.pointerId) return;
		const g = gesture;
		const bounds = stage.getBoundingClientRect();
		const x = e.clientX - g.x;
		if (g.slide) {
			state.cut = Math.max(
				0,
				Math.min(
					100,
					Math.round(((e.clientX - bounds.left) / bounds.width) * 100),
				),
			);
			wipe.value = String(state.cut);
			updateSliders();
		} else if (zoom)
			pan(
				g.sx + x / cells[0].clientWidth,
				g.sy + (e.clientY - g.y) / bounds.height,
			);
		else {
			const step = Math.round(
				-x / Math.max(58, Math.min(120, cells[0].clientWidth * 0.19)),
			);
			const next = (g.angle + step + 80) % 8;
			if (next !== state.angles[g.b]) choose(g.b, next);
		}
	});
	stage.addEventListener("lostpointercapture", () => {
		gesture = null;
		stage.classList.remove("dragging");
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			if (zoom) setZoom(false);
			else if (wide) focusView();
		}
		if (
			e.target !== wipe &&
			e.target !== fade &&
			e.target !== diff &&
			!e.altKey &&
			!e.ctrlKey &&
			!e.metaKey &&
			["ArrowRight", "ArrowLeft"].includes(e.key)
		) {
			const b =
				e.target instanceof HTMLElement &&
				e.target.closest(".rail") === railBox.children[1]
					? 1
					: 0;
			choose(b, state.angles[b] + (e.key === "ArrowRight" ? 1 : -1));
			e.preventDefault();
		}
	});
	new ResizeObserver(resize).observe(stage);
	window.addEventListener("resize", resize);
	const categories = [
		"Основные",
		"Преимущества",
		"Двигатель",
		"Габариты",
		"Шасси",
		"Оснащение",
		"Все",
	];
	const records = all<HTMLTableRowElement>("tbody tr").map((row) => ({
		row,
		groups: row.dataset.groups?.split(" ").map(Number) ?? [],
		equal: row.dataset.equal === "true",
		advantage: Boolean(row.querySelector(".advantage")),
	}));
	function specs() {
		const highlights = state.category === 1;
		$(".specHead .toggle").hidden = highlights;
		diff.checked = state.differences;
		all(".tabs button").forEach((btn, i) => {
			btn.setAttribute("aria-pressed", String(i === state.category));
		});
		const group = state.category > 1 ? state.category - 1 : state.category;
		const every = state.category === categories.length - 1;
		for (const entry of records) {
			entry.row.hidden = highlights
				? !entry.advantage
				: (!every && !entry.groups.includes(group)) ||
					(state.differences && entry.equal);
		}
	}
	categories.forEach((label, i) => {
		const button = document.createElement("button");
		button.textContent = label;
		if (i === 1) button.insertAdjacentHTML("afterbegin", icon("advantage"));
		button.onclick = () => {
			state.category = i;
			specs();
		};
		$(".tabs").append(button);
	});
	diff.onchange = () => {
		state.differences = diff.checked;
		specs();
	};
	function activeLink() {
		const atEnd =
			window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
		const key =
			atEnd || $("#sources").getBoundingClientRect().top < 140
				? "#sources"
				: $("#specs").getBoundingClientRect().top < 130
					? "#specs"
					: "#compare";
		for (const link of all("nav a"))
			link.classList.toggle("current", link.getAttribute("href") === key);
	}
	window.addEventListener("scroll", activeLink, { passive: true });
	document.body.classList.remove("static");
	render();
	specs();
	activeLink();
})();
