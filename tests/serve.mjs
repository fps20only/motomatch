import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";

const types = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".webp": "image/webp",
	".jpg": "image/jpeg",
	".png": "image/png",
	".ico": "image/x-icon",
	".svg": "image/svg+xml",
	".json": "application/json",
	".xml": "application/xml",
	".txt": "text/plain",
	".woff2": "font/woff2",
};
export async function serve() {
	const server = createServer(async (req, res) => {
		const pathname = req.url.split("?")[0];
		const path = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
		const type = types[extname(path)];
		if (
			!type ||
			!/^\/(?:(?:fonts|images(?:\/sizes\/(?:768|1280)(?:\/mono)?|\/mono|\/angles\/(?:240|480))?|_nuxt)\/|(?:compare|bikes)\/(?:[a-z0-9-]+\/)?)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.[a-z0-9]+$/.test(
				path,
			)
		) {
			res.writeHead(404).end();
			return;
		}
		try {
			const bytes = await readFile(`.output/public${path}`);
			res.writeHead(200, { "content-type": type }).end(bytes);
		} catch {
			res.writeHead(404).end();
		}
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	return {
		url: `http://127.0.0.1:${server.address().port}/`,
		close: () => server.close(),
	};
}
