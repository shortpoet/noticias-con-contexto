import {
  decryptFrom,
  encryptFor,
  generateIdentity,
  unlock,
  verifyContact,
} from "@shortpoet/contact-verification";
import {
  composePrompt,
  guideIds,
  templates,
  type Language,
} from "@shortpoet/question-guides";
const languages: Language[] = ["es", "en"];
for (const lang of languages) {
  for (const id of guideIds) {
    const result = composePrompt(id, lang, "  QUESTION ", " EXCERPT ");
    const heading =
      lang === "es" ? "Fragmento del documento" : "Document excerpt";
    if (
      !result.startsWith(templates[id][lang].instructions) ||
      !result.endsWith(`QUESTION\n\n${heading}\nEXCERPT`)
    ) {
      throw new Error("Unexpected guide output for " + id + " in " + lang);
    }
  }
}
async function rejected(operation: Promise<unknown>) {
  try {
    await operation;
  } catch {
    return;
  }
  throw new Error("Unexpected acceptance");
}
async function provision() {
  const phrase = "synthetic packed consumer test only";
  const identity = await generateIdentity(phrase);
  const unlocked = await unlock(identity.privateKey, phrase);
  const contact = await verifyContact(identity.publicKey, identity.fingerprint);
  return { unlocked, contact };
}
const [alice, bob, carol] = await Promise.all([
  provision(),
  provision(),
  provision(),
]);
const text = "Selección de prueba";
const encrypted = await encryptFor(text, alice.unlocked, [
  bob.contact,
  carol.contact,
]);
for (const reader of [bob, carol]) {
  if ((await decryptFrom(encrypted, reader.unlocked, alice.contact)) !== text)
    throw new Error("Round trip failed");
}
await rejected(decryptFrom(encrypted, alice.unlocked, alice.contact));
await rejected(decryptFrom(encrypted, bob.unlocked, carol.contact));
await rejected(decryptFrom(encrypted, bob.unlocked, { ...alice.contact }));
await rejected(verifyContact(carol.contact.publicKey, bob.contact.fingerprint));
const index = encrypted.lastIndexOf("-----END") - 16;
const tampered =
  encrypted.slice(0, index) +
  (encrypted[index] === "A" ? "B" : "A") +
  encrypted.slice(index + 1);
await rejected(decryptFrom(tampered, bob.unlocked, alice.contact));
const next = await encryptFor(text, alice.unlocked, [bob.contact]);
if ((await decryptFrom(next, bob.unlocked, alice.contact)) !== text)
  throw new Error("Remaining recipient lost access");
await rejected(decryptFrom(next, carol.unlocked, alice.contact));
