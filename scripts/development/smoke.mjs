import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { fork } from "node:child_process";
import target from "./target.json" with { type: "json" };

export const localOrigin = "http://127.0.0.1:" + target.smokePort;

export async function verifyReaderOrigin(origin) {
  async function get(path, status = 200) {
    const response = await fetch(origin + path, { redirect: "error" });
    assert.equal(response.status, status, path);
    return response;
  }
  for (const path of ["/", "/sw.js"]) {
    const response = await get(path);
    const file = path === "/" ? "index.html" : "sw.js";
    const built = await readFile(
      new URL("../../dist/" + file, import.meta.url),
    );
    assert.ok(
      built.equals(Buffer.from(await response.arrayBuffer())),
      file + " differs from the build",
    );
    assert.match(
      response.headers.get("content-security-policy"),
      /script-src 'self'/,
    );
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    if (path === "/sw.js")
      assert.match(response.headers.get("cache-control"), /no-cache/);
  }
  await (await get("/Noticias.html", 404)).body?.cancel();
  const session = await get("/api/session");
  assert.match(session.headers.get("content-type"), /^application\/json/);
  assert.match(session.headers.get("cache-control"), /no-store/);
  assert.equal(await session.json(), null);
  console.log(
    "Verified hosted files, headers, portable file exclusion and anonymous session at",
    origin,
  );
}

export async function smokeLocalWorker(cli, options, config, persistence) {
  const worker = fork(
    cli,
    [
      "dev",
      "--config",
      config,
      "--local",
      "--ip",
      "127.0.0.1",
      "--port",
      String(target.smokePort),
      "--inspector-port",
      "0",
      "--no-live-reload",
      "--no-show-interactive-dev-session",
      ...persistence,
    ],
    options,
  );
  const exit = once(worker, "exit");
  try {
    const [message] = await Promise.race([
      once(worker, "message", { signal: AbortSignal.timeout(60_000) }),
      exit.then(([code, signal]) => {
        throw new Error(
          "Local Worker exited before startup: " + (signal ?? code),
        );
      }),
    ]);
    const ready = JSON.parse(message);
    assert.equal(ready.event, "DEV_SERVER_READY");
    assert.equal(ready.port, target.smokePort);
    await verifyReaderOrigin(localOrigin);
  } finally {
    worker.kill();
    await exit;
  }
}
