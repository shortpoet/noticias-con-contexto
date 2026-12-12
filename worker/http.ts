import type { D1Database } from "@cloudflare/workers-types";
export type Database = D1Database;
export interface Env {
  DB: Database;
  APP_ORIGIN: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export class Rejection extends Error {
  constructor(readonly status: number) {
    super("Request denied");
  }
}
export function requireValue<T>(value: T | null | undefined, status = 403): T {
  if (value == null) throw new Rejection(status);
  return value;
}
export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
export async function parseBody(request: Request): Promise<unknown> {
  const maxBytes = 256 * 1024;
  if (
    request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  )
    throw new Rejection(415);
  const input = requireValue(request.body, 400).getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await input.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await input.cancel();
        throw new Rejection(413);
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch (error) {
    if (error instanceof Rejection) throw error;
    throw new Rejection(400);
  } finally {
    input.releaseLock();
  }
}
export function randomToken() {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
export async function digest(token: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}
