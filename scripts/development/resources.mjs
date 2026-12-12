import { z } from "zod";
import target from "./target.json" with { type: "json" };

const identifier = z.string().regex(/^[a-f0-9]{32}$/);
const zoneSchema = z.object({
  id: identifier,
  account: z.object({ id: identifier }),
  status: z.literal("active"),
  name: z.literal(target.zone),
});

export function developmentZone(zones, accountId) {
  const [zone] = z.tuple([zoneSchema]).parse(zones);
  if (zone.account.id !== accountId) {
    throw new Error("The selected account does not own the development zone.");
  }
  return zone;
}

const databaseSchema = z.object({
  name: z.literal(target.database),
  uuid: z.uuid(),
});

async function checkHostname(request, account, zone) {
  const domains = account + "/workers/domains";
  const expected = z
    .array(
      z.object({
        service: z.literal(target.worker),
        hostname: z.literal(target.hostname),
        zone_id: z.literal(zone.id),
      }),
    )
    .max(1);
  const attached = expected.parse(
    await request(domains + "?hostname=" + target.hostname),
  );
  const owned = expected.parse(
    await request(domains + "?service=" + target.worker),
  );
  if (attached.length !== owned.length)
    throw new Error("Inconsistent Worker domain ownership.");
  if (attached.length) return true;
  const records = await request(
    "/zones/" + zone.id + "/dns_records?name=" + target.hostname,
  );
  if (!Array.isArray(records) || records.length > 0) {
    throw new Error(
      "Cannot attach the development hostname over existing DNS records.",
    );
  }
  return false;
}

export async function resources(action) {
  const selected = identifier.safeParse(process.env.NOTICIAS_DEV_ACCOUNT_ID);
  if (!selected.success)
    throw new Error(
      "Set NOTICIAS_DEV_ACCOUNT_ID to the development account ID.",
    );
  const accountId = selected.data;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error("A development API token is required.");
  const account = "/accounts/" + accountId;
  async function request(path, body) {
    const response = await fetch(
      "https://api.cloudflare.com/client/v4" + path,
      {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        redirect: "error",
      },
    );
    if (!response.ok)
      throw new Error(
        "Cloudflare returned HTTP " +
          response.status +
          " for " +
          path.replace(accountId, "[account]"),
      );
    const data = await response.json();
    if (data.success !== true)
      throw new Error("Cloudflare did not confirm the operation.");
    return data.result;
  }

  const zones = await request(
    "/zones?name=" + target.zone + "&account.id=" + accountId,
  );
  const zone = developmentZone(zones, accountId);
  const attached = await checkHostname(request, account, zone);
  console.log(
    target.hostname,
    attached ? "belongs to the development Worker" : "is available",
  );
  if (action === "rollback" && !attached)
    throw new Error("No development domain to roll back.");

  const databases = account + "/d1/database";
  const matches = await request(databases + "?name=" + target.database);
  let [database] = z.array(databaseSchema).max(1).parse(matches);
  if (action === "provision" && !database) {
    database = databaseSchema.parse(
      await request(databases, { name: target.database }),
    );
  }
  if (!database) {
    if (action === "check") {
      console.log(
        "Development database absent. Run provision before deployment.",
      );
      return;
    }
    throw new Error("Provision the development database first.");
  }
  console.log("Verified development database", database.name);
  return {
    databaseId: database.uuid,
    credentials: {
      CLOUDFLARE_ACCOUNT_ID: accountId,
      CLOUDFLARE_API_TOKEN: token,
    },
  };
}
