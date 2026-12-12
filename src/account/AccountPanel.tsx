import { useEffect, useState, useSyncExternalStore } from "react";
import {
  account,
  AccountError,
  type Group,
  type Session,
  type Role,
} from "./client";
import { role } from "./contracts";
import "./account.css";

const labels = {
  es: {
    title: "Cuenta y grupos",
    intro:
      "Leer y guardar en este dispositivo no requiere cuenta. La llave de acceso te permite entrar, pero no verifica a tus contactos.",
    register: "Crear cuenta",
    login: "Iniciar sesión",
    logout: "Cerrar sesión",
    create: "Crear grupo",
    join: "Unirme",
    invite: "Crear invitación",
    code: "Código de invitación",
    notice:
      "Cualquier persona con este código puede entrar una vez en los próximos 15 minutos. Envíalo por un canal privado.",
    roles: { owner: "Propietario", editor: "Editor", reader: "Lector" },
    remove: "Quitar",
    you: "Tú",
    group: "Grupo",
    refresh: "Actualizar",
    access: "Permiso",
    key: "Huella de la clave pública",
    pending: "Sin clave de intercambio",
    unavailable:
      "La cuenta necesita conexión al servicio. Puedes seguir leyendo.",
    failed:
      "No se pudo completar. Revisa la llave o el código y actualiza los permisos.",
    expired: "Vuelve a iniciar sesión.",
    confirm: "¿Cambiar el acceso de esta cuenta al grupo?",
    working: "Un momento…",
  },
  en: {
    title: "Account and groups",
    intro:
      "Read and save on this device without an account. Your passkey signs you in. Verify contacts separately.",
    register: "Create account",
    login: "Sign in",
    logout: "Sign out",
    create: "Create group",
    join: "Join",
    invite: "Create invitation",
    code: "Invitation code",
    notice:
      "Anyone with this code can join once in the next 15 minutes. Send it privately.",
    roles: { owner: "Owner", editor: "Editor", reader: "Reader" },
    remove: "Remove",
    you: "You",
    group: "Group",
    refresh: "Refresh",
    access: "Access",
    key: "Public key fingerprint",
    pending: "No sharing key",
    unavailable: "Account service unavailable. You can keep reading.",
    failed:
      "Could not complete this step. Check your passkey or code and refresh permissions.",
    expired: "Sign in again.",
    confirm: "Change this account’s group access?",
    working: "One moment…",
  },
};

export function AccountPanel({ lang }: { lang: "es" | "en" }) {
  const revision = useSyncExternalStore(
    account.subscribe,
    account.sessionRevision,
  );
  if (location.protocol === "file:") return null;
  return <AccountSession key={revision} lang={lang} />;
}

