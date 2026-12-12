import { z } from "zod";
import {
  group,
  inviteRole,
  role,
  session,
  sharedCollection,
} from "../src/account/contracts";
import {
  digest,
  json,
  randomToken,
  Rejection,
  requireValue,
  type Database,
} from "./http";
import { encryptedMessage, publicMaterial } from "./encryption";
import {
  activeUser,
  access,
  owner,
  writer,
  removeMember,
  assignRole,
  acceptInvite,
} from "./permissions";

export async function current(db: Database, token: string | null) {
  if (!token) return json(null);
  const user = await db
    .prepare(
      `SELECT id AS userId,publicKey,fingerprint FROM accounts WHERE id=(${activeUser})`,
    )
    .bind(token)
    .first();
  if (!user) return json(null);
  const groups = await db
    .prepare(
      `SELECT groupId AS id,role FROM memberships WHERE userId=(${activeUser}) ORDER BY groupId`,
    )
    .bind(token)
    .all();
  return json(session.parse({ ...user, groups: groups.results }));
}

async function setKey(db: Database, token: string, body: unknown) {
  const input = z
    .strictObject({ publicKey: z.string().max(32768) })
    .parse(body);
  const key = await publicMaterial(input.publicKey);
  const change = await db
    .prepare(
      `UPDATE accounts SET publicKey=?2,fingerprint=?3,encryptionId=?4 WHERE id=(${activeUser}) AND publicKey IS NULL RETURNING id`,
    )
    .bind(token, key.publicKey, key.fingerprint, key.encryptionId)
    .first();
  if (!change) {
    const user = await db.prepare(activeUser).bind(token).first();
    requireValue(user, 401);
    throw new Rejection(409);
  }
  return json(null);
}

async function create(db: Database, token: string) {
  const id = crypto.randomUUID();
  const [result] = await db.batch([
    db
      .prepare(
        `INSERT INTO households(id) SELECT ?2 WHERE EXISTS (${activeUser})`,
      )
      .bind(token, id),
    db
      .prepare(
        `INSERT INTO memberships SELECT ?2,userId,'owner' FROM (${activeUser})`,
      )
      .bind(token, id),
  ]);
  if (!result?.meta.changes) throw new Rejection(401);
  return json({ id });
}

async function inspect(db: Database, token: string, id: string) {
  const allowed = `EXISTS (${access})`;
  const [header, members, collections] = await db.batch<
    Record<string, unknown>
  >([
    db
      .prepare(`SELECT id,revision FROM households WHERE id=?2 AND ${allowed}`)
      .bind(token, id),
    db
      .prepare(
        `SELECT userId,role,publicKey,fingerprint FROM memberships JOIN accounts ON accounts.id=userId
      WHERE groupId=?2 AND ${allowed} ORDER BY userId`,
      )
      .bind(token, id),
    db
      .prepare(
        `SELECT id,version,senderId,ciphertext FROM collections WHERE groupId=?2 AND ${allowed} ORDER BY id`,
      )
      .bind(token, id),
  ]);
  const info = requireValue(header?.results[0]);
  return json(
    group.parse({
      ...info,
      members: members?.results,
      collections: collections?.results,
    }),
  );
}

async function invite(db: Database, token: string, id: string, body: unknown) {
  const input = z.strictObject({ role: inviteRole }).parse(body);
  const secret = randomToken();
  const result = await db
    .prepare(
      `INSERT INTO invitations(digest,groupId,role,expires)
    SELECT ?3,?2,?4,unixepoch()+900 WHERE ${owner} RETURNING expires`,
    )
    .bind(token, id, await digest(secret), input.role)
    .first<{ expires: number }>();
  return json({ token: secret, expires: requireValue(result).expires });
}

async function join(db: Database, token: string, body: unknown) {
  const input = z.strictObject({ token: z.base64url().length(43) }).parse(body);
  const hash = await digest(input.token);
  const added = await db.prepare(acceptInvite).bind(token, hash).first();
  return json(requireValue(added, 409));
}

async function changeMember(
  db: Database,
  token: string,
  id: string,
  body: unknown,
) {
  const input = z
    .strictObject({ userId: z.base64url(), role: role.nullable() })
    .parse(body);
  const args = [token, id, input.userId];
  const statement =
    input.role === null
      ? db.prepare(removeMember).bind(...args)
      : db.prepare(assignRole).bind(...args, input.role);
  requireValue(await statement.first());
  return json(null);
}

const write = z.strictObject({
  id: z.uuid(),
  version: z.int().nonnegative(),
  revision: z.int().positive(),
  ciphertext: z.string().max(200000),
});

async function save(db: Database, token: string, id: string, body: unknown) {
  const input = write.parse(body);
  const { results } = await db
    .prepare(
      `SELECT revision,encryptionId FROM memberships
    JOIN households ON households.id=groupId JOIN accounts ON accounts.id=userId
    WHERE groupId=?2 AND ${writer}`,
    )
    .bind(token, id)
    .all<{ revision: number; encryptionId: string | null }>();
  if (requireValue(results[0]).revision !== input.revision)
    throw new Rejection(409);
  const ciphertext = await encryptedMessage(
    input.ciphertext,
    results.map((r) => r.encryptionId),
  );
  const guard = `${writer} AND (SELECT revision FROM households WHERE id=?2)=?3`;
  const fields = "RETURNING id,version,senderId,ciphertext";
  const args = [token, id, input.revision, input.id, ciphertext];
  const statement =
    input.version === 0
      ? db
          .prepare(
            `INSERT INTO collections(groupId,id,version,senderId,ciphertext)
       SELECT ?2,?4,1,(${activeUser}),?5 WHERE ${guard}
       ON CONFLICT DO NOTHING ${fields}`,
          )
          .bind(...args)
      : db
          .prepare(
            `UPDATE collections SET version=version+1,senderId=(${activeUser}),ciphertext=?5
       WHERE groupId=?2 AND id=?4 AND version=?6 AND ${guard} ${fields}`,
          )
          .bind(...args, input.version);
  return json(
    sharedCollection.parse(requireValue(await statement.first(), 409)),
  );
}

export async function privateApi(
  db: Database,
  token: string,
  path: string,
  method: string,
  body: unknown,
) {
  const match = /^\/api\/groups\/([^/]+)(?:\/(invite|member|save))?$/.exec(
    path,
  );
  if (method === "GET" && match && !match[2])
    return inspect(db, token, z.uuid().parse(match[1]));
  if (method !== "POST") throw new Rejection(404);
  if (path === "/api/key") return setKey(db, token, body);
  if (path === "/api/join") return join(db, token, body);
  if (path === "/api/groups") return create(db, token);
  if (match) {
    const id = z.uuid().parse(match[1]);
    switch (match[2]) {
      case "invite":
        return invite(db, token, id, body);
      case "member":
        return changeMember(db, token, id, body);
      case "save":
        return save(db, token, id, body);
    }
  }
  throw new Rejection(404);
}
