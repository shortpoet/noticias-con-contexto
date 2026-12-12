import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const host = "127.0.0.1";
const routes = new Map();
for (const [path, file, type] of [
  ["/", "index.html", "text/html"],
  ["/report.js", "report.js", "text/javascript"],
  ["/page.css", "page.css", "text/css"],
]) {
  const content = await readFile(new URL(file, import.meta.url));
  routes.set(path, { type, content });
}

const server = createServer((request, response) => {
  const address = server.address();
  const asset = routes.get(request.url);
  if (
    request.method !== "GET" ||
    request.headers.host !== host + ":" + address.port ||
    !asset
  ) {
    response.writeHead(404).end();
    return;
  }
  response
    .writeHead(200, {
      "Content-Type": asset.type + "; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    })
    .end(asset.content);
});

server.listen(0, host, () => {
  console.log(
    "Open http://" +
      host +
      ":" +
      server.address().port +
      "/ in a local browser. Press Ctrl+C to stop.",
  );
});
