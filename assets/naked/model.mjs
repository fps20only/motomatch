import { readFileSync as loadMap, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const faces = [],
	pts = [];
const add = (a, b) => a.map((v, k) => v + b[k]),
	sub = (a, b) => a.map((v, k) => v - b[k]),
	mul = (a, n) => a.map((v) => v * n),
	dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0),
	cross = ([x, y, z], [i, j, k]) => [
		y * k - z * j,
		z * i - x * k,
		x * j - y * i,
	],
	unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1)),
	lerp = (a, b, u) => add(a, mul(sub(b, a), u));
const both = (fn) => [-1, 1].forEach(fn),
	tau = Math.PI * 2;
const cv = (p) => [p[0] / 1000, (p[1] - 580) / 1000, p[2] / 1000];
function tri3(a, b, c, m, ns) {
	let n = cross(sub(b, a), sub(c, a));
	if (Math.hypot(...n) < 0.001) return;
	n = unit(n);
	const vs = [a, b, c];
	if (ns && dot(n, ns.reduce(add)) < 0) {
		vs.reverse();
		ns.reverse();
	}
	faces.push({
		vs: vs.map((p) => pts.push(cv(p)) - 1),
		m,
		ns: ns || [n, n, n],
	});
}
function quad(a, b, c, d, m, ns) {
	tri3(a, b, c, m, ns && [ns[0], ns[1], ns[2]]);
	tri3(a, c, d, m, ns && [ns[0], ns[2], ns[3]]);
}
// A turned part. Adjacent vertices on a radius share the analytic radial normal.
function revolve(o, axis, profile, steps = 40, soft = false) {
	const v = unit(axis),
		i = unit(cross(v, Math.abs(v[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])),
		j = cross(v, i);
	const ring = Array.from({ length: steps + 1 }, (_, k) =>
		add(
			mul(i, Math.cos((k * tau) / steps)),
			mul(j, Math.sin((k * tau) / steps)),
		),
	);
	const slope = (a, b) => {
		const [r1, x1] = a,
			[r2, x2] = b;
		return unit([x2 - x1, r1 - r2]);
	};
	const point = ([r, x], dir) => add(o, add(mul(dir, r), mul(v, x)));
	const normal = ([r, x], dir) => add(mul(dir, r), mul(v, x));
	const last = profile.length - 1;
	for (let k = 0; k < last; k++) {
		const a = profile[k],
			b = profile[k + 1],
			m = b[2],
			n = slope(a, b);
		const prev = soft ? slope(profile[k === 0 ? last - 1 : k - 1], a) : n;
		const next = soft ? slope(b, profile[k + 1 === last ? 1 : k + 2]) : n;
		const n0 = unit(add(n, prev)),
			n1 = unit(add(n, next));
		for (let l = 0; l < steps; l++) {
			const u = ring[l],
				w = ring[l + 1];
			quad(point(a, u), point(a, w), point(b, w), point(b, u), m, [
				normal(n0, u),
				normal(n0, w),
				normal(n1, w),
				normal(n1, u),
			]);
		}
	}
}
function rod(a, b, r, m, steps = 10, endR = r) {
	const h = Math.hypot(...sub(b, a));
	revolve(
		a,
		sub(b, a),
		[
			[0, 0],
			[r, 0, m],
			[endR, h, m],
			[0, h, m],
		],
		steps,
	);
}
// Both ends are seated in other parts.
function sleeve(a, b, r, m, steps = 8) {
	revolve(
		a,
		sub(b, a),
		[
			[r, 0],
			[r, Math.hypot(...sub(b, a)), m],
		],
		steps,
	);
}
function prism(yz, h, m, x = 0) {
	const cap = yz.map(([y, z]) => [x + h, y, z]),
		back = yz.map(([y, z]) => [x - h, y, z]);
	const sign = cross(sub(cap[1], cap[0]), sub(cap[2], cap[0]))[0];
	if (sign < 0) {
		cap.reverse();
		back.reverse();
	}
	for (let j = 1; j < cap.length - 1; j++) {
		tri3(cap[0], cap[j], cap[j + 1], m);
		tri3(back[0], back[j + 1], back[j], m);
	}
	for (let j = 0; j < cap.length; j++) {
		const k = (j + 1) % cap.length;
		quad(cap[j], back[j], back[k], cap[k], m);
	}
}
// Fairing from longitudinal sections, with one continuous normal across each panel.
function shell(sections, materials, blend = 0.85) {
	const rows = sections.map(([z, b, t, w]) => [
		[0, t, z],
		[w * 0.67, t - (t - b) * 0.048, z],
		[w, t - (t - b) * 0.34, z],
		[w * 0.94, b + (t - b) * 0.22, z],
		[w * 0.63, b, z],
		[0, b, z],
		[-w * 0.63, b, z],
		[-w * 0.94, b + (t - b) * 0.22, z],
		[-w, t - (t - b) * 0.34, z],
		[-w * 0.67, t - (t - b) * 0.048, z],
	]);
	for (let j = 0; j < 10; j++) {
		const k = (j + 1) % 10,
			m = materials[Math.min(j, 9 - j)] ?? materials[0];
		const normals = [];
		for (let i = 1; i < rows.length; i++) {
			const a = rows[i - 1][j],
				b = rows[i - 1][k],
				c = rows[i][k],
				d = rows[i][j];
			normals.push(unit(cross(sub(c, a), sub(b, d))));
		}
		for (let i = 1; i < rows.length; i++) {
			const n = normals[i - 1];
			const n0 = unit(add(n, mul(normals[i - 2] || n, blend)));
			const n1 = unit(add(n, mul(normals[i] || n, blend)));
			quad(rows[i - 1][j], rows[i - 1][k], rows[i][k], rows[i][j], m, [
				n0,
				n0,
				n1,
				n1,
			]);
		}
	}
	for (const i of [0, rows.length - 1]) {
		const r = rows[i];
		for (let j = 1; j < 9; j++) {
			const v = [0, 0, i === 0 ? -1 : 1];
			tri3(r[0], r[j], r[j + 1], materials[2] ?? materials[0], [v, v, v]);
		}
	}
}
// Wheel coordinates are in millimetres. Axles are at z = +/-655.
function wheel(z, w, front) {
	const o = [0, 290, z],
		ax = [1, 0, 0],
		h = front ? 46 : 69;
	// Rounded shoulders, raised rim lip and a shallow barrel.
	revolve(
		o,
		ax,
		[
			[216, -h],
			[238, -w, 13],
			[267, -w * 0.84, 13],
			[284, -w * 0.51, 13],
			[290, 0, 13],
			[284, w * 0.51, 13],
			[267, w * 0.84, 13],
			[238, w, 13],
			[216, h, 13],
		],
		44,
		true,
	);
	revolve(
		o,
		ax,
		[
			[221, -h - 3],
			[214, -h - 3, 3],
			[203, -h + 6, 2],
			[203, h - 6, 2],
			[214, h + 3, 2],
			[221, h + 3, 3],
		],
		36,
	);
	for (let k = 0; k < 5; k++) {
		const angle = (tau * k) / 5 + 0.14;
		const pt = (r, l) => [
			290 + r * Math.cos(angle) - l * Math.sin(angle),
			z + r * Math.sin(angle) + l * Math.cos(angle),
		];
		prism([pt(31, -19), pt(109, -8), pt(107, 16), pt(31, 19)], 18, 2);
		prism([pt(86, -11), pt(202, -44), pt(206, -29), pt(111, 6)], 14, 2);
		prism([pt(104, -5), pt(201, 29), pt(196, 45), pt(83, 17)], 14, 2);
	}
	const extent = front ? 78 : 115;
	revolve(
		o,
		ax,
		[
			[27, -extent],
			[39, -extent + 14, 3],
			[42, 0, 2],
			[39, extent - 14, 2],
			[27, extent, 3],
		],
		12,
	);
	revolve(
		o,
		ax,
		[
			[30, -extent - 3],
			[30, extent + 3, 3],
		],
		10,
	);
	both((s) => {
		const drive = !front && s > 0;
		const x = s * (front ? 69 : 101),
			r = front ? 154 : drive ? 106 : 116,
			mat = drive ? 15 : 14;
		// Axial faces use a cutout map, the braking band has a solid edge.
		const d = drive ? 4 : 2.7;
		revolve(
			[x, 290, z],
			ax,
			[
				[30, -d],
				[r, -d, mat],
				[r, d, drive ? 3 : 4],
				[30, d, mat],
			],
			front ? 36 : 28,
		);
		if (drive) return;
		const face = front
			? [
					[308, 540],
					[320, 492],
					[347, 483],
					[383, 498],
					[396, 522],
					[369, 559],
					[333, 555],
				]
			: [
					[370, -690],
					[405, -689],
					[423, -655],
					[412, -609],
					[380, -594],
					[367, -621],
				];
		const body = front
			? [
					[313, 529],
					[320, 502],
					[355, 495],
					[385, 517],
					[366, 550],
					[336, 545],
				]
			: [
					[376, -674],
					[401, -682],
					[412, -653],
					[401, -617],
					[384, -610],
					[373, -626],
				];
		prism(face, 14, 2, x + s * 18);
		prism(body, 6, 3, x + s * 36);
		prism(
			front
				? [
						[319, 493],
						[333, 478],
						[372, 488],
						[383, 504],
						[352, 506],
					]
				: [
						[405, -676],
						[428, -660],
						[424, -623],
						[408, -622],
					],
			17,
			2,
			x,
		);
		const bolts = front
			? [
					[332, 513],
					[363, 526],
				]
			: [
					[394, -663],
					[390, -632],
				];
		for (const [y, b] of bolts)
			revolve(
				[x + s * 40, y, b],
				[s, 0, 0],
				[
					[8, 0],
					[8, 5, 2],
					[6, 6, 5],
					[0, 6, 4],
				],
				6,
			);
		if (front)
			prism(
				[
					[300, 583],
					[336, 532],
					[367, 547],
					[339, 610],
					[310, 627],
				],
				10,
				2,
				s * 102,
			);
		else
			prism(
				[
					[287, -655],
					[306, -667],
					[391, -659],
					[388, -608],
					[331, -589],
				],
				9,
				2,
				-119,
			);
	});
}
wheel(655, 62, true);
wheel(-655, 91, false);
// Continuous chain path, from the output cover around the driven sprocket.
{
	const lean = Math.atan2(103, 551),
		slope = Math.asin((99 - 40) / Math.hypot(103, 551));
	const start = lean - slope,
		end = lean + slope + Math.PI;
	const link = (a, y, z, r, u) => {
		const make = (x, d) => [
			x,
			y + (r + d) * Math.cos(a),
			z - (r + d) * Math.sin(a),
		];
		return { p: [make(94, 6), make(108, 6), make(108, -6), make(94, -6)], u };
	};
	const path = [link(start, 393, -104, 40, 0)];
	for (let i = 0; i <= 18; i++)
		path.push(
			link(start + ((end - start) * i) / 18, 290, -655, 99, 10 + i / 3),
		);
	path.push(link(end, 393, -104, 40, 26));
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1],
			b = path[i];
		for (let j = 0; j < 4; j++) {
			if (j === 2 && i > 1 && i < path.length - 1) continue;
			const k = (j + 1) % 4;
			quad(a.p[j], a.p[k], b.p[k], b.p[j], 16);
			faces.at(-2).uv = [
				[a.u, 0],
				[a.u, 1],
				[b.u, 1],
			];
			faces.at(-1).uv = [
				[a.u, 0],
				[b.u, 1],
				[b.u, 0],
			];
		}
	}
}

