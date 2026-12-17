import { z } from "zod";

const text = z.string().trim().min(1).max(2000);
const translation = z.strictObject({
  title: text,
  summary: text,
  context: text,
  question: text,
});
export const topics = ["science", "nature", "culture", "world"] as const;
export const topicNames = {
  science: { es: "Ciencia", en: "Science" },
  nature: { es: "Naturaleza", en: "Nature" },
  culture: { es: "Cultura", en: "Culture" },
  world: { es: "Mundo", en: "World" },
};
export const itemId = z.string().regex(/^[a-z0-9-]{1,60}$/);
const entry = z.strictObject({
  id: itemId,
  kind: z.enum(["story", "video"]),
  topic: z.enum(topics),
  source: text,
  url: z.url({ protocol: /^https$/ }).refine((value) => {
    const url = new URL(value);
    return !url.username && !url.password;
  }),
  language: z.enum(["es", "en"]),
  published: z.iso.date().nullable(),
  duration: text.nullable(),
  es: translation,
  en: translation,
});

export type Language = z.infer<typeof entry>["language"];
export const edition = z.strictObject({
  version: z.literal(1),
  items: z
    .array(entry)
    .min(1)
    .max(150)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
    ),
});

// Keep the RSS publisher’s Spanish title in both interfaces.
export const publishers = {
  SINC: {
    feed: "https://www.agenciasinc.es/feed/Noticias",
    license: "https://www.agenciasinc.es/Sobre-SINC/Licencia-CC",
    terms: "CC BY 4.0",
  },
  "Global Voices": {
    feed: "https://es.globalvoices.org/feed/",
    license: "https://es.globalvoices.org/about/pautas-de-republicacion/",
    terms: "CC BY 3.0",
  },
};
const credit = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[^<>]+$/);
export const headline = z
  .strictObject({
    id: itemId.regex(/^rss-[a-f0-9]{32}$/),
    title: text.max(400).regex(/^[^<>]+$/),
    source: z.enum(["SINC", "Global Voices"]),
    author: credit,
    url: entry.shape.url,
    published: z.iso.datetime(),
    topic: entry.shape.topic,
  })
  .refine(
    ({ source, url }) => {
      const article = new URL(url);
      return (
        article.origin === new URL(publishers[source].feed).origin &&
        !article.hash &&
        !article.search &&
        (source === "SINC"
          ? /^\/Noticias\/.+/.test(article.pathname)
          : /^\/\d{4}\/\d{2}\/\d{2}\/.+/.test(article.pathname))
      );
    },
    { path: ["url"] },
  );
export const headlines = z
  .strictObject({
    refreshed: z.iso.datetime(),
    entries: z.array(headline).min(1),
  })
  .refine(
    ({ entries, refreshed }) =>
      new Set(entries.map((row) => row.id)).size === entries.length &&
      new Set(entries.map((row) => row.url)).size === entries.length &&
      entries.every(
        (row) => Date.parse(row.published) <= Date.parse(refreshed),
      ),
  );

function newsItem(row: z.infer<typeof headline>) {
  const original = { title: row.title };
  return {
    ...row,
    kind: "headline" as const,
    language: "es" as const,
    duration: null,
    es: original,
    en: original,
  };
}
export type Item = z.infer<typeof entry> | ReturnType<typeof newsItem>;

async function readAsset(path: string) {
  const response = await fetch(path, { credentials: "omit" });
  if (!response.ok) throw new Error("Edition unavailable");
  return response.json();
}
async function assets() {
  if (import.meta.env.MODE === "portable") {
    const { includedEdition } = await import("./editionAssets");
    return includedEdition();
  }
  const [catalog, news] = await Promise.all([
    readAsset("/catalog.json"),
    readAsset("/headlines.json"),
  ]);
  return { catalog, news };
}
export async function readEdition() {
  const data = await assets();
  const archive = edition.parse(data.catalog);
  const news = headlines.parse(data.news);
  const items = [...archive.items, ...news.entries.map(newsItem)];
  return { items, refreshed: news.refreshed };
}
