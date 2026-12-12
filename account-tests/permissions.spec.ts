import { test, expect } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { acceptInvite, assignRole, removeMember } from "../worker/permissions";

test("D1 schema consumes one invite, checks expiry and preserves a final owner", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(
      readFileSync(
        new URL("../migrations/0001_accounts.sql", import.meta.url),
        "utf8",
      ),
    );
    db.exec(`INSERT INTO accounts(id,credential,passkey,counter) VALUES ('a','A',X'01',0),('b','B',X'02',0),('c','C',X'03',0);
      INSERT INTO households(id) VALUES('home');
      INSERT INTO memberships VALUES('home','a','owner');
      INSERT INTO sessions VALUES ('stale','a',unixepoch()-1),('admin','a',unixepoch()+60),('guest','b',unixepoch()+60),('other','c',unixepoch()+60);
      INSERT INTO invitations(digest,groupId,role,expires) VALUES
        ('spent','home','editor',unixepoch()-1),('invite','home','reader',unixepoch()+60),('unused','home','reader',unixepoch()+60);`);
    const accept = db.prepare(acceptInvite);
    expect(accept.get({ 1: "guest", 2: "spent" })).toBeUndefined();
    expect(accept.get({ 1: "guest", 2: "invite" })).toMatchObject({
      id: "home",
    });
    expect(accept.get({ 1: "other", 2: "invite" })).toBeUndefined();
    const remove = db.prepare(removeMember);
    expect(remove.get({ 1: "admin", 2: "home", 3: "a" })).toBeUndefined();
    expect(remove.get({ 1: "stale", 2: "home", 3: "b" })).toBeUndefined();
    const change = db.prepare(assignRole);
    expect(
      change.get({ 1: "admin", 2: "home", 3: "b", 4: "owner" }),
    ).toMatchObject({ userId: "b" });
    expect(remove.get({ 1: "guest", 2: "home", 3: "a" })).toMatchObject({
      userId: "a",
    });
    expect(accept.get({ 1: "other", 2: "unused" })).toBeUndefined();
    expect(
      db.prepare("SELECT revision FROM households WHERE id='home'").get(),
    ).toMatchObject({ revision: 4 });
  } finally {
    db.close();
  }
});
