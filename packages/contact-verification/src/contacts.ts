import {
  createMessage,
  decrypt,
  decryptKey,
  encrypt,
  generateKey,
  readKeys,
  readMessage,
  readPrivateKey,
  type PrivateKey,
  type PublicKey,
} from "openpgp";

const config = {
  ignoreUnsupportedPackets: false,
  ignoreMalformedPackets: false,
  v6Keys: true,
  aeadProtect: true,
  maxDecompressedMessageSize: 65536,
};
export const minimumPassphraseLength = 16;

export interface ProtectedIdentity {
  readonly privateKey: string;
  readonly publicKey: string;
  readonly fingerprint: string;
}

export interface Contact {
  readonly publicKey: string;
  readonly fingerprint: string;
}

export interface UnlockedIdentity extends Contact {
  readonly self: Contact;
}

// Keep private material out of serialized handles and require verified contacts at runtime.
const secrets = new WeakMap<UnlockedIdentity, PrivateKey>();
const verified = new WeakMap<Contact, PublicKey>();

async function parsePublic(publicKey: string) {
  const keys = await readKeys({ armoredKeys: publicKey, config });
  const [key] = keys;
  if (!key || keys.length !== 1 || key.isPrivate())
    throw new Error("Expected one public key");
  await key.verifyPrimaryKey();
  await key.getEncryptionKey();
  await key.getSigningKey();
  return key.toPublic();
}

export async function fingerprint(publicKey: string) {
  return (await parsePublic(publicKey)).getFingerprint();
}

export async function verifyContact(
  publicKey: string,
  confirmedFingerprint: string,
): Promise<Contact> {
  const key = await parsePublic(publicKey);
  const fingerprint = key.getFingerprint();
  if (fingerprint !== confirmedFingerprint.replace(/\s/g, "").toLowerCase()) {
    throw new Error("Contact fingerprint changed or unconfirmed");
  }
  const contact = Object.freeze({ publicKey: key.armor(), fingerprint });
  verified.set(contact, key);
  return contact;
}

export async function generateIdentity(
  passphrase: string,
): Promise<ProtectedIdentity> {
  if (passphrase.trim().length < minimumPassphraseLength)
    throw new Error("A long passphrase is required");
  const { publicKey, privateKey } = await generateKey({
    type: "curve25519",
    userIDs: [{ name: "Contact" }],
    passphrase,
    config,
  });
  return { publicKey, privateKey, fingerprint: await fingerprint(publicKey) };
}

export async function unlock(
  privateKey: string,
  passphrase: string,
): Promise<UnlockedIdentity> {
  const protectedKey = await readPrivateKey({ armoredKey: privateKey });
  if (protectedKey.isDecrypted() || !passphrase)
    throw new Error("Expected a protected key and passphrase");
  const key = await decryptKey({ privateKey: protectedKey, passphrase });
  const self = await verifyContact(
    key.toPublic().armor(),
    key.getFingerprint(),
  );
  const identity = Object.freeze({ ...self, self });
  secrets.set(identity, key);
  return identity;
}

function secret(identity: UnlockedIdentity) {
  const key = secrets.get(identity);
  if (!key) throw new Error("Identity locked");
  return key;
}

function trusted(contact: Contact) {
  const key = verified.get(contact);
  if (!key) throw new Error("Unverified contact");
  return key;
}

export async function encryptFor(
  plaintext: string,
  sender: UnlockedIdentity,
  recipients: readonly Contact[],
): Promise<string> {
  if (!recipients.length) throw new Error("No recipients");
  return encrypt({
    message: await createMessage({
      binary: new TextEncoder().encode(plaintext),
    }),
    signingKeys: secret(sender),
    encryptionKeys: recipients.map(trusted),
    config,
  });
}

export async function decryptFrom(
  ciphertext: string,
  recipient: UnlockedIdentity,
  sender: Contact,
): Promise<string> {
  const verificationKeys = trusted(sender);
  const message = await readMessage({ armoredMessage: ciphertext, config });
  const result = await decrypt({
    message,
    decryptionKeys: secret(recipient),
    verificationKeys,
    expectSigned: true,
    format: "binary",
    config,
  });
  const [signature] = result.signatures;
  if (!signature || result.signatures.length !== 1)
    throw new Error("Expected one signature");
  await signature.verified;
  return new TextDecoder("utf-8", { fatal: true }).decode(result.data);
}
