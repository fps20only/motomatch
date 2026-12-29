import { readFileSync } from "node:fs";
import { addBike } from "./import.mjs";

const args = process.argv.slice(2);
const file = args.find((value) => !value.startsWith("--"));
try {
	if (!file || args.some((a) => a !== file && a !== "--dry-run"))
		throw Error("npm run bike:add -- model.motomatch.json [--dry-run]");
	const dryRun = args.includes("--dry-run");
	const bike = await addBike(JSON.parse(readFileSync(file, "utf8")), {
		dryRun,
	});
	console.log(
		dryRun
			? `Проверено без записи — ${bike.name}`
			: `Добавлена модель ${bike.name}. Выполните npm run check.`,
	);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
