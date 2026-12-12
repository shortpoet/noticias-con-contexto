declare const EMBEDDED_EDITION: {
  catalog: unknown;
  news: unknown;
  images: Record<string, string>;
};
export const standalone = import.meta.env.MODE === "portable";
export function imageSource(path: string) {
  if (!standalone) return path;
  const source = EMBEDDED_EDITION.images[path];
  if (!source) throw new Error("Missing local illustration");
  return source;
}
export function includedEdition() {
  return EMBEDDED_EDITION;
}