both((s) => {
	// Straight fork legs, polished inner tubes and collars.
	const base = [s * 114, 290, 655],
		tip = [s * 114, 1030, 368];
	// A single stepped tube, ending inside the axle boss and upper yoke.
	const span = Math.hypot(...sub(tip, base));
	revolve(
		base,
		sub(tip, base),
		[
			[32, 0.025],
			[32, 0.115, 0],
			[26, 0.115, 0],
			[26, 0.39, 5],
			[35, 0.39, 0],
			[35, 0.444, 0],
			[31, 0.444, 0],
			[31, 0.75, 3],
			[35, 0.75, 0],
			[35, 0.795, 0],
			[31, 0.795, 0],
			[31, 0.97, 3],
			[35, 0.97, 0],
			[35, 1, 0],
			[27, 1, 0],
		].map(([r, t, m]) => [r, t * span, m]),
		10,
	);
	rod([s * 78, 290, 655], [s * 146, 290, 655], 43, 2);
	prism(
		[
			[590, 566],
			[602, 608],
			[604, 658],
			[550, 596],
			[539, 562],
		],
		8,
		8,
		s * 87,
	);
	revolve(
		[s * 144, 290, 655],
		[s, 0, 0],
		[
			[25, 0],
			[25, 6, 3],
			[16, 8, 4],
			[12, 8, 2],
			[0, 8, 0],
		],
		8,
	);

	// Tapered alloy arm, raised rim and sliding axle block.
	const side = (o, d, r, m, n = 8) =>
		revolve(
			[s * o[0], o[1], o[2]],
			[s, 0, 0],
			[
				[r, 0],
				[r, d, m],
				[0, d, m],
			],
			n,
		);
	const skin = [
		[263, -696],
		[319, -693],
		[394, -345],
		[426, -236],
		[417, -174],
		[351, -145],
		[302, -184],
		[268, -519],
	];
	prism(skin, 24, 2, s * 137);
	prism(
		[
			[277, -589],
			[328, -600],
			[397, -252],
			[329, -255],
			[283, -484],
		],
		4,
		3,
		s * 162,
	);
	prism(
		[
			[286, -565],
			[322, -573],
			[379, -297],
			[334, -310],
			[293, -486],
		],
		4,
		2,
		s * 164,
	);
	prism(
		[
			[262, -693],
			[319, -689],
			[335, -597],
			[277, -588],
		],
		5,
		3,
		s * 162,
	);
	prism(
		[
			[269, -680],
			[310, -679],
			[319, -614],
			[279, -608],
		],
		4,
		0,
		s * 165,
	);
	prism(
		[
			[266, -676],
			[312, -674],
			[319, -631],
			[273, -626],
		],
		5,
		4,
		s * 170,
	);
	side([174, 290, -655], 6, 20, 2);
	side([179, 290, -655], 6, 13, 5, 6);
	rod([s * 161, 289, -704], [s * 161, 289, -678], 8, 4, 6);
	// Frame pivot, rearset plate and knurled footrest.
	side([142, 366, -192], 28, 45, 3, 12);
	side([169, 366, -192], 6, 30, 0, 10);
	side([174, 366, -192], 5, 15, 4, 6);
	prism(
		[
			[302, -268],
			[331, -278],
			[419, -243],
			[439, -212],
			[404, -205],
			[311, -220],
		],
		12,
		3,
		s * 179,
	);
	prism(
		[
			[348, -250],
			[409, -231],
			[414, -222],
			[359, -228],
		],
		3,
		2,
		s * 190,
	);
	side([189, 409, -231], 7, 7, 5, 6);
	revolve(
		[s * 180, 320, -245],
		[s, 0, 0],
		[
			[18, 0],
			[18, 33, 3],
			[15, 34, 0],
			[15, 88, 0],
			[16, 88, 3],
			[16, 94, 4],
			[0, 94, 3],
		],
		8,
	);
	for (let k = 0; k < 3; k++)
		prism(
			[
				[333, -255],
				[338, -255],
				[338, -235],
				[333, -235],
			],
			3,
			3,
			s * (226 + 14 * k),
		);
	// Toe controls have distinct pivots, runs and pads.
	const dz = s > 0 ? 0 : 22;
	side([166, 308, -208], 51, 13, 3);
	side([216, 308, -208], 6, 8, 5, 6);
	prism(
		[
			[295, -214],
			[318, -216],
			[317, -186],
			[293, -116],
			[282, -119],
		],
		7,
		3,
		s * 215,
	);
	prism(
		[
			[282, -132],
			[297, -132],
			[303, -72 + dz],
			[287, -71 + dz],
		],
		7,
		3,
		s * 215,
	);
	if (s > 0) {
		sleeve([211, 307, -210], [204, 370, -185], 7, 3, 6);
		sleeve([205, 367, -187], [193, 419, -118], 5, 4, 6);
		side([165, 419, -118], 33, 10, 3);
		side([208, 296, -76], 46, 12, 0);
		side([253, 296, -76], 4, 8, 3, 6);
	} else {
		prism(
			[
				[287, -64],
				[306, -66],
				[307, -31],
				[290, -29],
			],
			21,
			4,
			-232,
		);
		sleeve([-210, 310, -210], [-190, 375, -259], 6, 4, 6);
		rod([-190, 368, -253], [-173, 419, -268], 13, 3, 8);
		side([133, 414, -267], 50, 12, 2, 6);
	}
});
// Swept sections follow the bend. The cross-section never twists around the path.
function bentTube(path, material, n = 10, guide = [0, 0, 1]) {
	const rings = path.map((p, j) => {
		const tangent = unit(
			sub(
				path[Math.min(j + 1, path.length - 1)].slice(0, 3),
				path[Math.max(0, j - 1)].slice(0, 3),
			),
		);
		const u = unit(cross(tangent, guide)),
			v = cross(tangent, u);
		return Array.from({ length: n }, (_, k) => {
			const a = (k * tau) / n,
				dir = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
			return [add(p.slice(0, 3), mul(dir, p[3])), dir];
		});
	});
	for (let i = 1; i < rings.length; i++)
		for (let j = 0; j < n; j++) {
			const k = (j + 1) % n,
				a = rings[i - 1][j],
				b = rings[i - 1][k],
				c = rings[i][k],
				d = rings[i][j];
			quad(a[0], b[0], c[0], d[0], material, [a[1], b[1], c[1], d[1]]);
		}
}
// Central yoke and steering spindle. The two fork bores share the fork rake.
const rake = unit([0, 740, -287]);
const yoke = (x, z, d) => [x, 1008 + 0.388 * (z - 376) + d, z];
{
	const outline = [
		[-146, 353],
		[-129, 337],
		[-73, 317],
		[0, 304],
		[73, 317],
		[129, 337],
		[146, 353],
		[149, 383],
		[135, 404],
		[106, 411],
		[0, 396],
		[-106, 411],
		[-135, 404],
		[-149, 383],
	];
	const levels = [
		[-18, 1],
		[9, 1],
		[14, 0.96],
	].map(([h, f]) =>
		outline.map(([x, z]) => yoke(x * f, 376 + (z - 376) * f, h)),
	);
	for (let i = 0; i < levels.length - 1; i++) {
		const a = levels[i],
			b = levels[i + 1];
		for (let j = 0; j < a.length; j++) {
			const k = (j + 1) % a.length;
			quad(a[j], b[j], b[k], a[k], i ? 3 : 2);
		}
	}
	const a = levels[0],
		b = levels[2];
	for (let j = 1; j < a.length - 1; j++) {
		tri3(a[0], a[j], a[j + 1], 0);
		tri3(b[0], b[j + 1], b[j], 2);
	}
}
rod([-132, 861, 433], [132, 861, 433], 28, 2, 12);
sleeve([0, 844, 408], [0, 1009, 344], 32, 2, 10);
revolve(
	[0, 1009, 344],
	rake,
	[
		[24, -3],
		[24, 4, 0],
		[18, 6, 3],
		[18, 13, 4],
		[12, 14, 3],
		[0, 14, 2],
	],
	8,
);
const halfBar = [
	[88, 1063, 331, 14],
	[102, 1064, 332, 14],
	[115, 1068, 333, 14],
	[133, 1078, 336, 13.8],
	[188, 1116, 344, 12.5],
	[207, 1125, 345, 12],
	[221, 1129, 344, 11],
	[239, 1130, 341, 11],
];
bentTube(
	[
		...halfBar
			.slice()
			.reverse()
			.map(([x, y, z, r]) => [-x, y, z, r]),
		...halfBar,
	],
	2,
	8,
);
both((s) => {
	// Flush fork caps and the rear-facing and forward-facing clamp screws.
	revolve(
		[s * 114, 1030, 368],
		rake,
		[
			[29, -9],
			[29, 3, 3],
			[25, 6, 4],
			[18, 6, 2],
			[13, 7, 3],
			[0, 7, 2],
		],
		10,
	);
	const x = s * 54;
	prism(
		[
			[991, 324],
			[1010, 350],
			[1050, 361],
			[1063, 361],
			[1063, 301],
			[1049, 301],
			[1035, 314],
		],
		17,
		2,
		x,
	);
	prism(
		[
			[1064, 301],
			[1064, 361],
			[1074, 361],
			[1081, 349],
			[1083, 332],
			[1081, 313],
			[1074, 301],
		],
		17,
		3,
		x,
	);
	for (const z of [311, 351]) {
		revolve(
			[x, 1076, z],
			[0, 1, 0],
			[
				[8, 0],
				[8, 6, 2],
				[7, 8, 4],
				[4, 8, 4],
				[4, 6, 0],
				[0, 6, 0],
			],
			6,
		);
	}
	// Grip, collar, switchgear and lever boss are coaxial with the outer bar.
	const base = [s * 239, 1130, 341],
		axis = unit([s * 1, -0.045, -0.285]);
	const grip = (t) => add(base, mul(axis, t));
	revolve(
		base,
		axis,
		[
			[10, -10],
			[23, -10, 2],
			[23, 11, 2],
			[17, 15, 3],
			[17, 61, 0],
			[23, 63, 0],
			[23, 68, 2],
			[17.5, 72, 0],
			[17.5, 183, 0],
			[20, 186, 3],
			[20, 191, 0],
			[16, 205, 2],
			[13, 208, 3],
			[0, 208, 0],
		],
		8,
	);
	const p = grip(38);
	const pod = (profile, w, m, dx = 0) =>
		prism(
			profile.map(([y, z]) => [p[1] + y, p[2] + z]),
			w,
			m,
			p[0] + s * dx,
		);
	pod(
		[
			[-30, -14],
			[-22, -31],
			[17, -33],
			[33, -15],
			[29, 14],
			[12, 29],
			[-18, 24],
		],
		23,
		2,
	);
	pod(
		[
			[-23, -24],
			[-15, -34],
			[13, -36],
			[25, -26],
			[14, -19],
		],
		19,
		0,
	);
	if (s < 0) {
		pod(
			[
				[8, -33],
				[24, -34],
				[36, -19],
				[36, -5],
				[25, -7],
			],
			14,
			7,
		);
		pod(
			[
				[-18, -35],
				[-9, -39],
				[-5, -36],
				[-6, -30],
				[-18, -28],
			],
			11,
			3,
		);
	} else {
		pod(
			[
				[6, -36],
				[21, -36],
				[29, -25],
				[17, -19],
				[4, -27],
			],
			14,
			3,
		);
		pod(
			[
				[-6, -32],
				[-3, -41],
				[7, -41],
				[10, -32],
			],
			7,
			3,
		);
		pod(
			[
				[-21, -27],
				[-16, -37],
				[-10, -37],
				[-9, -26],
			],
			11,
			3,
		);
	}
	// Forged levers taper from the pivot to rounded safety tips.
	prism(
		[
			[1111, 346],
			[1143, 345],
			[1142, 383],
			[1134, 403],
			[1114, 399],
		],
		16,
		2,
		s * 239,
	);
	const pivot = [s * 248, 1126, 394];
	revolve(
		pivot,
		[0, 1, 0],
		[
			[0, -14],
			[12, -14, 0],
			[12, 12, 2],
			[9, 15, 4],
			[5, 15, 4],
			[0, 15, 2],
		],
		8,
	);
	const lever = [
		[248, 1126, 394, 10],
		[270, 1125, 406, 10],
		[292, 1124, 407, 9],
		[324, 1121, 392, 8],
		[402, 1115, 369, 7.5],
		[436, 1113, 367, 7],
	];
	bentTube(
		lever.map(([x, y, z, r]) => [s * x, y, z, r]),
		4,
		8,
		[0, 1, 0],
	);
	revolve(
		[s * 438, 1113, 367],
		[s, 0, 0],
		[
			[0, -9],
			[8, -6, 4],
			[10, 0, 4],
			[8, 6, 4],
			[0, 10, 4],
		],
		8,
		true,
	);
	// Brake master cylinder and reservoir on rider's right, cable adjuster on left.
	if (s < 0) {
		prism(
			[
				[1115, 356],
				[1142, 354],
				[1145, 383],
				[1134, 399],
				[1118, 391],
			],
			24,
			2,
			s * 211,
		);
		sleeve([s * 209, 1140, 375], [s * 201, 1158, 391], 8, 3, 8);
		revolve(
			[s * 201, 1151, 391],
			[0, 1, 0],
			[
				[0, 0],
				[21, 0, 2],
				[24, 6, 2],
				[24, 35, 4],
				[26, 36, 0],
				[26, 46, 2],
				[23, 48, 3],
				[0, 48, 0],
			],
			8,
		);
	} else {
		sleeve([s * 240, 1128, 381], [s * 199, 1125, 392], 8, 3, 8);
	}
	const hose = [
		[207, 1126, 387],
		[182, 1123, 399],
		[152, 1108, 417],
		[121, 1082, 429],
		[91, 1048, 428],
		[72, 1015, 419],
		[61, 987, 396],
		[45, 961, 375],
		[21, 943, 364],
	];
	bentTube(
		hose.map(([x, y, z]) => [s * x, y, z, 4.2]),
		0,
		5,
	);
	const wire = [
		[269, 1110, 340],
		[238, 1101, 335],
		[196, 1090, 330],
		[154, 1068, 326],
		[119, 1049, 327],
		[94, 1039, 334],
		[79, 1026, 346],
		[76, 1009, 360],
	];
	bentTube(
		wire.map(([x, y, z]) => [s * x, y, z, 4.4]),
		0,
		5,
	);
});
// Rider-facing TFT panel. Local X runs towards the rider's right hand.
const displayUp = [0, 0.819152044, 0.573576436],
	displayN = [0, 0.573576436, -0.819152044];
{
	const point = (x, y, d) =>
		add([-x, 1109, 412], add(mul(displayUp, y), mul(displayN, d)));
	const ring = (w, h, r, d, t = 0) =>
		[
			[-w + r + t, -h],
			[w - r - t, -h],
			[w - t, -h + r],
			[w, h - r],
			[w - r, h],
			[-w + r, h],
			[-w, h - r],
			[-w + t, -h + r],
		].map(([x, y]) => point(x, y, d));
	const rings = [
		ring(73, 40, 12, -29, 7),
		ring(90, 53, 11, -18, 5),
		ring(90, 53, 11, -7, 5),
		ring(88, 51, 10, -4, 4),
		ring(87, 50, 10, 1, 4),
		ring(79, 45, 5, 1.3),
		ring(76, 42.75, 4, 0),
	];
	for (let i = 0; i < rings.length - 1; i++) {
		const a = rings[i],
			b = rings[i + 1];
		for (let j = 0; j < 8; j++) {
			const k = (j + 1) % 8;
			quad(a[j], a[k], b[k], b[j], [2, 0, 3, 2, 0, 2][i]);
		}
	}
	const back = rings[0],
		face = rings.at(-1);
	for (let j = 1; j < 7; j++) {
		tri3(back[0], back[j + 1], back[j], 2);
		tri3(face[0], face[j], face[j + 1], 12, [displayN, displayN, displayN]);
	}
	prism(
		[
			[1007, 371],
			[1037, 365],
			[1059, 392],
			[1083, 418],
			[1071, 435],
			[1025, 412],
		],
		37,
		2,
	);
	both((side) =>
		prism(
			[
				[1021, 379],
				[1042, 375],
				[1077, 415],
				[1067, 430],
				[1037, 411],
			],
			7,
			0,
			side * 46,
		),
	);
}
// Fork tabs and headlight bucket.
both((s) => {
	prism(
		[
			[917, 414],
			[972, 396],
			[963, 470],
			[953, 485],
			[927, 485],
			[917, 472],
		],
		9,
		2,
		s * 102,
	);
	rod([s * 90, 940, 469], [s * 115, 940, 469], 15, 0, 10);
	rod([s * 114, 940, 469], [s * 118, 940, 469], 10, 4, 8);
	rod([s * 117, 940, 469], [s * 119, 940, 469], 5, 2, 6);
});
{
	const origin = [0, 938, 468],
		axis = unit([0, 0.105, 1]);
	const at = (d, h = 0) =>
		add(add(origin, mul(axis, d)), mul([0, axis[2], -axis[1]], h));
	const turn = (profile, n = 32) => revolve(origin, axis, profile, n);
	// A curved shell with a thin rolled lip.
	turn(
		[
			[0, -66],
			[44, -61, 2],
			[68, -50, 2],
			[84, -35, 2],
			[95, -13, 2],
			[99, 8, 2],
			[99, 29, 2],
		],
		28,
	);
	turn([
		[99, 28],
		[100, 39, 0],
		[98, 45, 2],
		[93, 49, 3],
		[89, 49, 2],
		[87, 27, 0],
	]);
	// Vertical flutes over a broad reflector.
	turn([
		[0, 27],
		[87, 46, 4],
		[84, 50, 5],
		[80, 50, 3],
		[77, 46, 0],
		[73, 45, 5],
		[0, 44, 5],
	]);
	const lens = [];
	for (let i = 0; i <= 24; i++) {
		const t = Math.PI * (i / 24 - 0.5),
			h = 74 * Math.cos(t),
			x = 74 * Math.sin(t);
		const step = i % 2 ? 1.9 : 0;
		lens.push(
			Array.from({ length: 9 }, (_, j) => {
				const y = h * (j / 4 - 1),
					d = 46 + step + 11 * (1 - (x * x + y * y) / (74 * 74));
				return add(at(d, y), [x, 0, 0]);
			}),
		);
	}
	for (let i = 0; i < 24; i++)
		for (let j = 0; j < 8; j++) {
			const a = lens[i],
				b = lens[i + 1];
			const ns = [a[j], b[j], b[j + 1], a[j + 1]].map((p) => {
				const q = sub(p, origin),
					u = dot(q, [0, axis[2], -axis[1]]);
				return unit(
					add(axis, [
						q[0] / 235 + (i % 2 ? 0.185 : -0.185),
						u / 210,
						(-0.105 * u) / 210,
					]),
				);
			});
			quad(a[j], b[j], b[j + 1], a[j + 1], 10, ns);
		}
}
// Short, concentric mudguard with a rounded nose and extended rear skirt.
function guard() {
	const rows = [],
		steps = 16,
		start = -0.89 - (5 * Math.PI) / 180,
		span = 1.325;
	const section = [
		[-1, 300],
		[-1, 311],
		[-0.72, 318],
		[0, 321],
		[0.72, 318],
		[1, 311],
		[1, 300],
	];
	for (let i = 0; i <= steps; i++) {
		const u = i / steps;
		const w = 85 - 12 * (1 - u) ** 6 - 18 * u ** 6;
		rows.push(
			section.map(([x, r]) => {
				const a =
					start + span * u - x * x * (0.038 * u ** 6 - 0.024 * (1 - u) ** 6);
				const radius = r + 3 - 3 * (u ** 6 + (1 - u) ** 6);
				return [w * x, 290 + radius * Math.cos(a), 655 + radius * Math.sin(a)];
			}),
		);
	}
	for (let i = 0; i < steps; i++) {
		const a = rows[i],
			b = rows[i + 1];
		for (let j = 0; j < 6; j++) {
			const n = (k) => {
				const p = k[j],
					v = k[j + 1];
				return unit([
					[-1, -0.31, -0.054, 0.054, 0.31, 1][j],
					((p[1] + v[1]) * 0.5 - 290) / 316,
					((p[2] + v[2]) * 0.5 - 655) / 316,
				]);
			};
			const u = n(a),
				v = n(b);
			quad(a[j], a[j + 1], b[j + 1], b[j], j === 0 || j === 5 ? 8 : 1, [
				u,
				u,
				v,
				v,
			]);
		}
		quad(a[0], a[6], b[6], b[0], 8);
	}
	for (const i of [0, steps]) {
		const a = rows[i],
			d = i === 0 ? -1 : 1,
			normal = [
				0,
				-d * Math.sin(i === 0 ? start : start + span),
				d * Math.cos(i === 0 ? start : start + span),
			];
		for (let j = 0; j < 5; j++)
			tri3(a[0], a[j + 1], a[j + 2], 8, [normal, normal, normal]);
	}
}
guard();
// Tail-mounted license holder. Local XY axes follow the face of the plate.
{
	const angle = 0.32,
		c = Math.cos(angle),
		s = Math.sin(angle);
	const pt = (x, y, d) => [-x, 757 + c * y + s * d, -849 + s * y - c * d];
	const normal = [0, s, -c];
	const front = (points, m, d) => {
		const a = points.map(([x, y]) => pt(x, y, d));
		for (let i = 1; i < a.length - 1; i++)
			tri3(a[0], a[i], a[i + 1], m, [normal, normal, normal]);
	};
	function rim(w, h, r) {
		return [
			[-w + r, -h],
			[w - r, -h],
			[w, -h + r],
			[w, h - r],
			[w - r, h],
			[-w + r, h],
			[-w, h - r],
			[-w, -h + r],
		];
	}
	function slab(points, d0, d1, m) {
		const a = points.map(([x, y]) => pt(x, y, d0)),
			b = points.map(([x, y]) => pt(x, y, d1));
		for (let i = 0; i < a.length; i++) {
			const j = (i + 1) % a.length;
			quad(a[i], a[j], b[j], b[i], m);
		}
		front(points, m, d1);
		for (let j = 1; j < a.length - 1; j++) tri3(a[0], a[j + 1], a[j], m);
	}
	prism(
		[
			[919, -649],
			[936, -705],
			[906, -746],
			[889, -714],
		],
		36,
		0,
	);
	both((side) =>
		prism(
			[
				[905, -680],
				[914, -734],
				[838, -824],
				[808, -804],
				[834, -761],
			],
			7,
			2,
			side * 23,
		),
	);
	prism(
		[
			[829, -789],
			[853, -817],
			[845, -845],
			[829, -851],
			[817, -824],
		],
		38,
		0,
	);
	slab(rim(101, 77, 9), -12, 0, 0);
	front(rim(94, 71, 7), 11, 0.9);
	const rect = (x, y, w, h, m = 0, d = 1.6) =>
		front(
			[
				[x - w, y - h],
				[x + w, y - h],
				[x + w, y + h],
				[x - w, y + h],
			],
			m,
			d,
		);
	// Fictional two-row motorcycle plate, no region assigned.
	const zero = (x, y, w, h) => {
		const a = rim(w, h, 7),
			b = rim(w - 7, h - 8, 3);
		for (let i = 0; i < 8; i++) {
			const j = (i + 1) % 8;
			front(
				[a[i], a[j], b[j], b[i]].map(([u, v]) => [x + u, y + v]),
				0,
				1.6,
			);
		}
	};
	for (const x of [-60, -19, 22]) zero(x, 29, 15, 23);
	rect(63, 29, 4.5, 23);
	front(
		[
			[48, 43],
			[59, 52],
			[59, 41],
			[48, 33],
		],
		0,
		1.6,
	);
	for (const x of [-62, -20]) {
		for (const sign of [-1, 1]) {
			const X = sign * 16;
			rect(x + X - sign * 3.5, -30, 3.5, 20);
			front(
				[
					[X, -10],
					[X * 0.5, -10],
					[0, -25],
					[0, -39],
				].map(([a, b]) => [a + x, b]),
				0,
				1.7,
			);
		}
	}
	rect(5, -35, 1.4, 34);
	rect(48, -2, 44, 1.4);
	for (const x of [30, 65]) zero(x, -30, 13, 18);
	for (const x of [-83, 83])
		front(
			rim(4, 4, 2).map(([a, b]) => [a + x, b + 61]),
			3,
			1.7,
		);
}
// Cast crankcase and sloping twin-cylinder block.
prism(
	[
		[232, -141],
		[191, 45],
		[241, 174],
		[407, 207],
		[504, 72],
		[531, -63],
		[453, -145],
	],
	147,
	0,
);
prism(
	[
		[232, -166],
		[171, -124],
		[171, 113],
		[232, 188],
		[250, 179],
		[255, -158],
	],
	116,
	2,
);
prism(
	[
		[421, 0],
		[436, 194],
		[639, 264],
		[684, 40],
		[543, -58],
	],
	147,
	2,
);
prism(
	[
		[587, 35],
		[578, 235],
		[610, 265],
		[639, 261],
		[665, 219],
		[670, 72],
		[642, 31],
	],
	165,
	3,
);
prism(
	[
		[637, 15],
		[642, 268],
		[683, 257],
		[700, 38],
	],
	158,
	0,
);
both((s) => {
	sleeve([s * 154, 737, 299], [s * 110, 624, -110], 23, 0);
	const disc = (y, z, x, shape, n) =>
		revolve([s * x, y, z], [s, 0, 0], shape, n);
	// Short cooling ribs on the barrel and a raised head gasket.
	prism(
		[
			[447, 38],
			[449, 194],
			[577, 242],
			[582, 73],
		],
		10,
		3,
		s * 148,
	);
	for (let k = 0; k < 4; k++) {
		const h = k * 27;
		prism(
			[
				[468 + h, 66 + h * 0.27],
				[478 + h, 64 + h * 0.27],
				[473 + h, 210 + h * 0.36],
				[463 + h, 207 + h * 0.36],
			],
			6,
			2,
			s * 161,
		);
	}
	prism(
		[
			[601, 65],
			[612, 57],
			[606, 233],
			[596, 221],
		],
		4,
		2,
		s * 165,
	);
	const y = s > 0 ? 357 : 369,
		z = s > 0 ? 61 : 31,
		r = s > 0 ? 103 : 119;
	prism(
		[
			[270, -122],
			[248, -52],
			[272, 99],
			[389, 155],
			[473, 63],
			[462, -108],
			[419, -144],
			[329, -152],
		],
		18,
		2,
		s * 159,
	);
	disc(
		y,
		z,
		157,
		[
			[r + 12, 0],
			[r + 12, 23, 2],
			[r + 4, 30, 3],
			[r - 13, 30, 2],
			[r - 19, 40, 3],
			[r - 34, 40, 2],
			[r - 42, 44, 2],
			[0, 44, 2],
		],
		16,
	);
	if (s > 0) {
		disc(
			397,
			-90,
			172,
			[
				[61, 0],
				[57, 14, 2],
				[42, 18, 3],
				[0, 18, 2],
			],
			12,
		);
		disc(
			y,
			z,
			200,
			[
				[24, 0],
				[22, 5, 3],
				[0, 5, 0],
			],
			10,
		);
	} else {
		disc(
			y,
			z,
			200,
			[
				[46, 0],
				[41, 5, 3],
				[0, 5, 2],
			],
			12,
		);
		disc(
			438,
			137,
			156,
			[
				[41, 0],
				[41, 19, 2],
				[33, 27, 3],
				[0, 27, 2],
			],
			10,
		);
		disc(
			308,
			-108,
			175,
			[
				[28, 0],
				[28, 9, 3],
				[0, 9, 0],
			],
			8,
		);
	}
	for (const p of [74, 210])
		disc(
			636,
			p,
			166,
			[
				[7, 0],
				[7, 6, 2],
				[0, 6, 4],
			],
			6,
		);
	for (let k = 0; k < 6; k++) {
		const a = (tau * (k + 0.25)) / 6;
		disc(
			y + (r - 4) * Math.cos(a),
			z + (r - 4) * Math.sin(a),
			186,
			[
				[6, 0],
				[6, 6, 3],
				[0, 6, 4],
			],
			6,
		);
	}
});
// Radiator core is angled to follow the steering head. Side tanks, brackets and hoses.
prism(
	[
		[542, 283],
		[536, 331],
		[701, 389],
		[721, 341],
	],
	151,
	0,
);
for (let k = 0; k < 9; k++) {
	const y = 542 + 19 * k,
		z = 333 + 19 * k * 0.35;
	prism(
		[
			[y, z - 8],
			[y + 6, z - 6],
			[y + 6, z + 3],
			[y, z + 1],
		],
		150,
		3,
	);
}
both((s) => {
	prism(
		[
			[534, 261],
			[529, 335],
			[694, 395],
			[727, 329],
			[659, 298],
		],
		17,
		2,
		s * 157,
	);
	prism(
		[
			[552, 294],
			[547, 329],
			[676, 376],
			[694, 342],
			[641, 315],
		],
		6,
		3,
		s * 176,
	);
	prism(
		[
			[538, 218],
			[567, 212],
			[607, 316],
			[577, 332],
		],
		9,
		2,
		s * 163,
	);
	rod([s * 171, 588, 304], [s * 186, 588, 304], 9, 4, 6);
});
bentTube(
	[
		[144, 558, 303, 18],
		[185, 544, 298, 18],
		[198, 490, 269, 17],
		[194, 424, 241, 16],
		[182, 401, 196, 16],
		[137, 395, 137, 16],
	],
	0,
	8,
	[0, 0, 1],
);
bentTube(
	[
		[-154, 648, 326, 16],
		[-189, 645, 309, 16],
		[-193, 627, 258, 16],
		[-186, 571, 230, 15],
		[-143, 546, 187, 15],
	],
	0,
	8,
	[0, 1, 0],
);

