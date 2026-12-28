import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const svg = readFileSync("public/icon.svg", "utf8");
const browser = await chromium.launch(
	existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
);
try {
	const page = await browser.newPage();
	async function render(size, square = false) {
		const source = square ? svg.replace(/ rx="[^"]+"/, "") : svg;
		await page.setContent(
			`<style>body{margin:0}svg{width:${size}px;height:${size}px}</style>${source}`,
		);
		return page.locator("svg").screenshot({ omitBackground: true });
	}
	// ICO with PNG frames. Each directory entry points to its own payload.
	const sizes = [16, 32, 48];
	const directory = Buffer.alloc(6 + 16 * sizes.length);
	directory.writeUInt16LE(1, 2);
	directory.writeUInt16LE(sizes.length, 4);
	const frames = [directory];
	let offset = directory.length;
	for (const [index, size] of sizes.entries()) {
		const png = await render(size);
		const pos = 6 + index * 16;
		directory[pos] = directory[pos + 1] = size;
		directory.writeUInt16LE(1, pos + 4);
		directory.writeUInt16LE(32, pos + 6);
		directory.writeUInt32LE(png.length, pos + 8);
		directory.writeUInt32LE(offset, pos + 12);
		frames.push(png);
		offset += png.length;
	}
	writeFileSync("public/favicon.ico", Buffer.concat(frames));
	// iOS rounds the corners of the opaque home-screen icon itself.
	writeFileSync("public/apple-touch-icon.png", await render(180, true));
} finally {
	await browser.close();
}
