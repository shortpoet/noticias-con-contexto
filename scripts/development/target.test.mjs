import { test } from "node:test";
import assert from "node:assert/strict";
import { developmentZone } from "./resources.mjs";
import target from "./target.json" with { type: "json" };

test("only the account owning the active development zone can proceed", () => {
  const zone = {
    id: "a".repeat(32),
    name: target.zone,
    account: { id: "b".repeat(32) },
    status: "active",
  };
  assert.equal(developmentZone([zone], zone.account.id).id, zone.id);
  assert.throws(() => developmentZone([zone], "c".repeat(32)), /does not own/);
});
