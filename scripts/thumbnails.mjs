import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { bikes, paths, thumbs } from "../shared/site.ts";

// Build the static rail assets separately so nuxt generate needs no browser.
const index = bikes.findIndex(({ id }) => id === process.argv[2]);
if (index < 0)
	throw new Error("Укажите идентификатор модели из shared/site.ts");
const browser = await chromium.launch(
	existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
);
try {
	const page = await browser.newPage();
	for (const [angle, file] of paths[index].entries()) {
		const mime = bikes[index].format === "jpg" ? "jpeg" : "webp";
		const src = readFileSync(`public/${file}`, "base64");
		const thumbnail = await page.evaluate(async (source) => {
			const photo = new Image();
			photo.src = source;
			await photo.decode();
			const canvas = document.createElement("canvas");
			canvas.width = 300;
			canvas.height = Math.round(
				(300 * photo.naturalHeight) / photo.naturalWidth,
			);
			const context = canvas.getContext("2d");
			context.imageSmoothingQuality = "high";
			context.drawImage(photo, 0, 0, canvas.width, canvas.height);
			return canvas.toDataURL("image/webp", 0.88).split(",")[1];
		}, `data:image/${mime};base64,${src}`);
		writeFileSync(
			`public/${thumbs[index][angle]}`,
			Buffer.from(thumbnail, "base64"),
		);
	}
} finally {
	await browser.close();
}
