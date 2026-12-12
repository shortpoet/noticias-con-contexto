import { z } from "zod";

export const role = z.enum(["owner", "editor", "reader"]);
export type Role = z.infer<typeof role>;
export const inviteRole = role.exclude(["owner"]);
const identity = z.object({
  userId: z.base64url(),
  publicKey: z.string().nullable(),
  fingerprint: z.string().nullable(),
});
export const membership = z.object({ id: z.uuid(), role });
export const session = identity.extend({ groups: z.array(membership) });
export type Session = z.infer<typeof session>;
export const sharedCollection = z.object({
  id: z.uuid(),
  version: z.int().positive(),
  ciphertext: z.string(),
  senderId: z.base64url(),
});
export type SharedCollection = z.infer<typeof sharedCollection>;
export const group = z.object({
  id: z.uuid(),
  revision: z.int().positive(),
  members: z.array(identity.extend({ role })),
  collections: z.array(sharedCollection),
});
export type Group = z.infer<typeof group>;
export const invitation = z.object({ token: z.base64url(), expires: z.int() });
export const groupRef = z.object({ id: z.uuid() });