// Cast frame and recessed side cover. The paired rails, inner returns and
// back of the casting share the same perimeter so the silhouette stays closed.
{
	const perimeter = [
		[727, 26],
		[754, -56],
		[787, -164],
		[796, -292],
		[838, -432],
		[886, -536],
		[857, -541],
		[811, -481],
		[677, -396],
		[463, -298],
		[331, -266],
		[323, -163],
		[435, -111],
		[590, -44],
	];
	const pocket = [
		[686, -109],
		[699, -138],
		[712, -192],
		[738, -292],
		[783, -397],
		[790, -416],
		[780, -420],
		[741, -390],
		[646, -337],
		[521, -274],
		[479, -235],
		[480, -183],
		[522, -161],
		[626, -126],
	];
	function contour(points) {
		const result = [];
		for (let i = 0; i < points.length; i++) {
			const a = points[(i + points.length - 1) % points.length],
				b = points[i],
				c = points[(i + 1) % points.length];
			for (let j = 0; j < 2; j++) {
				const t = j / 2;
				result.push(
					b.map(
						(v, k) =>
							v + 0.5 * ((a[k] - v) * (1 - t) ** 2 + (c[k] - v) * t * t),
					),
				);
			}
		}
		return result;
	}
	const outer = contour(perimeter),
		inner = contour(pocket);
	const count = outer.length;
	const edges = [];
	both((s) => {
		const path = (t, x) =>
			outer.map((v, i) => {
				const [y, z] = lerp(v, inner[i], t);
				return [s * (x - 0.00035 * Math.max(0, -z - 225) ** 2), y, z];
			});
		const rings = [
			path(0, 104),
			path(0.025, 136),
			path(0.095, 149),
			path(0.205, 154),
			path(0.78, 154),
			path(0.864, 151),
			path(0.98, 135),
			path(1, 129),
		];
		edges.push(rings[0]);
		const normal = (row, j, r) =>
			unit(cross(r, sub(row[(j + 1) % count], row[(j + count - 1) % count])));
		const axes = rings.map((row, i) =>
			row.map((_, j) => {
				const away = sub(
					rings[Math.min(i + 1, rings.length - 1)][j],
					rings[Math.max(i - 1, 0)][j],
				);
				return mul(normal(row, j, away), s);
			}),
		);
		for (let i = 0; i < rings.length - 1; i++) {
			const a = rings[i],
				b = rings[i + 1],
				an = axes[i],
				bn = axes[i + 1];
			for (let j = 0; j < count; j++) {
				const k = (j + 1) % count;
				quad(a[j], b[j], b[k], a[k], i === 6 ? 0 : 2, [
					an[j],
					bn[j],
					bn[k],
					an[k],
				]);
			}
		}
		const row = rings.at(-1),
			center = [s * 126, 643, -248];
		const n = [s, 0, 0];
		for (let j = 0; j < count; j++) {
			const k = (j + 1) % count;
			tri3(center, row[j], row[k], 0, [n, n, n]);
		}
	});
	for (let j = 0; j < count; j++) {
		const k = (j + 1) % count,
			a = edges[0],
			b = edges[1];
		quad(a[j], b[j], b[k], a[k], 0);
	}
}
// Continuous seat pan. Narrow nose wraps into tank.
shell(
	[
		[-765, 946, 962, 60],
		[-659, 889, 960, 103],
		[-517, 835, 936, 152],
		[-452, 812, 885, 121],
		[-370, 766, 821, 110],
		[-260, 732, 796, 101],
		[-157, 724, 820, 87],
		[-94, 743, 842, 59],
	],
	[2, 2, 2, 0, 0],
);
shell(
	[
		[-772, 951, 973, 61],
		[-698, 910, 979, 111],
		[-593, 872, 969, 138],
		[-520, 840, 952, 159],
		[-465, 823, 900, 157],
		[-375, 800, 807, 121],
	],
	[1, 1, 1, 8, 2],
);
shell(
	[
		[-775, 939, 958, 68],
		[-726, 927, 969, 95],
	],
	[7, 7, 7, 7, 7],
);
// Cushions with rolled edges, modelled from the tail towards the tank.
function cushion(stations) {
	const rings = [];
	const last = stations.length - 1;
	for (let l = 0; l <= last * 2; l++) {
		const i = Math.min(last - 1, Math.floor(l / 2)),
			f = l / 2 - i;
		const a = stations[i - 1] || stations[i],
			b = stations[i],
			c = stations[i + 1],
			d = stations[i + 2] || c;
		const [z, y, w, h] = b.map(
			(v, k) =>
				v +
				0.5 *
					f *
					(c[k] -
						a[k] +
						f *
							(2 * a[k] -
								5 * v +
								4 * c[k] -
								d[k] +
								f * (3 * (v - c[k]) + d[k] - a[k]))),
		);
		const path = [
			[0, 0],
			[0.8, 0.083],
			[0.93, 0.19],
			[0.99, 0.36],
			[1, 0.61],
			[0.94, 0.86],
			[0, 1],
		];
		rings.push(
			[
				...path,
				...path
					.slice(1, -1)
					.reverse()
					.map(([x, r]) => [-x, r]),
			].map(([x, r]) => [x * w, y - r * h, z]),
		);
	}
	const count = rings[0].length,
		end = rings.length - 1;
	const normals = rings.map((row, i) =>
		row.map((_, j) =>
			unit(
				cross(
					sub(rings[Math.min(end, i + 1)][j], rings[Math.max(0, i - 1)][j]),
					sub(row[(j + 1) % count], row[(j + count - 1) % count]),
				),
			),
		),
	);
	for (let i = 0; i < end; i++)
		for (let j = 0; j < count; j++) {
			const k = (j + 1) % count,
				a = rings[i],
				b = rings[i + 1],
				u = normals[i],
				v = normals[i + 1];
			quad(a[j], a[k], b[k], b[j], 0, [u[j], u[k], v[k], v[j]]);
		}
	for (const i of [0, end]) {
		const row = rings[i],
			n = [0, 0, i === 0 ? -1 : 1],
			center = lerp(row[0], row[count / 2], 0.5);
		for (let j = 0; j < count; j++)
			tri3(center, row[j], row[(j + 1) % count], 0, [n, n, n]);
	}
}
cushion([
	[-744, 977, 61, 24],
	[-723, 989, 89, 33],
	[-676, 993, 111, 38],
	[-589, 985, 131, 43],
	[-543, 978, 141, 52],
	[-522, 965, 143, 45],
	[-509, 943, 136, 37],
]);
cushion([
	[-537, 937, 133, 44],
	[-507, 951, 152, 66],
	[-470, 921, 160, 79],
	[-429, 884, 163, 75],
	[-380, 863, 163, 69],
	[-313, 850, 155, 63],
	[-245, 847, 137, 62],
	[-189, 849, 119, 63],
	[-155, 863, 109, 66],
	[-123, 888, 103, 71],
	[-96, 885, 78, 59],
]);
// From the seat forward: station, crown, shoulder width, knee crease, waist, underside.
const tankSections = [
	[-176, 826, 108, 799, 94, 766],
	[-121, 896, 139, 848, 105, 734],
	[-38, 1001, 176, 908, 116, 720],
	[60, 1059, 208, 955, 135, 716],
	[119, 1072, 221, 961, 167, 725],
	[177, 1070, 232, 925, 208, 728],
	[250, 1054, 238, 843, 221, 758],
	[321, 1012, 216, 824, 188, 786],
	[376, 962, 158, 856, 133, 831],
	[398, 912, 84, 874, 73, 848],
];
function station(q) {
	const i = Math.min(Math.floor(q), tankSections.length - 2),
		t = q - i;
	const a = tankSections[i - 1] || tankSections[i],
		b = tankSections[i],
		c = tankSections[i + 1],
		d = tankSections[i + 2] || c;
	return b.map(
		(v, k) =>
			v +
			0.5 *
				t *
				(c[k] -
					a[k] +
					t *
						(2 * a[k] -
							5 * v +
							4 * c[k] -
							d[k] +
							t * (-a[k] + 3 * v - 3 * c[k] + d[k]))),
	);
}
function tankLoop(q) {
	const [z, t, w, r, k, b] = station(q),
		rise = t - r,
		drop = r - b,
		g = w - k;
	const side = [
		[0, t],
		[0.28 * w, t - 0.025 * rise],
		[0.55 * w, t - 0.097 * rise],
		[0.76 * w, t - 0.23 * rise],
		[0.91 * w, t - 0.445 * rise],
		[0.986 * w, t - 0.72 * rise],
		[w, r + rise * 0.08],
		[w - 0.037 * g, r],
		[w - 0.275 * g, r - 0.068 * drop],
		[k + g * 0.22, r - 0.295 * drop],
		[k + g * 0.013, r - 0.534 * drop],
		[k, r - 0.72 * drop],
		[k * 0.89, b + drop * 0.06],
		[0, b],
	];
	return [
		...side,
		...side
			.slice(1, -1)
			.reverse()
			.map(([x, y]) => [-x, y]),
	].map(([x, y]) => [x, y, z]);
}
{
	const rings = [tankLoop(0)];
	for (let i = 0; i < tankSections.length - 1; i++) {
		const steps = [0, 3, 4, 6].includes(i) ? 2 : 3;
		for (let j = 1; j <= steps; j++) rings.push(tankLoop(i + j / steps));
	}
	const last = rings.length - 1,
		count = rings[0].length;
	const normals = rings.map((row, i) =>
		row.map((_, j) => {
			const tangent = sub(row[(j + 1) % count], row[(j + count - 1) % count]);
			const lengthwise = sub(
				rings[Math.min(last, i + 1)][j],
				rings[Math.max(0, i - 1)][j],
			);
			return unit(cross(lengthwise, tangent));
		}),
	);
	for (let i = 0; i < last; i++)
		for (let j = 0; j < count; j++) {
			const k = (j + 1) % count,
				m = Math.min(j, count - 1 - j) >= 8 ? 8 : 1;
			const a = rings[i],
				b = rings[i + 1],
				na = normals[i],
				nb = normals[i + 1];
			quad(a[j], a[k], b[k], b[j], m, [na[j], na[k], nb[k], nb[j]]);
		}
	for (const i of [0, last]) {
		const row = rings[i],
			v = [0, 0, i === 0 ? -1 : 1],
			center = lerp(row[0], row[count / 2], 0.5);
		for (let j = 0; j < count; j++)
			tri3(center, row[j], row[(j + 1) % count], 8, [v, v, v]);
	}
}
// Recessed fuel filler with a slim brushed ring.
revolve(
	[0, 1051, 141],
	[0, 1, 0.012],
	[
		[0, 0],
		[56, 0, 2],
		[56, 21, 2],
		[51, 25, 4],
		[38, 25, 5],
		[34, 24, 2],
		[0, 24, 3],
	],
	20,
);
prism(
	[
		[1075, 124],
		[1078, 124],
		[1078, 159],
		[1075, 159],
	],
	10,
	2,
);
// Lower scoops run forward from the knee pockets.
shell(
	[
		[-103, 728, 765, 98],
		[2, 704, 759, 117],
		[96, 672, 770, 150],
		[182, 659, 793, 196],
		[288, 702, 811, 211],
		[365, 778, 849, 163],
	],
	[2, 2, 8, 2, 2],
	0.68,
);

