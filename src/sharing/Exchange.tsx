import { useState } from "react";
import type { SharingProps as Props } from "./SharingPanel";
import {
  generateIdentity,
  minimumPassphraseLength,
  unlock,
  type Contact,
  type UnlockedIdentity,
} from "@shortpoet/contact-verification";
import {
  importSelection,
  loadCollections,
  previewSelection,
  saveCollections,
  type Collection,
  type Selection,
} from "../collections/storage";
import CollectionEditor from "../collections/CollectionEditor";
import { FileExchange } from "./FileExchange";
import { GroupExchange } from "./GroupExchange";
import { useOperation } from "./controls";
const keyName = "reader-encrypted-key";
function storedKey() {
  try {
    return localStorage.getItem(keyName);
  } catch {
    return undefined;
  }
}

function Exchange({
  lang,
  items,
  account,
  identity,
}: Props & { identity: UnlockedIdentity }) {
  const es = lang === "es";
  const [library, setLibrary] = useState<Collection[]>([]);
  const [preview, setPreview] = useState("");
  const [incoming, setIncoming] = useState<{
    selection: Selection;
    sender: Contact;
    library: Collection[];
  } | null>(null);
  const [error, setError] = useState(false);
  const failure = es
    ? "Revisa las colecciones y el espacio del navegador. Vuelve a cargar la página."
    : "Check collections and browser storage. Reload this page.";
  async function review(decrypt: () => Promise<string>, sender: Contact) {
    setIncoming(null);
    const text = await decrypt();
    const selection = await importSelection(
      new File([text], "coleccion.json"),
      items,
    );
    const current = loadCollections();
    if (!selection || !current) throw new Error("Invalid selection or storage");
    setIncoming({ selection, sender, library: current });
  }
  const exchange = { es, identity, preview, review };
  return (
    <>
      <button
        className="secondary"
        onClick={() => {
          const current = loadCollections();
          setPreview("");
          setError(!current);
          setLibrary(current || []);
        }}
      >
        {es ? "Buscar colecciones locales" : "Find local collections"}
      </button>
      {library.map((row) => (
        <button
          className="secondary"
          key={row.name}
          onClick={() => {
            const json = previewSelection(row.selection, items);
            setError(!json);
            setPreview(json ?? "");
          }}
        >
          {es ? "Revisar" : "Review"} · {row.name}
        </button>
      ))}
      {preview && (
        <div>
          <p>
            {es
              ? "Solo se enviarán estos identificadores. Pueden revelar tus intereses. No podrás retirar las copias."
              : "Only these IDs will be shared. They may reveal your interests. You cannot recall copies."}
          </p>
          <pre>{preview}</pre>
        </div>
      )}
      <FileExchange {...exchange} />
      {account && <GroupExchange {...exchange} account={account} />}
      {incoming && (
        <div className="received">
          <h3>{es ? "Firma comprobada" : "Signature verified"}</h3>
          <code>{incoming.sender.fingerprint}</code>
          <CollectionEditor
            key={JSON.stringify(incoming.selection)}
            lang={lang}
            state={{ kind: "import", selection: incoming.selection }}
            items={items}
            names={incoming.library.map((row) => row.name)}
            save={(row) => {
              if (
                saveCollections(incoming.library, [
                  row,
                  ...incoming.library,
                ]) === "saved"
              )
                location.reload();
              else setError(true);
            }}
          />
          <button className="secondary" onClick={() => setIncoming(null)}>
            {es ? "Descartar" : "Discard"}
          </button>
        </div>
      )}
      {error && <p role="alert">{failure}</p>}
    </>
  );
}

export default function KeyManager(props: Props) {
  const es = props.lang === "es";
  const [identity, setIdentity] = useState<UnlockedIdentity | null>(null);
  const [key, setKey] = useState(storedKey);
  const { busy, error, run } = useOperation();
  const passphraseLabel = es
    ? `Frase secreta · mínimo ${minimumPassphraseLength} caracteres`
    : `Secret passphrase · at least ${minimumPassphraseLength} characters`;
  const unavailable = es
    ? "Necesitas almacenamiento local y un navegador con criptografía segura."
    : "Local storage and a browser with secure cryptography are required.";
  async function open(phrase: string) {
    if (key === undefined || storedKey() !== key)
      throw new Error("Storage changed");
    let encrypted = key;
    if (encrypted === null) {
      const generated = await generateIdentity(phrase);
      if (storedKey() !== null) throw new Error("Key changed");
      encrypted = generated.privateKey;
      localStorage.setItem(keyName, encrypted);
      setKey(encrypted);
    }
    setIdentity(await unlock(encrypted, phrase));
  }
  return (
    <>
      <p>
        {es
          ? "La clave privada se guarda cifrada en este navegador. Si borras los datos o pierdes la frase, no podrás recuperar los envíos. Iniciar sesión no verifica a una persona."
          : "This browser stores an encrypted private key. Losing the passphrase or clearing data loses access to messages. Sign-in cannot verify a person."}
      </p>
      {key === undefined ? (
        <p role="alert">{unavailable}</p>
      ) : identity ? (
        <>
          <p>{es ? "Mi huella" : "My fingerprint"}</p>
          <code className="own-fingerprint">{identity.fingerprint}</code>
          <button className="secondary" onClick={() => setIdentity(null)}>
            {es ? "Bloquear" : "Lock"}
          </button>
          <Exchange {...props} identity={identity} />
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const phrase = new FormData(form).get("phrase");
            form.reset();
            if (typeof phrase === "string")
              void run(
                () => open(phrase),
                es
                  ? "Comprueba la frase y el almacenamiento local."
                  : "Check passphrase and local storage.",
              );
          }}
        >
          <label>
            {passphraseLabel}
            <input
              type="password"
              required
              name="phrase"
              minLength={minimumPassphraseLength}
              autoComplete="off"
              disabled={busy}
            />
          </label>
          <button className="primary" disabled={busy}>
            {key === null
              ? es
                ? "Crear mi clave"
                : "Create my key"
              : es
                ? "Desbloquear"
                : "Unlock"}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </>
  );
}
