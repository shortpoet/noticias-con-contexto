import { readFile, writeFile, rename, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { headlines, publishers } from "../src/catalog.ts";
import { updateHeadlines } from "./feed.mjs";

async function download([source, { feed }]) {
  const response = await fetch(feed, {
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(source + " returned HTTP " + response.status);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 8 * 1024 * 1024) throw new Error(source + " feed too large");
    chunks.push(chunk);
  }
  return [source, Buffer.concat(chunks).toString("utf8")];
}

const file = new URL("../public/headlines.json", import.meta.url);
const temporary = new URL("." + randomUUID() + ".tmp", file);
const previous = headlines.parse(JSON.parse(await readFile(file, "utf8")));
const feeds = Object.fromEntries(
  await Promise.all(Object.entries(publishers).map(download)),
);
const next = updateHeadlines(previous.entries, feeds, new Date().toISOString());
try {
  await writeFile(temporary, JSON.stringify(next, null, 2) + "\n", {
    flag: "wx",
  });
  await rename(temporary, file);
} finally {
  await rm(temporary, { force: true });
}
console.log(
  JSON.stringify({
    refreshed: next.refreshed,
    newest: next.entries[0].published,
    added: next.entries.length - previous.entries.length,
    total: next.entries.length,
  }),
);
