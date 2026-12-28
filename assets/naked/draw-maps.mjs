import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const b = await chromium.launch();
try {
	const page = await b.newPage();
	const maps = await page.evaluate(() => {
		const out = {},
			canvas = document.createElement("canvas");
		const ctx = canvas.getContext("2d"),
			tau = Math.PI * 2;
		function start(w, h) {
			canvas.width = w;
			canvas.height = h;
			ctx.lineJoin = "round";
			ctx.lineCap = "round";
		}
		function save(name) {
			out[name] = canvas.toDataURL("image/png").split(",")[1];
		}
		function dot(x, y, r, c) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, tau);
			ctx.fillStyle = c;
			ctx.fill();
		}
		function stroke(x, y, r, w, c) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, tau);
			ctx.strokeStyle = c;
			ctx.lineWidth = w;
			ctx.stroke();
		}
		function radial(n, fn) {
			for (let i = 0; i < n; i++) {
				ctx.save();
				ctx.rotate((tau * i) / n);
				fn(i);
				ctx.restore();
			}
		}
		function hole(x, y, r) {
			ctx.globalCompositeOperation = "destination-out";
			dot(x, y, r, "black");
			ctx.globalCompositeOperation = "source-over";
		}
		function poly(coords, color) {
			ctx.fillStyle = color;
			ctx.beginPath();
			for (let i = 0; i < coords.length; i += 2)
				ctx.lineTo(coords[i], coords[i + 1]);
			ctx.closePath();
			ctx.fill();
		}
		start(512, 512);
		ctx.translate(256, 256);
		const silver = ctx.createLinearGradient(-165, -175, 170, 170);
		[
			[0, "#a6b0bd"],
			[0.28, "#edf1f7"],
			[0.58, "#b4becb"],
			[0.9, "#d7e0eb"],
			[1, "#a5aec1"],
		].forEach(([t, c]) => {
			silver.addColorStop(t, c);
		});
		dot(0, 0, 85, "#313b49");
		radial(7, () => {
			poly(
				[48, -14, 69, -32, 177, 1, 206, 25, 185, 52, 136, 35, 67, 16],
				"#343f50",
			);
			poly([69, -32, 171, 0, 184, 9, 80, -21], "#536377");
		});
		stroke(0, 0, 177, 17, "#374252");
		stroke(0, 0, 218, 73, silver);
		stroke(0, 0, 185, 6, "#8796aa");
		stroke(0, 0, 252, 4, "#f1f5f9");
		for (let r = 193; r < 248; r += 4)
			stroke(0, 0, r, 1, "rgba(70,80,100,0.17)");
		radial(7, () => {
			ctx.rotate(0.14);
			dot(181, 0, 14, "#232d3b");
			stroke(181, 0, 9, 5, "#adb5c2");
			hole(181, 0, 5);
		});
		radial(7, () => {
			dot(71, 0, 10, "#202a37");
			dot(71, 0, 7, "#a5afbf");
			dot(71, 0, 3.8, "#3f4a57");
		});
		radial(28, () => {
			for (const r of [204, 236]) {
				ctx.rotate(0.077);
				stroke(r, 0, 6.8, 2, "#8691a3");
				hole(r, 0, 6.5);
			}
		});
		save("rotor");
		start(512, 512);
		ctx.translate(256, 256);
		dot(0, 0, 244, "#778391");
		stroke(0, 0, 232, 13, "#c7cfd5");
		stroke(0, 0, 211, 7, "#49566a");
		radial(42, () => {
			hole(248, 0, 10);
			dot(235, 0, 7, "#333d4b");
			dot(235, 0, 4.7, "#bfc9d3");
		});
		radial(6, () => {
			dot(112, 0, 22, "#303a47");
			dot(112, 0, 14, "#c2cad5");
			dot(112, 0, 8, "#394456");
			ctx.rotate(tau / 12);
			hole(150, 0, 46);
		});
		stroke(0, 0, 84, 12, "#434f5e");
		save("sprocket");
		start(256, 64);
		ctx.fillStyle = "#252c38";
		ctx.fillRect(0, 0, 256, 64);
		for (let i = 0; i < 4; i++) {
			const x = i * 64 + 32;
			ctx.fillStyle = i % 2 ? "#738191" : "#4d5867";
			ctx.fillRect(x - 32, 14, 64, 36);
			dot(x, 32, 28, "#737f8d");
			dot(x, 32, 17, "#1f2936");
			dot(x, 32, 10, "#9babbc");
		}
		save("chain");
		start(512, 512);
		ctx.fillStyle = "#e2e5e9";
		ctx.fillRect(0, 0, 512, 512);
		for (const side of [-1, 1]) {
			ctx.save();
			ctx.translate(256, 0);
			ctx.scale(side, 1);
			for (let j = -1; j < 3; j++) {
				const y = j * 256 + (side === 1 ? 101 : -27);
				for (const [offset, weight, c] of [
					[2, 14, "#f8feff"],
					[0, 11, "#3a4250"],
					[-2, 5, "#232937"],
				]) {
					ctx.beginPath();
					ctx.moveTo(27, y - 73 + offset);
					ctx.bezierCurveTo(
						51,
						y + 19 + offset,
						120,
						y + 18 + offset,
						168,
						y + 95 + offset,
					);
					ctx.lineWidth = weight;
					ctx.strokeStyle = c;
					ctx.stroke();
					ctx.beginPath();
					ctx.moveTo(101, y + 119 + offset);
					ctx.quadraticCurveTo(121, y + 167 + offset, 184, y + 190 + offset);
					ctx.lineWidth = weight * 0.79;
					ctx.stroke();
				}
			}
			ctx.restore();
		}
		save("tread");
		const a = ctx.getImageData(0, 0, 512, 512),
			get = (x, y) =>
				a.data[4 * (((x + 512) % 512) + 512 * ((y + 512) % 512))] / 255;
		const normals = ctx.createImageData(512, 512);
		for (let y = 0; y < 512; y++)
			for (let x = 0; x < 512; x++) {
				const dx = (get(x - 3, y) - get(x + 3, y)) * 0.72,
					dy = (get(x, y + 3) - get(x, y - 3)) * 0.67;
				const length = Math.hypot(dx, dy, 1);
				normals.data.set(
					[
						128 + (127 * dx) / length,
						128 + (127 * dy) / length,
						128 + 127 / length,
						255,
					],
					4 * (x + y * 512),
				);
			}
		ctx.putImageData(normals, 0, 0);
		save("rubber-normal");
		return out;
	});
	for (const [name, bytes] of Object.entries(maps))
		writeFileSync(
			new URL(`${name}.png`, import.meta.url),
			Buffer.from(bytes, "base64"),
		);
} finally {
	await b.close();
}
