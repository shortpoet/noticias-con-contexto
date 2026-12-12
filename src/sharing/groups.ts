import { z } from "zod";
import {
  decryptFrom,
  encryptFor,
  fingerprint,
  verifyContact,
  type Contact,
  type UnlockedIdentity,
} from "@shortpoet/contact-verification";

type Role = "owner" | "editor" | "reader";
type MemberKey = {
  userId: string;
  publicKey: string | null;
  fingerprint: string | null;
};
type Session = MemberKey & { groups: { id: string; role: Role }[] };
type SharedCollection = {
  id: string;
  version: number;
  ciphertext: string;
  senderId: string;
};
export type Group = {
  id: string;
  revision: number;
  members: (MemberKey & { role: Role })[];
  collections: SharedCollection[];
};

export interface SharingAccount {
  subscribe(invalidate: () => void): () => void;
  session(): Promise<Session | null>;
  setPublicKey(publicKey: string): Promise<void>;
  group(id: string): Promise<Group>;
  save(
    group: Group,
    id: string,
    version: number,
    ciphertext: string,
  ): Promise<SharedCollection>;
}

export async function checkedKey(member: MemberKey) {
  if (!member.publicKey || !member.fingerprint) throw new Error("Missing key");
  const actual = await fingerprint(member.publicKey);
  if (actual !== member.fingerprint.toLowerCase())
    throw new Error("Inconsistent public key");
  return { publicKey: member.publicKey, fingerprint: actual };
}

export interface Roster {
  userId: string;
  group: Group;
  members: (MemberKey & { role: Role; pin: Contact | null })[];
}

export async function loadRoster(
  account: SharingAccount,
  groupId: string,
  userId: string,
  identity: UnlockedIdentity,
): Promise<Roster> {
  const group = await account.group(groupId);
  if (
    group.id !== groupId ||
    !group.members.some((member) => member.userId === userId)
  )
    throw new Error("Membership changed");
  const members = await Promise.all(
    group.members.map(async (member) => {
      if (
        member.userId !== userId &&
        member.publicKey === null &&
        member.fingerprint === null
      )
        return { ...member, pin: null };
      const key = await checkedKey(member);
      const confirmed =
        member.userId === userId
          ? identity.fingerprint
          : localStorage.getItem(pinKey(member.userId));
      const pin =
        confirmed === null
          ? null
          : await verifyContact(key.publicKey, confirmed);
      return { userId: member.userId, role: member.role, ...key, pin };
    }),
  );
  return { userId, group, members };
}

function pinKey(userId: string) {
  return "reader-group-pin:" + userId;
}

export async function pinMember(
  member: Roster["members"][number],
  confirmation: string,
) {
  const key = await checkedKey(member);
  const pin = await verifyContact(key.publicKey, confirmation);
  const previous = localStorage.getItem(pinKey(member.userId));
  if (previous !== null && previous !== pin.fingerprint)
    throw new Error("Member key changed");
  localStorage.setItem(pinKey(member.userId), pin.fingerprint);
}

const payload = z.strictObject({
  groupId: z.string(),
  id: z.string(),
  version: z.number().int(),
  senderId: z.string(),
  selection: z.string(),
});

export async function publish(
  account: SharingAccount,
  roster: Roster,
  identity: UnlockedIdentity,
  selection: string,
  checkSelection: () => void,
) {
  const { userId, group, members } = roster;
  const author = members.find((member) => member.userId === userId);
  if (
    !author ||
    author.role === "reader" ||
    author.pin?.fingerprint !== identity.fingerprint
  )
    throw new Error("Cannot write");
  const recipients = members.map(({ pin }) => {
    if (!pin) throw new Error("Unconfirmed recipient");
    return pin;
  });
  const id = crypto.randomUUID();
  const body = JSON.stringify({
    groupId: group.id,
    id,
    version: 1,
    senderId: userId,
    selection,
  });
  const ciphertext = await encryptFor(body, identity, recipients);
  const current = await account.session();
  if (
    !current ||
    current.userId !== userId ||
    (await checkedKey(current)).fingerprint !== identity.fingerprint
  )
    throw new Error("Account changed");
  checkSelection();
  const stored = await account.save(group, id, 0, ciphertext);
  if (stored.id !== id || stored.senderId !== userId || stored.version !== 1)
    throw new Error("Unexpected saved collection");
}

export async function readShared(
  roster: Roster,
  identity: UnlockedIdentity,
  entry: SharedCollection,
) {
  const sender = roster.members.find(
    (member) => member.userId === entry.senderId,
  );
  if (!sender?.pin) throw new Error("Unknown sender");
  const text = await decryptFrom(entry.ciphertext, identity, sender.pin);
  const data = payload.parse(JSON.parse(text));
  if (
    data.groupId !== roster.group.id ||
    data.id !== entry.id ||
    data.version !== entry.version ||
    data.senderId !== entry.senderId
  ) {
    throw new Error("Collection details changed");
  }
  return data.selection;
}
