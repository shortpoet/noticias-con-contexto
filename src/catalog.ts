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
export type Item = z.infer<typeof entry>;
export type Language = Item["language"];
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
export async function readEdition() {
  if (import.meta.env.MODE === "portable") {
    const { includedCatalog } = await import("./editionAssets");
    return edition.parse(includedCatalog()).items;
  }
  const response = await fetch("/catalog.json", { credentials: "omit" });
  if (!response.ok) throw new Error("Catalog unavailable");
  return edition.parse(await response.json()).items;
}