// Short central monoshock. The lower clevis sits on the swingarm bridge;
// the upper bearing is tucked under the crossmember behind the frame.
{
	const foot = [0, 404, -323],
		top = [0, 680, -400],
		axis = unit(sub(top, foot));
	const L = Math.hypot(...sub(top, foot)),
		perp = cross(axis, [1, 0, 0]);
	prism(
		[
			[329, -338],
			[370, -346],
			[381, -287],
			[343, -275],
		],
		120,
		2,
	);
	both((s) =>
		prism(
			[
				[350, -343],
				[416, -343],
				[424, -324],
				[412, -299],
				[363, -292],
			],
			7,
			3,
			s * 23,
		),
	);
	sleeve([-121, 684, -351], [121, 684, -351], 26, 2, 8);
	both((s) =>
		prism(
			[
				[661, -347],
				[661, -401],
				[677, -417],
				[696, -409],
				[703, -340],
			],
			8,
			2,
			s * 25,
		),
	);
	rod([-38, 680, -400], [38, 680, -400], 10, 3, 6);
	rod([-33, 404, -323], [33, 404, -323], 12, 4, 6);
	revolve(
		foot,
		axis,
		[
			[19, 0],
			[18, 26, 2],
			[11, 28, 3],
			[11, 57, 5],
			[42, 57, 2],
			[43, 67, 3],
			[12, 67, 0],
			[12, 118, 5],
			[24, 118, 2],
			[24, 225, 2],
			[44, 225, 3],
			[44, 237, 2],
			[33, 237, 0],
			[33, 249, 3],
			[21, 249, 2],
			[20, L, 2],
		],
		9,
	);
	const turns = 5,
		steps = turns * 13;
	const wire = Array.from({ length: steps + 1 }, (_, i) => {
		const a = (-tau * i) / 13,
			t = i / steps;
		return [
			...add(
				add(foot, mul(axis, 67 + 158 * (t - 0.033 * Math.sin(t * tau)))),
				add([34 * Math.cos(a), 0, 0], mul(perp, 34 * Math.sin(a))),
			),
			8,
		];
	});
	bentTube(wire, 3, 5, axis);
}
// Separate ports and collars below the radiator. Two smooth, equal-length
// headers roll around the crankcase and turn under the sump into an oval Y.
both((s) => {
	const x = s * 81;
	const port = [x, 491, 193],
		axis = [0, -0.27, 1];
	revolve(
		port,
		axis,
		[
			[33, 0],
			[33, 29, 2],
			[30, 35, 3],
			[25, 35, 0],
			[25, 49, 3],
			[20, 51, 3],
		],
		10,
	);
	const sweep = [];
	const bezier = (a, b, c, d, steps) => {
		for (let j = sweep.length ? 1 : 0; j <= steps; j++) {
			const t = j / steps,
				p = lerp(
					lerp(lerp(a, b, t), lerp(b, c, t), t),
					lerp(lerp(b, c, t), lerp(c, d, t), t),
					t,
				);
			sweep.push([s * p[0], p[1], p[2], 20]);
		}
	};
	bezier([81, 480, 232], [81, 469, 273], [80, 447, 292], [79, 392, 292], 5);
	bezier([79, 392, 292], [78, 273, 292], [66, 196, 248], [42, 161, 167], 6);
	bezier([42, 161, 167], [31, 145, 130], [22, 143, 109], [22, 143, 66], 3);
	bentTube(sweep, 18, 10, [1, 0, 0]);
});
{
	const rows = [
		[95, 44, 22],
		[89, 47, 25],
		[74, 47, 25],
		[20, 39, 33],
		[-31, 36, 35],
	];
	const sections = rows.map(([z, w, h]) =>
		Array.from({ length: 12 }, (_, i) => {
			const a = (tau * i) / 12,
				c = Math.cos(a),
				s = Math.sin(a);
			const shape = (u) => Math.sign(u) * Math.abs(u) ** (z > 60 ? 0.64 : 1);
			return [[w * shape(c), 143 + h * shape(s), z], unit([c / w, s / h, 0])];
		}),
	);
	for (let j = 1; j < sections.length; j++)
		for (let i = 0; i < 12; i++) {
			const k = (i + 1) % 12,
				a = sections[j - 1][i],
				b = sections[j - 1][k],
				c = sections[j][k],
				d = sections[j][i];
			quad(a[0], b[0], c[0], d[0], j === 2 ? 2 : 3, [a[1], b[1], c[1], d[1]]);
			if (j === 1) tri3([0, 143, 95], a[0], b[0], 2);
		}
}
bentTube(
	[
		[0, 143, -27, 35],
		[0, 143, -46, 35],
		[-9, 145, -78, 35],
		[-40, 152, -125, 34],
		[-98, 171, -179, 33],
		[-143, 185, -221, 33],
		[-188, 219, -309, 33],
	],
	3,
	10,
	[0, 1, 0],
);
{
	const inlet = [-181, 213, -292],
		axis = unit([-0.076, 0.405, -1]);
	revolve(
		inlet,
		axis,
		[
			[32, -6],
			[36, -6, 4],
			[36, 9, 4],
			[57, 46, 3],
			[62, 55, 4],
			[62, 65, 4],
			[61, 65, 2],
			[63, 215, 3],
			[65, 220, 4],
			[65, 231, 4],
			[52, 269, 2],
			[35, 269, 3],
			[31, 272, 4],
			[31, 240, 0],
			[0, 240, 0],
		],
		14,
	);
	revolve(
		inlet,
		axis,
		[
			[63, 120],
			[66, 120, 2],
			[66, 143, 2],
			[63, 143, 2],
		],
		14,
	);
	prism(
		[
			[292, -430],
			[330, -444],
			[392, -307],
			[384, -277],
			[347, -275],
		],
		12,
		3,
		-195,
	);
	rod([-148, 367, -291], [-212, 367, -291], 13, 2, 8);
	rod([-210, 367, -291], [-217, 367, -291], 8, 4, 6);
}
// Slim amber indicators on rubber stalks.
both((s) => {
	for (const front of [true, false]) {
		const f = front ? 1 : -1,
			y = front ? 933 : 836,
			z = front ? 409 : -817;
		const h = front ? 181 : 112;
		sleeve([s * (front ? 125 : 28), y, z], [s * (h + 6), y, z], 9, 0, 6);
		const housing = [
			[y - 13, z - 11],
			[y + 9, z - 15],
			[y + 14, z + 5],
			[y + 8, z + 14],
			[y - 12, z + 12],
		];
		prism(housing, 29, 2, s * (h + 24));
		prism(
			[
				[y - 6, z + 9 * f],
				[y + 7, z + 9 * f],
				[y + 6, z + 16 * f],
				[y - 6, z + 16 * f],
			],
			24,
			17,
			s * (h + 25),
		);
	}
});