function AccountSession({ lang }: { lang: "es" | "en" }) {
  const t = labels[lang];
  const [session, setSession] = useState<Session | null>();
  const keyRevision = useSyncExternalStore(
    account.subscribe,
    account.keyRevision,
  );
  const [roster, setRoster] = useState<{
    group: Group;
    keyRevision: number;
  } | null>(null);
  const group = roster?.keyRevision === keyRevision ? roster.group : null;
  const staleGroupId = group ? undefined : roster?.group.id;
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [invite, setInvite] = useState("");
  const [permission, setPermission] = useState<"reader" | "editor">("reader");
  const mine = group?.members.find(
    (member) => member.userId === session?.userId,
  );
  const owners = group?.members.filter(
    (member) => member.role === "owner",
  ).length;
  async function loadAccount(id?: string) {
    setRoster(null);
    const current = await account.session();
    setSession(current);
    if (id && current?.groups.some((g) => g.id === id))
      setRoster({ group: await account.group(id), keyRevision });
  }
  function refreshGroups(id?: string) {
    account.invalidateGroups();
    return run(() => loadAccount(id));
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setInvite("");
    setError("");
    try {
      await action();
    } catch (reason) {
      if (reason instanceof AccountError && reason.status === 401) {
        setSession(null);
        setRoster(null);
        setError(t.expired);
      } else setError(reason instanceof TypeError ? t.unavailable : t.failed);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(() => loadAccount());
  }, []);
  useEffect(() => {
    if (staleGroupId && !busy) void run(() => loadAccount(staleGroupId));
  }, [staleGroupId, busy]);
  if (session === undefined && busy) return null;
  function changeRole(id: string, userId: string, next: Role | null) {
    if (window.confirm(t.confirm))
      void run(async () => {
        await account.member(id, userId, next);
        await loadAccount(id);
      });
  }
  return (
    <section className="reader-account" aria-busy={busy}>
      <h2>{t.title}</h2>
      <p>{t.intro}</p>
      <fieldset disabled={busy}>
        {session ? (
          <>
            <p>
              {t.you} · <code>{session.userId}</code>
            </p>
            <div className="choices">
              <button className="secondary" onClick={() => run(account.logout)}>
                {t.logout}
              </button>
              <button
                className="primary"
                onClick={() =>
                  run(async () => loadAccount((await account.create()).id))
                }
              >
                {t.create}
              </button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  const joined = await account.join(code.trim());
                  setCode("");
                  await loadAccount(joined.id);
                });
              }}
            >
              <label>
                {t.code}
                <input
                  value={code}
                  autoComplete="off"
                  spellCheck={false}
                  required
                  maxLength={64}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <button className="secondary">{t.join}</button>
            </form>
            <div className="choices">
              {session.groups.map((g) => (
                <button
                  key={g.id}
                  aria-pressed={g.id === group?.id}
                  onClick={() => refreshGroups(g.id)}
                >
                  {t.group} {g.id.slice(0, 8)} · {t.roles[g.role]}
                </button>
              ))}
            </div>
            {group && (
              <article>
                <h3>
                  {t.group} {group.id.slice(0, 8)}
                </h3>
                <ul>
                  {group.members.map((member) => {
                    const self = member === mine;
                    const last = member.role === "owner" && owners === 1;
                    return (
                      <li key={member.userId}>
                        <strong>
                          {self ? t.you + " · " : ""}
                          {t.roles[member.role]}
                        </strong>
                        <code>{member.userId}</code>
                        <p className="fine">
                          {member.fingerprint
                            ? t.key + " · " + member.fingerprint
                            : t.pending}
                        </p>
                        {mine?.role === "owner" && !last && (
                          <div className="choices">
                            <label>
                              {t.access}
                              <select
                                value={member.role}
                                onChange={(e) =>
                                  changeRole(
                                    group.id,
                                    member.userId,
                                    role.parse(e.target.value),
                                  )
                                }
                              >
                                {role.options.map((r) => (
                                  <option value={r} key={r}>
                                    {t.roles[r]}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              className="secondary"
                              onClick={() =>
                                changeRole(group.id, member.userId, null)
                              }
                            >
                              {t.remove}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {mine?.role === "owner" && (
                  <>
                    <div className="choices">
                      <label>
                        {t.access}
                        <select
                          value={permission}
                          onChange={(e) => {
                            setInvite("");
                            setPermission(
                              e.target.value === "editor" ? "editor" : "reader",
                            );
                          }}
                        >
                          <option value="reader">{t.roles.reader}</option>
                          <option value="editor">{t.roles.editor}</option>
                        </select>
                      </label>
                      <button
                        className="primary"
                        onClick={() =>
                          run(async () =>
                            setInvite(
                              (await account.invite(group.id, permission))
                                .token,
                            ),
                          )
                        }
                      >
                        {t.invite}
                      </button>
                    </div>
                    {invite && (
                      <div className="reflection">
                        <p>{t.notice}</p>
                        <code>{invite}</code>
                      </div>
                    )}
                  </>
                )}
              </article>
            )}
          </>
        ) : (
          <div className="choices">
            <button className="primary" onClick={() => run(account.login)}>
              {t.login}
            </button>
            <button className="secondary" onClick={() => run(account.register)}>
              {t.register}
            </button>
          </div>
        )}
        <button
          className="text-button"
          onClick={() => refreshGroups(group?.id)}
        >
          {t.refresh}
        </button>
      </fieldset>
      <p role="status">{busy ? t.working : error}</p>
    </section>
  );
}
