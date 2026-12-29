import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { chromium } from "playwright";
import { catalog } from "../shared/catalog.ts";
import { photoVariant, photoWidths } from "../shared/responsive.ts";

// Encode directly from each master. Preserve transparent backgrounds and framing.
const browser = await chromium.launch(
	existsSync(chromium.executablePath()) ? {} : { channel: "chrome" },
);
try {
	const page = await browser.newPage();
	for (const bike of catalog.models) {
		const widths = photoWidths.filter((size) => size < bike.gallery.width);
		for (const file of [...bike.photos, ...bike.monoPhotos]) {
			const mime = file.endsWith(".jpg") ? "jpeg" : "webp";
			const src = `data:image/${mime};base64,${readFileSync(`public/${file}`, "base64")}`;
			const variants = await page.evaluate(
				async ({ src, widths }) => {
					const image = new Image();
					image.src = src;
					await image.decode();
					const canvas = document.createElement("canvas");
					return widths.map((width) => {
						canvas.width = width;
						canvas.height = Math.round(
							(image.naturalHeight * width) / image.naturalWidth,
						);
						const ctx = canvas.getContext("2d");
						ctx.imageSmoothingQuality = "high";
						ctx.drawImage(image, 0, 0, width, canvas.height);
						return {
							width,
							data: canvas.toDataURL("image/webp", 0.9).split(",")[1],
						};
					});
				},
				{ src, widths },
			);
			for (const { width, data } of variants) {
				const path = `public/${photoVariant(file, width)}`;
				mkdirSync(dirname(path), { recursive: true });
				writeFileSync(path, data, "base64");
			}
		}
	}
} finally {
	await browser.close();
}
