import { downloadJson } from "../downloadJson";
import { z } from "zod";
import { itemId, type Item } from "../catalog";
import { guideIds } from "@shortpoet/question-guides";

const storageKey = "reader-collections";
export const maxNameLength = 64;
export const maxSelectionItems = 150;
const unique = (values: string[]) => new Set(values).size === values.length;
const selection = z
  .strictObject({
    version: z.literal(1),
    items: z.array(itemId).max(maxSelectionItems).refine(unique),
    guides: z.array(z.enum(guideIds)).max(guideIds.length).refine(unique),
  })
  .refine((value) => value.items.length + value.guides.length > 0);
export type Selection = z.infer<typeof selection>;
const collection = z.strictObject({
  name: z.string().trim().min(1).max(maxNameLength),
  selection,
});
export type Collection = z.infer<typeof collection>;
const library = z
  .array(collection)
  .refine((rows) => unique(rows.map((row) => row.name)));

export function loadCollections(): Collection[] | null {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw === null ? [] : library.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

const libraryChange = "collectionchange";
export function observeCollections(invalidate: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === storageKey) invalidate();
  }
  window.addEventListener(libraryChange, invalidate);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(libraryChange, invalidate);
    window.removeEventListener("storage", onStorage);
  };
}

export function saveCollections(previous: Collection[], next: Collection[]) {
  const current = loadCollections();
  if (JSON.stringify(current) !== JSON.stringify(previous)) return "changed";
  try {
    localStorage.setItem(storageKey, JSON.stringify(library.parse(next)));
    window.dispatchEvent(new Event(libraryChange));
    return "saved";
  } catch {
    return "failed";
  }
}

function available(data: Selection, catalog: Item[]) {
  return data.items.every((id) => catalog.some((item) => item.id === id));
}

export async function importSelection(file: File, catalog: Item[]) {
  if (file.size > 32_768) return null;
  try {
    const data = selection.parse(JSON.parse(await file.text()));
    return available(data, catalog) ? data : null;
  } catch {
    return null;
  }
}

export function previewSelection(data: Selection, catalog: Item[]) {
  if (!available(data, catalog)) return null;
  const ids = selection.parse({
    version: 1,
    items: data.items,
    guides: data.guides,
  });
  return JSON.stringify(ids, null, 2);
}

export function downloadSelection(preview: string) {
  downloadJson(preview, "coleccion.json");
}
