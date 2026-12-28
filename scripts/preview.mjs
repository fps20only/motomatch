import { access } from "node:fs/promises";
import { serve } from "../tests/serve.mjs";

await access(".output/public/index.html");
const host = await serve();
console.log(host.url);
