import { test } from "node:test";
import assert from "node:assert/strict";
import { developmentZone, sharingOrigin } from "./resources.mjs";
import target from "./target.json" with { type: "json" };

test("delivery requires the development zone owner and sharing uses only its exact origin", () => {
  const zone = {
    id: "a".repeat(32),
    name: target.zone,
    account: { id: "b".repeat(32) },
    status: "active",
  };
  assert.equal(developmentZone([zone], zone.account.id).id, zone.id);
  assert.throws(() => developmentZone([zone], "c".repeat(32)), /does not own/);
  assert.throws(
    () => sharingOrigin("https://" + target.hostname + ".example"),
    /development origin/,
  );
});
