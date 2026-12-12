import { expect, test, type Page } from "@playwright/test";
import { accountDriver, virtualPasskey } from "./passkeys";
import { checkGroupExchange } from "../tests/sharing-flow";

async function registerReader(page: Page) {
  await virtualPasskey(page);
  await page.goto("/#colecciones");
  const driver = accountDriver(page);
  const session = await driver.register();
  await expect(page.getByText(session.userId, { exact: true })).toBeVisible();
  return { driver, userId: session.userId };
}

test("two readers confirm keys and share a collection before access ends", async ({
  page,
  baseURL,
  browser,
}) => {
  if (!baseURL) throw new Error("Missing reader origin");
  const second = await browser.newPage({ baseURL });
  try {
    const owner = await registerReader(page);
    const guest = await registerReader(second);
    const id = await owner.driver.create();
    const invitation = await owner.driver.invite(id, "reader");
    expect(await guest.driver.join(invitation)).toBe(id);
    await checkGroupExchange(page, second, id);
    const group = await owner.driver.group(id);
    expect(group.collections).toHaveLength(1);
    expect(group.collections[0]?.ciphertext).toContain("BEGIN PGP MESSAGE");
    const waiting = await browser.newPage({ baseURL });
    try {
      const newcomer = await registerReader(waiting);
      await newcomer.driver.join(await owner.driver.invite(id, "reader"));
      await page.getByRole("button", { name: "Abrir grupo · " + id }).click();
      await expect(page.getByText(/Falta publicar la clave/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: /Aprobar destinatarios/ }),
      ).toHaveCount(0);
      await page.getByRole("button", { name: /Abrir envío de/ }).click();
      await expect(page.locator(".received")).toContainText(
        "Comparar opiniones",
      );
      await owner.driver.change(id, newcomer.userId, null);
      await newcomer.driver.logout();
    } finally {
      await waiting.close();
    }
    await owner.driver.change(id, guest.userId, null);
    expect((await second.request.get("/api/groups/" + id)).status()).toBe(403);
    await guest.driver.logout();
    await expect(second.locator(".received")).toHaveCount(0);
    await expect(
      second.getByRole("button", { name: /Abrir envío de/ }),
    ).toHaveCount(0);
    await owner.driver.logout();
  } finally {
    await second.close();
  }
});
