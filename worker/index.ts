import { ZodError } from "zod";
import { current, privateApi } from "./groups";
import { begin, cookieDigest, finish, logout } from "./passkeys";
import { json, parseBody, Rejection, requireValue, type Env } from "./http";

async function api(request: Request, url: URL, env: Env) {
  if (url.origin !== env.APP_ORIGIN || url.search) throw new Rejection(403);
  const { method, headers } = request;
  const path = url.pathname;
  const token = await cookieDigest(request);
  if (method === "GET" && path === "/api/session")
    return current(env.DB, token);
  let body: unknown;
  if (method === "POST") {
    if (
      headers.get("Origin") !== env.APP_ORIGIN ||
      headers.get("X-Reader") !== "1"
    )
      throw new Rejection(403);
    body = await parseBody(request);
    if (path === "/api/logout") return logout(env.DB, token);
    for (const ceremony of ["login", "register"] as const) {
      if (path === `/api/${ceremony}/options`) return begin(env, ceremony);
      if (path === `/api/${ceremony}/verify`)
        return finish(env, request, ceremony, body);
    }
  }
  return privateApi(env.DB, requireValue(token, 401), path, method, body);
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await api(request, url, env);
    } catch (error) {
      if (error instanceof Rejection)
        return json({ error: "denied" }, error.status);
      if (error instanceof ZodError) return json({ error: "invalid" }, 400);
      return json({ error: "unavailable" }, 500);
    }
  },
};