// Bake flat vertex normals with material IDs and indexed positions.
const colors = [
	"1a1f2a",
	"95a7c3",
	"252d39",
	"536073",
	"94a3b6",
	"b3bfcf",
	"edf6ff",
	"fa2f17",
	"617080",
	"536b8c",
	"b9c9de",
	"e4e9ec",
	"101722",
	"1d222b",
	"ffffff",
	"ffffff",
	"ffffff",
	"ff982b",
	"85878d",
];
const labels = [
	"Rubber",
	"Tank",
	"Frame",
	"Gunmetal",
	"Alloy",
	"Disc",
	"Headlamp",
	"Tail light",
	"Tank inset",
	"Optical glass",
	"Reflector",
	"Registration plate",
	"TFT glass (off)",
	"Sport tires",
	"Brake rotors",
	"Rear sprocket",
	"Drive chain",
	"Amber",
	"Satin stainless steel",
];
const gltf = {
	asset: {
		version: "2.0",
		generator: "MotoMatch | Naked",
		copyright:
			"Adapted from Mint, Naked Street Motorcycle, CC0 https://mint.gg/free-3d-models/naked-street-motorcycle",
	},
	scenes: [{ nodes: [0] }],
	scene: 0,
	nodes: [{ mesh: 0, name: "Naked" }],
	meshes: [{ name: "Naked", primitives: [] }],
	materials: [],
	buffers: [],
	bufferViews: [],
	accessors: [],
};
const chunks = [];
let total = 0;
function addBuffer(data, type, target) {
	const view = gltf.bufferViews.length;
	const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
	gltf.bufferViews.push({
		buffer: 0,
		byteOffset: total,
		byteLength: bytes.length,
		target,
	});
	const pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
	chunks.push(bytes, pad);
	total += bytes.length + pad.length;
	gltf.accessors.push({
		bufferView: view,
		componentType: data instanceof Uint16Array ? 5123 : 5126,
		count: data.length / (type === "VEC3" ? 3 : type === "VEC2" ? 2 : 1),
		type,
	});
	return gltf.accessors.length - 1;
}
// Wheel maps are parameterized in the local axle frame.
const wheelUV = [];
function tex(f, id, k) {
	const [x, y, z] = pts[id],
		front = z > 0,
		dy = y + 0.29,
		dz = z - (front ? 0.655 : -0.655);
	if (f.m === 16) return f.uv[k];
	if (f.m === 13) {
		const angle = Math.atan2(dz, dy) / tau;
		const wrap = f.vs.some(
			(v) =>
				Math.atan2(pts[v][2] - (front ? 0.655 : -0.655), pts[v][1] + 0.29) >
				2.98,
		);
		const r = Math.hypot(dy, dz),
			axial = Math.abs(x) / (front ? 0.062 : 0.091);
		const t =
			r < 0.223 ? 0.498 : r < 0.245 ? 0.46 : r < 0.275 ? 0.36 : axial * 0.38;
		return [0.5 + Math.sign(x) * t, (angle + (wrap && angle < 0 ? 1 : 0)) * 8];
	}
	if (f.m === 14 || f.m === 15) {
		const diameter = f.m === 15 ? 0.212 : front ? 0.308 : 0.232;
		return [0.5 + dz / diameter, 0.5 - dy / diameter];
	}
	return [0, 0];
}
const compact = new Map(),
	xyz = [],
	normals = [],
	parts = colors.map(() => []);
