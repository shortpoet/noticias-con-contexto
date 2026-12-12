import { useState } from "react";
import { z } from "zod";
import { itemId, topics } from "./catalog";

const storageKey = "local-reader-profile";
const profileSchema = z.strictObject({
  version: z.literal(1),
  lang: z.enum(["es", "en"]),
  topics: z.array(z.enum(topics)).min(1).max(topics.length),
  size: z.enum(["normal", "large"]),
  saved: z.array(itemId).max(2000),
});
export type Profile = z.infer<typeof profileSchema>;
export const initialProfile: Profile = {
  version: 1,
  lang: "es",
  topics: [...topics],
  size: "normal",
  saved: [],
};

function loadProfile() {
  try {
    const raw = localStorage.getItem(storageKey);
    const profile =
      raw === null ? initialProfile : profileSchema.parse(JSON.parse(raw));
    return { profile, failed: false };
  } catch {
    return { profile: initialProfile, failed: true };
  }
}
export function useProfile() {
  const [state, setState] = useState(loadProfile);
  function update(changes: Partial<Profile>) {
    const profile = { ...state.profile, ...changes };
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile));
      setState({ profile, failed: false });
    } catch {
      setState({ profile, failed: true });
    }
  }
  return { ...state, update };
}
export async function readBackup(file: File) {
  if (file.size > 250000) throw new Error("Backup too large");
  return profileSchema.parse(JSON.parse(await file.text()));
}
export function saveBackup(profile: Profile) {
  const link = document.createElement("a");
  const data = new Blob([JSON.stringify(profile, null, 2)], {
    type: "application/json",
  });
  link.href = URL.createObjectURL(data);
  link.download = "noticias.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
