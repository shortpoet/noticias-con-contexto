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
export type SharedCollection = {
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
  sessionRevision(): number;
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
  version: z.int().positive(),
  senderId: z.string(),
  selection: z.string(),
});

export function senderPin(roster: Roster, entry: SharedCollection) {
  return roster.members.find((member) => member.userId === entry.senderId)?.pin;
}

export function isOwnGroupMessage(roster: Roster, entry: SharedCollection) {
  return entry.senderId === roster.userId;
}

function sameCollection(stored: SharedCollection, expected: SharedCollection) {
  return (
    stored.id === expected.id &&
    stored.version === expected.version &&
    stored.senderId === expected.senderId &&
    stored.ciphertext === expected.ciphertext
  );
}

export async function publishSharedCollection(
  account: SharingAccount,
  roster: Roster,
  identity: UnlockedIdentity,
  selection: string,
  checkSelection: () => void,
  previous: SharedCollection | null,
) {
  const { userId, group, members } = roster;
  const revision = account.sessionRevision();
  const author = members.find((member) => member.userId === userId);
  if (
    !author ||
    author.role === "reader" ||
    author.pin?.fingerprint !== identity.fingerprint
  )
    throw new Error("Cannot write");
  if (previous && !group.collections.includes(previous))
    throw new Error("Collection not in reviewed group");
  if (previous && !isOwnGroupMessage(roster, previous))
    throw new Error("Only the sender can replace a message in this group");
  const recipients = members.map(({ pin }) => {
    if (!pin) throw new Error("Unconfirmed recipient");
    return pin;
  });
  const id = previous ? previous.id : crypto.randomUUID();
  const expectedVersion = previous ? previous.version : 0;
  const version = expectedVersion + 1;
  const body = JSON.stringify({
    groupId: group.id,
    id,
    version,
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
  if (account.sessionRevision() !== revision)
    throw new Error("Session changed");
  checkSelection();
  const stored = await account.save(group, id, expectedVersion, ciphertext);
  if (!sameCollection(stored, { id, version, senderId: userId, ciphertext }))
    throw new Error("Unexpected saved collection");
}

export async function readSharedCollection(
  account: SharingAccount,
  roster: Roster,
  identity: UnlockedIdentity,
  entry: SharedCollection,
) {
  const pin = senderPin(roster, entry);
  if (!pin) throw new Error("Unknown sender");
  const text = await decryptFrom(entry.ciphertext, identity, pin);
  const data = payload.parse(JSON.parse(text));
  const current = await account.group(roster.group.id);
  const stored = current.collections.find((row) => row.id === entry.id);
  if (
    current.id !== roster.group.id ||
    current.revision !== roster.group.revision ||
    !stored ||
    !sameCollection(stored, entry)
  )
    throw new Error("Refresh the group before opening this collection");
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