for (const f of faces)
	for (const [k, id] of f.vs.entries()) {
		const s = f.ns[k],
			uv = tex(f, id, k);
		const key = [...pts[id], ...s, ...uv]
			.map((q) => Math.round(q * 1e6))
			.join(":");
		if (!compact.has(key)) {
			compact.set(key, compact.size);
			xyz.push(...pts[id]);
			normals.push(...s);
			wheelUV.push(...uv);
		}
		parts[f.m].push(compact.get(key));
	}
const vtx = new Float32Array(xyz);
addBuffer(vtx, "VEC3", 34962);
addBuffer(new Float32Array(normals), "VEC3", 34962);
gltf.accessors[0].min = [0, 1, 2].map((j) =>
	Math.min(...vtx.filter((_, k) => k % 3 === j)),
);
gltf.accessors[0].max = [0, 1, 2].map((j) =>
	Math.max(...vtx.filter((_, k) => k % 3 === j)),
);

// Radial, softly diffused emission mapped to the inner face of the glass.

function diffuseReflector() {
	const size = 128,
		scan = Buffer.alloc((3 * size + 1) * size);
	for (let row = 0; row < size; row++)
		for (let col = 0; col < size; col++) {
			const x = ((col + 0.5) / size - 0.5) * 0.15,
				y = ((row + 0.5) / size - 0.5) * 0.15;
			const glow =
				0.39 * Math.exp(-((x / 0.032) ** 2 + (y / 0.029) ** 2)) +
				0.17 * Math.exp(-(x * x + y * y) / 0.00325);
			const s = glow / 0.56,
				channel = Math.round(
					255 * (s < 0.0031308 ? s * 12.92 : 1.055 * s ** (1 / 2.4) - 0.055),
				);
			const offset = row * (3 * size + 1) + 1 + 3 * col;
			scan.fill(channel, offset, offset + 3);
		}
	const word = (n) => {
		const b = Buffer.alloc(4);
		b.writeUInt32BE(n);
		return b;
	};
	const chunk = (name, body) => {
		const bytes = Buffer.concat([Buffer.from(name), body]);
		return Buffer.concat([word(body.length), bytes, word(crc32(bytes))]);
	};
	const png = Buffer.concat([
		Buffer.from("89504e470d0a1a0a", "hex"),
		chunk(
			"IHDR",
			Buffer.concat([word(size), word(size), Buffer.from([8, 2, 0, 0, 0])]),
		),
		chunk("IDAT", deflateSync(scan)),
		chunk("IEND", Buffer.alloc(0)),
	]);
	const view = gltf.bufferViews.length;
	gltf.bufferViews.push({
		buffer: 0,
		byteOffset: total,
		byteLength: png.length,
	});
	const padding = Buffer.alloc((4 - (png.length % 4)) % 4);
	chunks.push(png, padding);
	total += png.length + padding.length;
	gltf.images = [{ bufferView: view, mimeType: "image/png" }];
	gltf.samplers = [
		{ wrapS: 33071, wrapT: 33071, magFilter: 9729, minFilter: 9987 },
	];
	gltf.textures = [{ source: 0, sampler: 0 }];
	const uv = new Float32Array(2 * compact.size);
	for (const i of parts[10]) {
		const x = xyz[3 * i],
			y = xyz[3 * i + 1],
			z = xyz[3 * i + 2];
		uv[2 * i] = 0.5 + x / 0.15;
		uv[2 * i + 1] = 0.5 - ((y - 0.358 - 0.105 * (z - 0.468)) * 0.99453) / 0.15;
	}
	return addBuffer(uv, "VEC2", 34962);
}
const reflectorUV = diffuseReflector();

