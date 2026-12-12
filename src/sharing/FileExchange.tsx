import { useState } from "react";
import { z } from "zod";
import {
  decryptFrom,
  encryptFor,
  fingerprint,
  verifyContact,
  type Contact,
} from "@shortpoet/contact-verification";
import {
  ArmorFile,
  FingerprintCheck,
  downloadArmor,
  useOperation,
  type ExchangeProps,
} from "./controls";

const pinPrefix = "reader-file-pin:";
const savedContact = z.strictObject({
  publicKey: z.string(),
  fingerprint: z.string(),
});

export function FileExchange({
  es,
  identity,
  preview,
  review,
  checkSelection,
}: ExchangeProps) {
  const [name, setName] = useState("");
  const [candidate, setCandidate] = useState<Contact | null>(null);
  const [contact, setContact] = useState<Contact | null>(null);
  const { busy, error, run } = useOperation();
  const pin = pinPrefix + name.trim().normalize().toLowerCase();
  const mismatch = es
    ? "Huella incorrecta o clave cambiada. No se ha sustituido el contacto."
    : "Wrong fingerprint or changed key. Contact was not replaced.";

  async function inspect(file: File) {
    if (file.size > 32768) throw new Error("Key too large");
    const publicKey = await file.text();
    const actual = await fingerprint(publicKey);
    const stored = localStorage.getItem(pin);
    if (stored !== null) {
      const previous = savedContact.parse(JSON.parse(stored));
      setContact(await verifyContact(publicKey, previous.fingerprint));
    } else setCandidate({ publicKey, fingerprint: actual });
  }
  async function remember(input: string) {
    if (!candidate) return;
    const verified = await verifyContact(candidate.publicKey, input);
    const stored = localStorage.getItem(pin);
    if (
      stored !== null &&
      savedContact.parse(JSON.parse(stored)).fingerprint !==
        verified.fingerprint
    )
      throw new Error("Contact changed");
    localStorage.setItem(pin, JSON.stringify(verified));
    setContact(verified);
    setCandidate(null);
  }
  return (
    <fieldset disabled={busy}>
      <legend>{es ? "Por archivo" : "By file"}</legend>
      <button
        className="secondary"
        onClick={() => downloadArmor(identity.publicKey, "contacto.asc")}
      >
        {es ? "Descargar mi clave pública" : "Download my public key"}
      </button>
      <label>
        {es ? "Nombre local del contacto" : "Local contact name"}
        <input
          maxLength={64}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setCandidate(null);
            setContact(null);
          }}
        />
      </label>
      {name.trim() && (
        <>
          <ArmorFile
            title={es ? "Abrir clave pública" : "Open public key"}
            read={(file) => {
              setContact(null);
              setCandidate(null);
              void run(() => inspect(file), mismatch);
            }}
          />
          <button
            className="secondary"
            onClick={() =>
              void run(
                async () => {
                  setCandidate(null);
                  setContact(null);
                  const stored = localStorage.getItem(pin);
                  if (stored === null) throw new Error("Unknown contact");
                  const saved = savedContact.parse(JSON.parse(stored));
                  setContact(
                    await verifyContact(saved.publicKey, saved.fingerprint),
                  );
                },
                es
                  ? "No se pudo abrir ese contacto."
                  : "Unable to open this contact.",
              )
            }
          >
            {es ? "Usar contacto guardado" : "Use saved contact"}
          </button>
        </>
      )}
      {candidate && (
        <FingerprintCheck
          es={es}
          value={candidate.fingerprint}
          confirm={(input) => void run(() => remember(input), mismatch)}
        />
      )}
      {contact && (
        <>
          <p>
            {es ? "Contacto confirmado" : "Confirmed contact"} · {name}
          </p>
          <code>{contact.fingerprint}</code>
          <button
            className="primary"
            disabled={!preview}
            onClick={() =>
              void run(
                async () => {
                  const ciphertext = await encryptFor(preview, identity, [
                    contact,
                  ]);
                  checkSelection();
                  downloadArmor(ciphertext, "coleccion.asc");
                },
                es ? "No se pudo cifrar." : "Encryption failed.",
              )
            }
          >
            {es ? "Cifrar y descargar para" : "Encrypt and download for"} {name}
          </button>
          <ArmorFile
            title={(es ? "Descifrar archivo de " : "Decrypt file from ") + name}
            read={(file) =>
              void run(
                async () => {
                  await review(async () => {
                    if (file.size > 200000) throw new Error("File too large");
                    return decryptFrom(await file.text(), identity, contact);
                  }, contact);
                },
                es
                  ? "Comprueba el archivo, el remitente, la clave y la edición."
                  : "Check the file, sender, key and edition.",
              )
            }
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
