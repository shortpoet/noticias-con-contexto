import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { headline, headlines, publishers } from "../src/catalog.ts";

const xml = new XMLParser({
  parseTagValue: false,
  maxNestedTags: 32,
  isArray: (_, path) =>
    path === "rss.channel.item" || path === "rss.channel.item.category",
});
const rss = z.object({
  rss: z.object({
    channel: z.object({ item: z.array(z.unknown()).min(1) }),
  }),
});
const rssItem = z.object({
  title: z.string(),
  link: z.string(),
  pubDate: z.string(),
  category: z.array(z.string()),
  author: z.string().optional(),
  "dc:creator": z.string().optional(),
});
function topicFor(source, categories) {
  if (source === "SINC") {
    if (categories.includes("Tierra")) return "nature";
    if (categories.includes("Ciencia")) return "science";
    return null;
  }
  if (categories.includes("Anuncios")) return null;
  if (categories.includes("Cultura")) return "culture";
  if (categories.includes("Ambiente")) return "nature";
  return "world";
}

function fromRss(source, raw, index, refreshTime) {
  function skip(reason) {
    console.warn(`${source} RSS item ${index + 1} skipped: ${reason}`);
    return null;
  }
  const parsed = rssItem.safeParse(raw);
  if (!parsed.success) return skip(invalidFields(parsed.error));
  const row = parsed.data;
  const topic = topicFor(source, row.category);
  if (!topic || (source === "SINC" && row.author !== "SINC")) return null;
  const url = URL.parse(row.link);
  if (!url) return skip("invalid link");
  const published = Date.parse(row.pubDate);
  if (!Number.isFinite(published)) return skip("invalid publication date");
  if (published > refreshTime) return skip("publication date after refresh");
  url.hash = "";
  url.search = "";
  const id =
    "rss-" + createHash("sha256").update(url.href).digest("hex").slice(0, 32);
  const result = headline.safeParse({
    id,
    source,
    url: url.href,
    title: row.title,
    author: source === "SINC" ? row.author : row["dc:creator"],
    topic,
    published: new Date(published).toISOString(),
  });
  if (!result.success) return skip(invalidFields(result.error));
  return result.data;
}

function invalidFields(error) {
  const fields = error.issues.map((issue) => issue.path.join(".") || "item");
  return "invalid " + fields.join(", ");
}

function newest(a, b) {
  return b.published.localeCompare(a.published) || a.id.localeCompare(b.id);
}
export function parseFeed(source, input, refreshTime) {
  if (/<!DOCTYPE/i.test(input)) throw new Error("Unexpected RSS document type");
  const {
    rss: { channel },
  } = rss.parse(xml.parse(input, true));
  const rows = new Map();
  for (const [index, raw] of channel.item.entries()) {
    const item = fromRss(source, raw, index, refreshTime);
    if (item && !rows.has(item.id)) rows.set(item.id, item);
  }
  if (!rows.size) throw new Error("No usable headlines from " + source);
  return [...rows.values()].sort(newest);
}

export function updateHeadlines(previous, feeds, refreshed) {
  const entries = new Map(previous.map((item) => [item.id, item]));
  const refreshTime = Date.parse(refreshed);
  const results = Object.keys(publishers).map((source) => {
    const rows = parseFeed(source, feeds[source], refreshTime);
    const last = previous.find((item) => item.source === source);
    if (last && rows[0].published < last.published) {
      throw new Error("Older feed from " + source);
    }
    return rows;
  });
  // Balance sources even when one RSS channel offers far more entries.
  const perSource = Math.min(2, ...results.map((rows) => rows.length));
  for (const rows of results) {
    for (const item of rows.slice(0, perSource)) entries.set(item.id, item);
  }
  return headlines.parse({
    refreshed,
    entries: [...entries.values()].sort(newest),
  });
}
