import { useState } from "react";
import { type ExchangeProps, FingerprintCheck, useOperation } from "./controls";
import {
  checkedKey,
  loadRoster,
  pinMember,
  publish,
  readShared,
  senderPin,
  type Roster,
  type SharedCollection,
  type SharingAccount,
} from "./groups";

export function GroupExchange({
  es,
  identity,
  preview,
  checkSelection,
  review,
  account,
  onAccountChecked,
  clearGroupPreview,
}: ExchangeProps & {
  account: SharingAccount;
  onAccountChecked: () => void;
  clearGroupPreview: () => void;
}) {
  const { busy, error, run } = useOperation();
  const [session, setSession] =
    useState<Awaited<ReturnType<SharingAccount["session"]>>>(null);
  const [roster, setRoster] = useState<Roster | null>(null);
  const [reviewed, setReviewed] = useState<SharedCollection | null>(null);
  const [sent, setSent] = useState(false);
  const failed = es
    ? "Comprueba la sesión, los permisos y las claves. Si falta o cambia una clave, no compartas. Actualiza el grupo."
    : "Check sign-in, permissions and keys. Stop sharing if a key is missing or changed. Refresh the group.";
  const replacementFailed = es
    ? "No se pudo confirmar el reemplazo. Vuelve a abrir el grupo y revisa la versión actual y los destinatarios antes de intentarlo de nuevo."
    : "Could not confirm the replacement. Reopen the group and review the current version and recipients before trying again.";
  function clearGroup() {
    clearGroupPreview();
    setRoster(null);
    setReviewed(null);
    setSent(false);
  }
  async function connect() {
    setSession(null);
    clearGroup();
    const current = await account.session();
    if (!current) throw new Error("Signed out");
    if (
      current.publicKey !== null &&
      (await checkedKey(current)).fingerprint !== identity.fingerprint
    )
      throw new Error("Own key changed");
    setSession(current);
    onAccountChecked();
  }
  async function load(id: string) {
    clearGroup();
    if (!session) throw new Error("Missing account");
    setRoster(await loadRoster(account, id, session.userId, identity));
  }
  function send(previous: SharedCollection | null) {
    const failure = previous ? replacementFailed : failed;
    return run(async () => {
      clearGroup();
      if (!roster || !preview) throw new Error("Review a collection first");
      await publish(
        account,
        roster,
        identity,
        preview,
        checkSelection,
        previous,
      );
      setSent(true);
    }, failure);
  }
  function open(entry: SharedCollection) {
    return run(
      async () => {
        setReviewed(null);
        if (!roster) throw new Error("Missing group");
        const pin = senderPin(roster, entry);
        if (!pin) throw new Error("Sender unverified");
        await review(() => readShared(account, roster, identity, entry), pin);
        setReviewed(entry);
      },
      es
        ? "No se pudo verificar el envío actual. Vuelve a abrir el grupo."
        : "Could not verify the current message. Reopen the group.",
    );
  }
  const ready =
    roster &&
    roster.members.every((member) => member.pin) &&
    roster.members.some(
      (member) => member.userId === roster.userId && member.role !== "reader",
    );
  return (
    <fieldset disabled={busy}>
      <legend>{es ? "Por grupo" : "By group"}</legend>
      <button className="secondary" onClick={() => void run(connect, failed)}>
        {es ? "Consultar mi cuenta" : "Check my account"}
      </button>
      {session && (
        <>
          <p>
            {es ? "Mi cuenta" : "My account"} · {session.userId}
          </p>
          {session.publicKey === null ? (
            <>
              <p>
                {es
                  ? "Después de publicar, vuelve a consultar tu cuenta."
                  : "After publishing, check your account again."}
              </p>
              <button
                className="secondary"
                onClick={() =>
                  void run(async () => {
                    const current = await account.session();
                    if (
                      !current ||
                      current.userId !== session.userId ||
                      current.publicKey !== null
                    )
                      throw new Error("Account changed");
                    await account.setPublicKey(identity.publicKey);
                  }, failed)
                }
              >
                {es ? "Publicar mi clave pública" : "Publish my public key"}
              </button>
            </>
          ) : (
            session.groups.map((group) => (
              <button
                key={group.id}
                className="secondary"
                onClick={() => void run(() => load(group.id), failed)}
              >
                {es ? "Abrir grupo" : "Open group"} · {group.id}
              </button>
            ))
          )}
        </>
      )}
      {roster && (
        <>
          <p>
            {es ? "Recibirán una copia" : "Everyone receiving a copy"} ·{" "}
            {roster.group.id}
          </p>
          {roster.members.map((member) => (
            <div key={member.userId}>
              <p>
                {member.userId} · {member.role}
              </p>
              {member.fingerprint === null && (
                <p>
                  {es
                    ? "Falta publicar la clave. Puedes leer envíos anteriores."
                    : "Waiting for a key. You can read earlier messages."}
                </p>
              )}
              {member.fingerprint !== null &&
                (member.pin ? (
                  <code>{member.pin.fingerprint}</code>
                ) : (
                  <FingerprintCheck
                    es={es}
                    value={member.fingerprint}
                    confirm={(input) =>
                      void run(
                        async () => {
                          await pinMember(member, input);
                          await load(roster.group.id);
                        },
                        es ? "La huella no coincide." : "Fingerprint mismatch.",
                      )
                    }
                  />
                ))}
            </div>
          ))}
          {ready && (
            <button
              className="primary"
              disabled={!preview}
              onClick={() => void send(null)}
            >
              {es
                ? "Aprobar destinatarios y enviar cifrado"
                : "Approve recipients and send encrypted"}
            </button>
          )}
          {roster.group.collections.map((entry) => (
            <button
              className="secondary"
              key={entry.id}
              disabled={!senderPin(roster, entry)}
              onClick={() => void open(entry)}
            >
              {es ? "Abrir envío de" : "Open message from"} {entry.senderId} ·{" "}
              {entry.id} · v{entry.version}
            </button>
          ))}
          {ready && reviewed && preview && (
            <div>
              <p>
                {es
                  ? "La selección local reemplazará este envío para todo el grupo"
                  : "The local selection will replace this message for the whole group"}{" "}
                · {reviewed.id} · v{reviewed.version}
              </p>
              <button className="secondary" onClick={() => void send(reviewed)}>
                {es
                  ? "Aprobar destinatarios y reemplazar envío"
                  : "Approve recipients and replace message"}
              </button>
            </div>
          )}
        </>
      )}
      {sent && (
        <p role="status">
          {es ? "Colección cifrada enviada." : "Encrypted collection sent."}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
