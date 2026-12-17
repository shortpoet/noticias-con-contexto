import { useState } from "react";
import { type ExchangeProps, FingerprintCheck, useOperation } from "./controls";
import {
  checkedKey,
  isOwnGroupMessage,
  loadRoster,
  pinMember,
  publishSharedCollection,
  readSharedCollection,
  senderPin,
  type Roster,
  type SharedCollection,
  type SharingAccount,
} from "./groups";

type GroupProps = ExchangeProps & {
  account: SharingAccount;
  isCurrent: () => boolean;
  clearGroupPreview: () => void;
};

type Publication =
  | "sending"
  | "sent"
  | "failed"
  | "replacementFailed"
  | "publishingKey"
  | "keyFailed"
  | null;

export function GroupExchange({
  generation,
  ...props
}: GroupProps & { generation: number }) {
  const [publication, setPublication] = useState<Publication>(null);
  return (
    <GroupControls
      key={generation}
      {...props}
      publication={publication}
      setPublication={setPublication}
    />
  );
}

function GroupControls({
  es,
  identity,
  preview,
  checkSelection,
  review,
  account,
  isCurrent,
  publication,
  setPublication,
  clearGroupPreview,
}: GroupProps & {
  publication: Publication;
  setPublication: (value: Publication) => void;
}) {
  const { busy, error, run } = useOperation();
  const [session, setSession] =
    useState<Awaited<ReturnType<SharingAccount["session"]>>>(null);
  const [roster, setRoster] = useState<Roster | null>(null);
  const [reviewed, setReviewed] = useState<SharedCollection | null>(null);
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
  }
  async function connect() {
    setSession(null);
    clearGroup();
    if (publication !== "keyFailed") setPublication(null);
    const current = await account.session();
    if (!current) throw new Error("Signed out");
    if (
      current.publicKey !== null &&
      (await checkedKey(current)).fingerprint !== identity.fingerprint
    )
      throw new Error("Own key changed");
    setSession(current);
    if (isCurrent()) setPublication(null);
  }
  async function load(id: string) {
    clearGroup();
    setPublication(null);
    if (!session) throw new Error("Missing account");
    setRoster(await loadRoster(account, id, session.userId, identity));
  }
  async function publishKey(userId: string) {
    setPublication("publishingKey");
    try {
      const current = await account.session();
      if (!current || current.userId !== userId || current.publicKey !== null)
        throw new Error("Account changed");
      await account.setPublicKey(identity.publicKey);
      setPublication(null);
    } catch {
      setPublication("keyFailed");
    }
  }
  async function send(previous: SharedCollection | null) {
    clearGroup();
    setPublication("sending");
    try {
      if (!roster || !preview) throw new Error("Review a collection first");
      await publishSharedCollection(
        account,
        roster,
        identity,
        preview,
        checkSelection,
        previous,
      );
      setPublication("sent");
    } catch {
      setPublication(previous ? "replacementFailed" : "failed");
    }
  }
  function open(entry: SharedCollection) {
    return run(
      async () => {
        setReviewed(null);
        if (!roster) throw new Error("Missing group");
        const pin = senderPin(roster, entry);
        if (!pin) throw new Error("Sender unverified");
        await review(
          () => readSharedCollection(account, roster, identity, entry),
          pin,
        );
        if (isOwnGroupMessage(roster, entry)) setReviewed(entry);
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
  const pending = publication === "sending" || publication === "publishingKey";
  return (
    <fieldset disabled={busy || pending}>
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
                onClick={() => void publishKey(session.userId)}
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
      {publication === "publishingKey" && (
        <p role="status">
          {es ? "Publicando la clave pública…" : "Publishing public key…"}
        </p>
      )}
      {publication === "sending" && (
        <p role="status">
          {es ? "Enviando colección cifrada…" : "Sending encrypted collection…"}
        </p>
      )}
      {publication === "sent" && (
        <p role="status">
          {es ? "Colección cifrada enviada." : "Encrypted collection sent."}
        </p>
      )}
      {publication === "failed" && <p role="alert">{failed}</p>}
      {publication === "replacementFailed" && (
        <p role="alert">{replacementFailed}</p>
      )}
      {publication === "keyFailed" && (
        <p role="alert">
          {es
            ? "No se pudo publicar la clave. Vuelve a consultar tu cuenta."
            : "Could not publish the key. Check your account again."}
        </p>
      )}
      {error && (publication === null || publication === "keyFailed") && (
        <p role="alert">{error}</p>
      )}
    </fieldset>
  );
}