gltf.images ??= [];
gltf.textures ??= [];
gltf.samplers ??= [];
const firstTex = gltf.textures.length;
const sampler =
	gltf.samplers.push({
		wrapS: 10497,
		wrapT: 10497,
		magFilter: 9729,
		minFilter: 9987,
	}) - 1;
for (const name of ["tread", "rotor", "sprocket", "chain", "rubber-normal"]) {
	const data = loadMap(new URL(`${name}.png`, import.meta.url));
	const view = gltf.bufferViews.length;
	gltf.bufferViews.push({
		buffer: 0,
		byteOffset: total,
		byteLength: data.length,
	});
	const pad = Buffer.alloc((4 - (data.length % 4)) % 4);
	chunks.push(data, pad);
	total += data.length + pad.length;
	gltf.textures.push({ sampler, source: gltf.images.length });
	gltf.images.push({ bufferView: view, mimeType: "image/png", name });
}
const wheelAttribute = addBuffer(new Float32Array(wheelUV), "VEC2", 34962);
for (const [i, hex] of colors.entries()) {
	const color = hex.match(/../g).map((s) => (parseInt(s, 16) / 255) ** 2.2);
	gltf.materials.push({
		name: labels[i],
		pbrMetallicRoughness: {
			baseColorFactor: [...color, 1],
			metallicFactor: i === 18 ? 0.6 : [3, 4, 5].includes(i) ? 0.25 : 0,
			roughnessFactor:
				i === 18 ? 0.4 : i === 12 ? 0.22 : i === 9 || i === 10 ? 0.18 : 0.72,
		},
		doubleSided: true,
		...(i === 6 || i === 7
			? { emissiveFactor: color.map((v) => v * 0.52) }
			: {}),
	});
	if (i === 10)
		Object.assign(gltf.materials[i], {
			emissiveFactor: [0.32, 0.3, 0.255],
			emissiveTexture: { index: 0 },
		});
	if (i === 17)
		Object.assign(gltf.materials[i], { emissiveFactor: [0.4, 0.08, 0.008] });
	if (i >= 13 && i <= 16) {
		const m = gltf.materials[i];
		Object.assign(m.pbrMetallicRoughness, {
			baseColorTexture: { index: firstTex + i - 13 },
			metallicFactor: i === 13 ? 0 : 0.46,
			roughnessFactor: i === 13 ? 0.78 : 0.49,
		});
		if (i === 13) m.normalTexture = { index: firstTex + 4, scale: 0.66 };
		if (i === 14 || i === 15)
			Object.assign(m, { alphaMode: "MASK", alphaCutoff: 0.5 });
	}
	if (!parts[i].length) continue;
	gltf.meshes[0].primitives.push({
		attributes: {
			POSITION: 0,
			NORMAL: 1,
			...(i >= 13 && i <= 16 ? { TEXCOORD_0: wheelAttribute } : {}),
			...(i === 10 ? { TEXCOORD_0: reflectorUV } : {}),
		},
		indices: addBuffer(Uint16Array.from(parts[i]), "SCALAR", 34963),
		material: i,
	});
}
gltf.buffers = [{ byteLength: total }];
const bin = Buffer.concat(chunks);
const str = JSON.stringify(gltf),
	json = Buffer.from(str.padEnd(Math.ceil(str.length / 4) * 4, " "));
const u = (...nums) => Buffer.from(Uint32Array.from(nums).buffer);
const glb = Buffer.concat([
	u(0x46546c67, 2, 28 + json.length + bin.length, json.length, 0x4e4f534a),
	json,
	u(bin.length, 0x004e4942),
	bin,
]);
writeFileSync(new URL("MotoMatch-Naked.glb", import.meta.url), glb);
console.log("triangles", faces.length);
console.log("GLB", glb.length, compact.size);
