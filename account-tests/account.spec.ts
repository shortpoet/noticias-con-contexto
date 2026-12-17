import { test, expect, type Page } from "@playwright/test";
import {
  createMessage,
  encrypt,
  generateKey,
  readMessage,
  decrypt,
} from "openpgp";
import { accountDriver, virtualPasskey } from "./passkeys";
import type { Group } from "../src/account/contracts";

async function openAccount(page: Page) {
  await virtualPasskey(page);
  await page.goto("/#colecciones");
  const driver = accountDriver(page);
  const { userId } = await driver.register();
  await expect(page.getByText(userId, { exact: true })).toBeVisible();
  return { ...driver, userId };
}
const config = { v6Keys: true, aeadProtect: true };
async function keyPair() {
  return generateKey({
    type: "curve25519",
    config,
    userIDs: [{ name: "Test" }],
    format: "object",
  });
}

test("two passkeys, one-use challenges, membership and encrypted edits", async ({
  page,
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("Missing account origin");
  const second = await browser.newPage({ baseURL });
  const owner = await openAccount(page);
  const member = await openAccount(second);
  expect(member.userId).not.toBe(owner.userId);
  const previous = await page.context().cookies();
  const session = previous.find((c) => c.name === "__Host-reader");
  expect(session).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
    path: "/",
  });
  await owner.logout();
  const stale = await page.request.get("/api/session", {
    headers: { Cookie: `${session?.name}=${session?.value}` },
  });
  expect(await stale.json()).toBeNull();
  const assertion = page.waitForRequest((r) =>
    r.url().endsWith("/login/verify"),
  );
  expect((await owner.login()).userId).toBe(owner.userId);
  const verified = await assertion;
  const replay = await page.request.post(verified.url(), {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Reader": "1",
      Cookie: (await verified.headerValue("cookie")) ?? "",
    },
    data: verified.postDataJSON(),
  });
  expect(replay.status()).toBe(401);
  const csrf = await page.request.post("/api/groups", {
    headers: { Origin: "https://wrong.example", "X-Reader": "1" },
    data: {},
  });
  expect(csrf.status()).toBe(403);

  const id = await owner.create();
  const route = "groups/" + id;
  const setMember = (userId: string, role: string | null) =>
    owner.post(route + "/member", { userId, role });
  expect((await setMember(owner.userId, null)).status()).toBe(403);
  expect((await setMember(owner.userId, "editor")).status()).toBe(403);
  expect((await second.request.get("/api/" + route)).status()).toBe(403);
  const token = await owner.invite(id, "reader");
  expect(await member.join(token)).toBe(id);
  expect((await member.post("join", { token })).status()).toBe(409);
  expect(
    (await member.post(route + "/invite", { role: "editor" })).status(),
  ).toBe(403);
  expect(
    (
      await member.post(route + "/member", {
        role: "owner",
        userId: member.userId,
      })
    ).status(),
  ).toBe(403);
  const alice = await keyPair();
  const bob = await keyPair();
  const initial = await owner.group(id);
  await owner.key(alice.publicKey.armor());
  expect(
    (await owner.post("key", { publicKey: bob.publicKey.armor() })).status(),
  ).toBe(409);
  await member.key(bob.publicKey.armor());
  const both = await member.group(id);
  expect(both.members.map((m) => m.fingerprint)).toContain(
    alice.publicKey.getFingerprint(),
  );
  const message = await createMessage({
    text: '{"version":1,"items":["sample"],"guides":[]}',
  });
  const ciphertext = await encrypt({
    message,
    encryptionKeys: [alice.publicKey, bob.publicKey],
    signingKeys: alice.privateKey,
    config,
  });
  const collectionId = crypto.randomUUID();
  const payload = (g: Group, version: number) => ({
    id: collectionId,
    version,
    revision: g.revision,
    ciphertext,
  });
  const submit = route + "/save";
  expect((await owner.post(submit, payload(initial, 0))).status()).toBe(409);
  expect((await member.post(submit, payload(both, 0))).status()).toBe(403);
  expect(
    (
      await owner.post(submit, { ...payload(both, 0), ciphertext: "plaintext" })
    ).status(),
  ).toBe(400);
  expect((await owner.post(submit, payload(both, 0))).status()).toBe(200);
  const [saved] = (await member.group(id)).collections;
  if (!saved) throw new Error("Missing collection");
  expect(saved.version).toBe(1);
  const received = await decrypt({
    message: await readMessage({ armoredMessage: saved.ciphertext }),
    decryptionKeys: bob.privateKey,
    verificationKeys: alice.publicKey,
    expectSigned: true,
  });
  expect(received.data).toContain("sample");
  await owner.change(id, member.userId, "editor");
  const editors = await member.group(id);
  const edit = payload(editors, 1);
  expect((await member.post(submit, edit)).status()).toBe(409);
  expect((await owner.post(submit, edit)).status()).toBe(200);
  expect((await owner.post(submit, edit)).status()).toBe(409);
  expect(
    (await member.post(route + "/invite", { role: "reader" })).status(),
  ).toBe(403);
  await owner.change(id, member.userId, "owner");
  await member.change(id, owner.userId, "editor");
  await member.change(id, owner.userId, "owner");
  await owner.change(id, member.userId, null);
  expect((await second.request.get("/api/" + route)).status()).toBe(403);
  expect((await member.post(submit, payload(editors, 2))).status()).toBe(403);
  expect((await owner.post(submit, payload(editors, 2))).status()).toBe(409);
  const solo = await owner.group(id);
  expect((await owner.post(submit, payload(solo, 2))).status()).toBe(400);
  const fresh = await encrypt({
    message: await createMessage({ text: "fresh" }),
    encryptionKeys: alice.publicKey,
    signingKeys: alice.privateKey,
    config,
  });
  expect(
    (
      await owner.post(submit, { ...payload(solo, 2), ciphertext: fresh })
    ).status(),
  ).toBe(200);
  expect((await member.post("join", { token })).status()).toBe(409);
  await member.logout();
  await member.login();
  await second.close();
});
