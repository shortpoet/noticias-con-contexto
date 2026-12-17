import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { z } from "zod";
import {
  group,
  groupRef,
  invitation,
  session,
  sharedCollection,
  type Group,
  type Role,
} from "./contracts";

export type { Group, Role, Session, SharedCollection } from "./contracts";
export const accountChange = "accountchange";
const sessionChanges = new BroadcastChannel(accountChange);
let sessionRevision = 0;
let keyRevision = 0;
let service: "checking" | "available" | "missing" = "checking";
let observedUserId: string | null | undefined;

function invalidateGroups() {
  window.dispatchEvent(new Event(accountChange));
}

function invalidateSession() {
  observedUserId = undefined;
  sessionRevision++;
  invalidateGroups();
}

sessionChanges.onmessage = invalidateSession;

function sessionChanged() {
  invalidateSession();
  sessionChanges.postMessage(null);
}

const ceremony = z.object({ challenge: z.base64url(), timeout: z.number() });
const registration = ceremony.extend({
  rp: z.object({ id: z.string(), name: z.string() }),
  user: z.object({
    id: z.base64url(),
    name: z.string(),
    displayName: z.string(),
  }),
  pubKeyCredParams: z.array(
    z.object({ alg: z.number(), type: z.literal("public-key") }),
  ),
  authenticatorSelection: z.object({
    residentKey: z.literal("required"),
    requireResidentKey: z.literal(true),
    userVerification: z.literal("required"),
  }),
  attestation: z.literal("none"),
});
const authentication = ceremony.extend({
  rpId: z.string(),
  userVerification: z.literal("required"),
});

export class AccountError extends Error {
  constructor(readonly status: number) {
    super("Account request failed");
  }
}

async function request<T>(route: string, schema: z.ZodType<T>, data?: object) {
  const init: RequestInit = {
    cache: "no-store",
    mode: "same-origin",
    redirect: "error",
  };
  if (data) {
    init.method = "POST";
    init.headers = { "Content-Type": "application/json", "X-Reader": "1" };
    init.body = JSON.stringify(data);
  }
  const response = await fetch("/api/" + route, init);
  if (!response.ok) {
    if (response.status === 401 && observedUserId) sessionChanged();
    throw new AccountError(response.status);
  }
  return schema.parse(await response.json());
}
async function fetchSession() {
  try {
    const current = await request("session", session.nullable());
    service = "available";
    return current;
  } catch (reason) {
    if (
      service === "checking" &&
      reason instanceof AccountError &&
      reason.status === 404
    ) {
      service = "missing";
      invalidateGroups();
    }
    throw reason;
  }
}
async function readSession() {
  const revision = sessionRevision;
  const current = await fetchSession();
  if (revision !== sessionRevision) throw new Error("Session changed");
  const next = current ? current.userId : null;
  if (observedUserId !== undefined && observedUserId !== next) sessionChanged();
  observedUserId = next;
  return current;
}
async function changeSession(route: string, data: object) {
  await request(route, z.null(), data);
  sessionChanged();
}
async function change<T>(route: string, schema: z.ZodType<T>, data: object) {
  const result = await request(route, schema, data);
  invalidateGroups();
  return result;
}
function groupPath(id: string) {
  return "groups/" + z.uuid().parse(id);
}
export const account = {
  invalidateGroups,
  subscribe(invalidate: () => void) {
    window.addEventListener(accountChange, invalidate);
    return () => window.removeEventListener(accountChange, invalidate);
  },
  sessionRevision: () => sessionRevision,
  serviceMissing: () => service === "missing",
  keyRevision: () => keyRevision,
  session: readSession,
  async register() {
    const optionsJSON = await request("register/options", registration, {});
    const credential = await startRegistration({ optionsJSON });
    await changeSession("register/verify", credential);
  },
  async login() {
    const optionsJSON = await request("login/options", authentication, {});
    const credential = await startAuthentication({ optionsJSON });
    await changeSession("login/verify", credential);
  },
  logout: () => changeSession("logout", {}),
  setPublicKey: async (publicKey: string) => {
    try {
      await request("key", z.null(), { publicKey });
    } finally {
      keyRevision++;
      invalidateGroups();
    }
  },
  create: () => change("groups", groupRef, {}),
  group: (id: string) => request(groupPath(id), group),
  invite: (id: string, role: "reader" | "editor") =>
    request(groupPath(id) + "/invite", invitation, { role }),
  join: (token: string) => change("join", groupRef, { token }),
  member: (id: string, userId: string, role: Role | null) =>
    change(groupPath(id) + "/member", z.null(), { userId, role }),
  save: (target: Group, id: string, version: number, ciphertext: string) =>
    request(groupPath(target.id) + "/save", sharedCollection, {
      id,
      version,
      ciphertext,
      revision: target.revision,
    }),
};
