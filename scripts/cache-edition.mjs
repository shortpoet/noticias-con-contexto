import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { relative, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { edition } from "../src/catalog.ts";

const output = new URL("../dist/", import.meta.url);
const files = await readdir(output, { recursive: true, withFileTypes: true });
const assets = files
  .filter(
    (file) =>
      file.isFile() &&
      ![".assetsignore", "_headers", "sw.js", "Noticias.html"].includes(
        file.name,
      ),
  )
  .map(
    (file) =>
      "/" +
      relative(fileURLToPath(output), join(file.parentPath, file.name))
        .split(sep)
        .join("/"),
  )
  .sort();
const template = await readFile(
  new URL("./edition-worker.js", import.meta.url),
  "utf8",
);
const { items } = edition.parse(
  JSON.parse(await readFile(new URL("catalog.json", output), "utf8")),
);
for (const item of items) {
  if (!assets.includes("/art/" + item.id + ".svg"))
    throw new Error("Missing illustration for " + item.id);
}
const integrity = {};
for (const path of assets) {
  const bytes = await readFile(new URL("." + path, output));
  const canonicalPath = path === "/index.html" ? "/" : path;
  integrity[canonicalPath] =
    "sha256-" + createHash("sha256").update(bytes).digest("base64");
}
const manifest = JSON.stringify(integrity);
const revision = createHash("sha256")
  .update(template)
  .update(manifest)
  .digest("hex");
await writeFile(
  new URL("sw.js", output),
  template
    .replace("EDITION_VERSION", revision)
    .replace("ASSET_INTEGRITY", manifest),
);
