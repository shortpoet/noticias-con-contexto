import {
  readKeys,
  readMessage,
  PublicKeyEncryptedSessionKeyPacket,
  SymEncryptedIntegrityProtectedDataPacket,
} from "openpgp";
import { readToEnd } from "@openpgp/web-stream-tools";
import { Rejection } from "./http";

const strict = {
  ignoreUnsupportedPackets: false,
  ignoreMalformedPackets: false,
};
export async function publicMaterial(armoredKey: string) {
  try {
    const keys = await readKeys({ armoredKeys: armoredKey, config: strict });
    const [key] = keys;
    if (keys.length !== 1 || !key || key.isPrivate()) throw new Rejection(400);
    await key.verifyPrimaryKey();
    await key.getSigningKey();
    const encryption = await key.getEncryptionKey();
    if (encryption.getFingerprint().length !== 64) throw new Rejection(400);
    return {
      publicKey: key.toPublic().armor(),
      fingerprint: key.getFingerprint(),
      encryptionId: encryption.getFingerprint(),
    };
  } catch {
    throw new Rejection(400);
  }
}

function recipientFingerprint(packet: unknown) {
  if (
    !(packet instanceof PublicKeyEncryptedSessionKeyPacket) ||
    !("publicKeyFingerprint" in packet) ||
    !(packet.publicKeyFingerprint instanceof Uint8Array) ||
    packet.publicKeyFingerprint.length !== 32
  )
    throw new Rejection(400);
  return Array.from(packet.publicKeyFingerprint, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function encryptedMessage(
  armoredMessage: string,
  recipients: (string | null)[],
) {
  if (
    !recipients.length ||
    recipients.includes(null) ||
    new Set(recipients).size !== recipients.length
  )
    throw new Rejection(409);
  try {
    const message = await readMessage({ armoredMessage, config: strict });
    const packets = message.packets;
    const last = packets.at(-1);
    if (
      !(last instanceof SymEncryptedIntegrityProtectedDataPacket) ||
      packets.length !== recipients.length + 1
    )
      throw new Rejection(400);
    const actual = packets.slice(0, -1).map(recipientFingerprint).sort();
    const expected = recipients.toSorted();
    if (actual.some((id, i) => id !== expected[i])) throw new Rejection(409);
    return await readToEnd(message.armor());
  } catch (error) {
    if (error instanceof Rejection) throw error;
    throw new Rejection(400);
  }
}
