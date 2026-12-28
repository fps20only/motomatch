import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { catalog } from "../shared/catalog.ts";

const bikes = catalog.models;

// Build the static rail assets separately so nuxt generate needs no browser.
const index = bikes.findIndex(({ id }) => id === process.argv[2]);
if (index < 0)
	throw new Error("Укажите идентификатор модели из shared/catalog.ts");
const browser = await chromium.launch(
	existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
);
try {
	const page = await browser.newPage();
	for (const [angle, file] of bikes[index].photos.entries()) {
		const mime = bikes[index].format === "jpg" ? "jpeg" : "webp";
		const src = readFileSync(`public/${file}`, "base64");
		const variants = await page.evaluate(
			async ({ source, width }) => {
				const photo = new Image();
				photo.src = source;
				await photo.decode();
				async function resize(size) {
					const canvas = document.createElement("canvas");
					canvas.width = size;
					canvas.height = Math.round(
						(size * photo.naturalHeight) / photo.naturalWidth,
					);
					const bitmap = await createImageBitmap(photo, {
						resizeWidth: canvas.width,
						resizeHeight: canvas.height,
						resizeQuality: "high",
					});
					// White is neutral under the rail's multiply blend and saves the alpha channel.
					const context = canvas.getContext("2d", { alpha: false });
					context.fillStyle = "#fff";
					context.fillRect(0, 0, canvas.width, canvas.height);
					context.drawImage(bitmap, 0, 0);
					bitmap.close();
					return canvas.toDataURL("image/webp", 0.8).split(",")[1];
				}
				return {
					// Leave room for subpixel alignment and fine detail on 1x screens.
					small: await resize(Math.round(width * 1.5)),
					dense: await resize(width * 2),
				};
			},
			{
				source: `data:image/${mime};base64,${src}`,
				width: bikes[index].thumbWidth,
			},
		);
		for (const [variant, data] of Object.entries(variants)) {
			writeFileSync(
				`public/${bikes[index].thumbs[angle][variant]}`,
				Buffer.from(data, "base64"),
			);
		}
	}
} finally {
	await browser.close();
}
