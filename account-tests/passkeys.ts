import { expect, test, type Page } from "@playwright/test";
import {
  group,
  groupRef,
  invitation,
  session,
  type Role,
} from "../src/account/contracts";

const noRedirects = { maxRedirects: 0 };

async function restrictDevelopmentRequests(page: Page, origin: string) {
  await page.context().route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== origin)
      return route.abort("blockedbyclient");
    const response = await route.fetch(noRedirects);
    if (response.status() >= 300 && response.status() < 400)
      return route.abort("blockedbyclient");
    await route.fulfill({ response });
  });
}

export async function virtualPasskey(page: Page) {
  const { baseURL } = test.info().project.use;
  if (baseURL?.startsWith("https://"))
    await restrictDevelopmentRequests(page, baseURL);
  const protocol = await page.context().newCDPSession(page);
  await protocol.send("WebAuthn.enable");
  await protocol.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

export function accountDriver(page: Page) {
  const origin = new URL(page.url()).origin;
  const path = (route: string) => origin + "/api/" + route;
  async function post(route: string, data: object = {}) {
    return page.request.post(path(route), {
      ...noRedirects,
      headers: { Origin: origin, "X-Reader": "1" },
      data,
    });
  }
  async function read(route: string, data?: object): Promise<unknown> {
    const response = data
      ? await post(route, data)
      : await page.request.get(path(route), noRedirects);
    expect(response.status()).toBe(200);
    return response.json();
  }
  const current = async () => session.parse(await read("session"));
  async function authenticate(label: RegExp) {
    const done = page.waitForResponse(
      (r) =>
        r.url() === path("login/verify") || r.url() === path("register/verify"),
    );
    await page.getByRole("button", { name: label }).click();
    expect((await done).status()).toBe(200);
    return current();
  }
  return {
    post,
    current,
    register: () => authenticate(/^(Crear cuenta|Create account)$/),
    login: () => authenticate(/^(Iniciar sesión|Sign in)$/),
    async logout() {
      const done = page.waitForResponse((r) => r.url() === path("logout"));
      await page
        .getByRole("button", { name: /^(Cerrar sesión|Sign out)$/ })
        .click();
      expect((await done).status()).toBe(200);
    },
    create: async () => groupRef.parse(await read("groups", {})).id,
    group: async (id: string) => group.parse(await read("groups/" + id)),
    invite: async (id: string, role: "reader" | "editor") =>
      invitation.parse(await read(`groups/${id}/invite`, { role })).token,
    join: async (token: string) =>
      groupRef.parse(await read("join", { token })).id,
    change: async (id: string, userId: string, role: Role | null) =>
      read(`groups/${id}/member`, { userId, role }),
    key: async (publicKey: string) => read("key", { publicKey }),
  };
}
