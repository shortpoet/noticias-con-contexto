import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const compiler = fileURLToPath(
  new URL("../node_modules/typescript/bin/tsc", import.meta.url),
);
const cwd = await mkdtemp(join(tmpdir(), "package-consumer-"));
try {
  const packages = new Map([
    ["@shortpoet/question-guides", "packages/question-guides"],
    ["@shortpoet/contact-verification", "packages/contact-verification"],
    ["openpgp", "node_modules/openpgp"],
    ["eckey-utils", "node_modules/eckey-utils"],
  ]);
  const archives = Array.from(packages, ([name, path]) => {
    const root = fileURLToPath(new URL("../" + path + "/", import.meta.url));
    const packed = execFileSync(
      "npm",
      ["pack", root, "--ignore-scripts", "--json"],
      { cwd, encoding: "utf8" },
    );
    const [archive] = JSON.parse(packed);
    assert.equal(archive.name, name);
    return "./" + archive.filename;
  });
  await writeFile(
    join(cwd, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  const run = (command, args) =>
    execFileSync(command, args, { cwd, stdio: "inherit" });
  run("npm", [
    "install",
    "--offline",
    "--cache",
    join(cwd, "cache"),
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    ...archives,
  ]);
  await copyFile(
    new URL("./package-consumer.ts", import.meta.url),
    join(cwd, "package-consumer.ts"),
  );
  run(process.execPath, [
    compiler,
    "--strict",
    "--module",
    "nodenext",
    "--target",
    "es2022",
    "--lib",
    "es2022",
    "package-consumer.ts",
  ]);
  run(process.execPath, ["package-consumer.js"]);
  console.log(
    "Packed guides and contact verification type-check and run outside the workspace.",
  );
} finally {
  await rm(cwd, { recursive: true, force: true });
}
