import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { edition, headlines } from "../src/catalog.ts";

const root = new URL("../", import.meta.url);
const assets = new URL("public/", root);
const catalog = edition.parse(
  JSON.parse(await readFile(new URL("catalog.json", assets), "utf8")),
);
const news = headlines.parse(
  JSON.parse(await readFile(new URL("headlines.json", assets), "utf8")),
);
const images = {};
for (const name of ["mark", ...catalog.items.map((item) => "art/" + item.id)]) {
  const path = name + ".svg";
  images["/" + path] =
    "data:image/svg+xml;base64," +
    (await readFile(new URL(path, assets), "base64"));
}
const [result] = await build({
  configFile: false,
  root: fileURLToPath(root),
  mode: "portable",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    EMBEDDED_EDITION: JSON.stringify({ catalog, news, images }),
  },
  build: {
    write: false,
    copyPublicDir: false,
    target: "es2022",
    rolldownOptions: { output: { codeSplitting: false } },
    lib: { entry: "src/main.tsx", formats: ["es"], name: "Noticias" },
  },
});
const script = result.output
  .find((entry) => entry.type === "chunk")
  ?.code.replace(/<\/script/gi, "<\\/script");
const css = result.output.find((entry) =>
  entry.fileName.endsWith(".css"),
)?.source;
if (!script || !css) throw new Error("Incomplete portable edition");
const integrity = (value) =>
  "'sha256-" + createHash("sha256").update(value).digest("base64") + "'";
const policy = [
  "default-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "img-src data:",
  "font-src data:",
  "worker-src data:",
  "style-src " + integrity(css),
  "script-src " + integrity(script),
].join("; ");
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Noticias con contexto</title><style>${css}</style></head><body><div id="root"></div><script type="module">${script}</script></body></html>`;
const destination = new URL(".kept/", root);
await mkdir(destination, { recursive: true });
await writeFile(new URL("Noticias.html", destination), html);
if (process.argv.includes("--dist")) {
  await writeFile(new URL("dist/Noticias.html", root), html);
}
