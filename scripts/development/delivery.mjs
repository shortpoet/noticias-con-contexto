import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  developmentOrigin,
  resolveDevelopmentResources,
} from "./resources.mjs";
import { localOrigin, smokeLocalWorker, verifyReaderOrigin } from "./smoke.mjs";
import target from "./target.json" with { type: "json" };

const root = fileURLToPath(new URL("../../", import.meta.url));
const cli = join(root, "node_modules/wrangler/bin/wrangler.js");
const local = ["dry-run", "smoke"];
const mutations = ["provision", "migrate", "deploy", "rollback"];

async function writeConfig(directory, databaseId, isLocalServer) {
  const { compatibility_date, assets } = JSON.parse(
    await readFile(join(root, "wrangler.jsonc"), "utf8"),
  );
  const source = (path) => relative(directory, join(root, path));
  const config = join(directory, "wrangler.json");
  const worker = {
    name: target.worker,
    main: source("worker/index.ts"),
    compatibility_date,
    workers_dev: false,
    preview_urls: false,
    observability: { enabled: false },
    assets: {
      ...assets,
      directory: source(assets.directory),
      binding: "ASSETS",
      run_worker_first: ["/api/*"],
    },
    vars: { APP_ORIGIN: isLocalServer ? localOrigin : developmentOrigin },
    d1_databases: [
      {
        binding: "DB",
        database_name: target.database,
        database_id: databaseId,
        migrations_dir: source("migrations"),
      },
    ],
  };
  await writeFile(config, JSON.stringify(worker));
  return config;
}

async function run(action, directory, binding) {
  const config = await writeConfig(
    directory,
    binding.databaseId,
    action === "smoke",
  );
  const options = {
    cwd: directory,
    env: {
      PATH: process.env.PATH,
      HOME: directory,
      CI: "true",
      WRANGLER_SEND_METRICS: "false",
      CLOUDFLARE_CF_FETCH_ENABLED: "false",
      CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: "false",
      ...binding.credentials,
    },
  };
  function wrangler(...args) {
    execFileSync(process.execPath, [cli, ...args, "--config", config], {
      ...options,
      stdio: "inherit",
    });
  }
  const migrate = ["d1", "migrations", "apply", "DB"];
  if (action === "smoke") {
    const persistence = ["--persist-to", join(directory, "state")];
    wrangler(...migrate, "--local", ...persistence);
    return smokeLocalWorker(cli, options, config, persistence);
  }
  if (action === "rollback")
    return wrangler(
      "rollback",
      "--message",
      "Restore previous development version",
    );
  if (action === "migrate") return wrangler(...migrate, "--remote");
  wrangler("deploy", "--dry-run");
  if (action === "deploy") {
    wrangler(...migrate, "--remote");
    wrangler("deploy");
    await binding.attachDomain();
  }
}

function sharing(confirmation) {
  const playwright = fileURLToPath(import.meta.resolve("@playwright/test/cli"));
  const config = join(import.meta.dirname, "sharing.config.mjs");
  const args = ["test", "--config", config];
  if (confirmation === "--list") args.push("--list");
  else if (confirmation !== "--development")
    throw new Error("Use sharing --list or sharing --development.");
  execFileSync(process.execPath, [playwright, ...args], {
    cwd: root,
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NOTICIAS_DEV_SHARING: developmentOrigin,
    },
  });
}

async function main(args) {
  const [action, confirmation] = args;
  if (action === "sharing" && args.length === 2) return sharing(confirmation);
  const changes = mutations.includes(action);
  const readOnly =
    [...local, "check", "verify"].includes(action) && args.length === 1;
  const confirmed =
    changes && args.length === 2 && confirmation === "--development";
  if (!readOnly && !confirmed) {
    throw new Error(
      "Use dry-run, smoke, check, verify or sharing --list. Changes require provision, migrate, deploy, rollback or sharing followed by --development.",
    );
  }
  if (action === "verify") return verifyReaderOrigin(developmentOrigin);
  const binding = local.includes(action)
    ? { databaseId: crypto.randomUUID() }
    : await resolveDevelopmentResources(action);
  if (action === "check" || action === "provision") return;
  const scratch = join(root, ".volatile");
  await mkdir(scratch, { recursive: true });
  const directory = await mkdtemp(join(scratch, "delivery-"));
  try {
    await run(action, directory, binding);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
await main(process.argv.slice(2));
