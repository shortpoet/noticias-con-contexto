import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { z } from "zod";
import {
  digest,
  json,
  randomToken,
  Rejection,
  requireValue,
  type Database,
  type Env,
} from "./http";

const challengeCookie = "__Host-ceremony";
const sessionCookie = "__Host-reader";
const challengeSeconds = 180;
const sessionSeconds = 8 * 60 * 60;
const supportedAlgorithmIDs = [-7, -257];
const credentialFields = {
  id: z.base64url(),
  rawId: z.base64url(),
  type: z.literal("public-key"),
};
const registration = z.object({
  ...credentialFields,
  response: z.object({
    clientDataJSON: z.base64url(),
    attestationObject: z.base64url(),
  }),
});
const assertion = z.object({
  ...credentialFields,
  response: z.object({
    clientDataJSON: z.base64url(),
    authenticatorData: z.base64url(),
    signature: z.base64url(),
    userHandle: z.base64url(),
  }),
});
export type Ceremony = "login" | "register";

function setCookie(
  response: Response,
  name: string,
  value: string,
  seconds: number,
) {
  response.headers.append(
    "Set-Cookie",
    `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${seconds}`,
  );
}

export async function cookieDigest(request: Request, name = sessionCookie) {
  const cookies =
    request.headers
      .get("Cookie")
      ?.split(";")
      .map((c) => c.trim()) ?? [];
  const entry = cookies.find((c) => c.startsWith(name + "="));
  if (!entry) return null;
  return digest(entry.slice(name.length + 1));
}

export async function beginPasskeyCeremony(env: Env, ceremony: Ceremony) {
  const rpID = new URL(env.APP_ORIGIN).hostname;
  const options =
    ceremony === "register"
      ? await generateRegistrationOptions({
          rpID,
          rpName: "Noticias con contexto",
          userName: `Noticias ${crypto.randomUUID().slice(0, 8)}`,
          authenticatorSelection: {
            residentKey: "required",
            userVerification: "required",
          },
          supportedAlgorithmIDs,
        })
      : await generateAuthenticationOptions({
          rpID,
          userVerification: "required",
        });
  const userId = "user" in options ? options.user.id : null;
  const nonce = randomToken();
  const db = env.DB;
  await db.batch([
    db.prepare("DELETE FROM challenges WHERE expires<=unixepoch()"),
    db.prepare("DELETE FROM sessions WHERE expires<=unixepoch()"),
    db.prepare("DELETE FROM invitations WHERE expires<=unixepoch()"),
    db
      .prepare("INSERT INTO challenges VALUES(?,?,?,?,unixepoch()+?)")
      .bind(
        await digest(nonce),
        ceremony,
        options.challenge,
        userId,
        challengeSeconds,
      ),
  ]);
  const response = json(options);
  setCookie(response, challengeCookie, nonce, challengeSeconds);
  return response;
}

interface Proof {
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRPID: string;
  requireUserVerification: true;
}

async function verify<T>(check: () => Promise<T>) {
  try {
    return await check();
  } catch {
    throw new Rejection(401);
  }
}

async function register(
  db: Database,
  proof: Proof,
  userId: string,
  body: unknown,
) {
  const response = { ...registration.parse(body), clientExtensionResults: {} };
  const result = await verify(() =>
    verifyRegistrationResponse({ ...proof, response, supportedAlgorithmIDs }),
  );
  if (!result.verified) throw new Rejection(401);
  const { credential } = result.registrationInfo;
  if (credential.id !== response.id) throw new Rejection(401);
  const row = await db
    .prepare(
      "INSERT INTO accounts(id,credential,passkey,counter) VALUES(?,?,?,?) ON CONFLICT DO NOTHING RETURNING id",
    )
    .bind(userId, credential.id, credential.publicKey, credential.counter)
    .first<{ id: string }>();
  return requireValue(row, 409).id;
}

async function login(db: Database, proof: Proof, body: unknown) {
  const response = { ...assertion.parse(body), clientExtensionResults: {} };
  const userId = response.response.userHandle;
  const key = requireValue(
    await db
      .prepare(
        "SELECT passkey,counter FROM accounts WHERE credential=? AND id=?",
      )
      .bind(response.id, userId)
      .first<{ passkey: number[]; counter: number }>(),
    401,
  );
  const result = await verify(() =>
    verifyAuthenticationResponse({
      ...proof,
      response,
      credential: {
        id: response.id,
        publicKey: new Uint8Array(key.passkey),
        counter: key.counter,
      },
    }),
  );
  if (!result.verified) throw new Rejection(401);
  const row = await db
    .prepare(
      "UPDATE accounts SET counter=? WHERE id=? AND counter=? RETURNING id",
    )
    .bind(result.authenticationInfo.newCounter, userId, key.counter)
    .first<{ id: string }>();
  return requireValue(row, 401).id;
}

export async function finishPasskeyCeremony(
  env: Env,
  request: Request,
  ceremony: Ceremony,
  body: unknown,
) {
  const db = env.DB;
  const pending = await db
    .prepare(
      "DELETE FROM challenges WHERE digest=? AND ceremony=? AND expires>unixepoch() RETURNING challenge,userId",
    )
    .bind(await cookieDigest(request, challengeCookie), ceremony)
    .first<{ challenge: string; userId: string | null }>();
  const { challenge, userId } = requireValue(pending, 401);
  const proof: Proof = {
    expectedChallenge: challenge,
    expectedOrigin: env.APP_ORIGIN,
    expectedRPID: new URL(env.APP_ORIGIN).hostname,
    requireUserVerification: true,
  };
  const accountId =
    ceremony === "register"
      ? await register(db, proof, requireValue(userId), body)
      : await login(db, proof, body);
  const token = randomToken();
  await db.batch([
    db
      .prepare("DELETE FROM sessions WHERE digest=?")
      .bind(await cookieDigest(request)),
    db
      .prepare("INSERT INTO sessions VALUES(?,?,unixepoch()+?)")
      .bind(await digest(token), accountId, sessionSeconds),
  ]);
  const response = json(null);
  setCookie(response, challengeCookie, "", 0);
  setCookie(response, sessionCookie, token, sessionSeconds);
  return response;
}

export async function logout(db: Database, token: string | null) {
  await db.prepare("DELETE FROM sessions WHERE digest=?").bind(token).run();
  const response = json(null);
  setCookie(response, sessionCookie, "", 0);
  return response;
}
