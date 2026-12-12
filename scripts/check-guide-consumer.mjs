import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const guideRoot = fileURLToPath(
  new URL("../packages/question-guides/", import.meta.url),
);
const compiler = fileURLToPath(
  new URL("../node_modules/typescript/bin/tsc", import.meta.url),
);
const cwd = await mkdtemp(join(tmpdir(), "guide-consumer-"));
try {
  const packed = execFileSync(
    "npm",
    ["pack", guideRoot, "--ignore-scripts", "--json"],
    { cwd, encoding: "utf8" },
  );
  const [archive] = JSON.parse(packed);
  assert.equal(archive.name, "@shortpoet/question-guides");
  await writeFile(
    join(cwd, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  const run = (command, args) =>
    execFileSync(command, args, { cwd, stdio: "inherit" });
  run("npm", [
    "install",
    "--offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "./" + archive.filename,
  ]);
  await writeFile(
    join(cwd, "consumer.ts"),
    `
 import {composePrompt,guideIds,templates,type Language} from '@shortpoet/question-guides'
 const languages: Language[] = ['es','en']
 for (const lang of languages) {
   for (const id of guideIds) {
     const result=composePrompt(id,lang,'  QUESTION ',' EXCERPT ')
     if (!result.startsWith(templates[id][lang].instructions) || !result.endsWith('QUESTION\\n\\nEXCERPT')) {
       throw new Error('Unexpected guide output for '+id+' in '+lang)
     }
   }
 }
 `,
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
    "consumer.ts",
  ]);
  run(process.execPath, ["consumer.js"]);
  console.log("Packed guides type-check and run outside the workspace.");
} finally {
  await rm(cwd, { recursive: true, force: true });
}
