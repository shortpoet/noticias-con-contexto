import { expect, type Page } from "@playwright/test";
import { accountDriver } from "../account-tests/passkeys";

const phrase = "Synthetic browser exchange only";
export async function openSharing(page: Page, create = true) {
  await page.getByText("Compartir con cifrado", { exact: true }).click();
  await page.getByLabel(/Frase secreta/).fill(phrase);
  await page
    .getByRole("button", { name: create ? "Crear mi clave" : "Desbloquear" })
    .click();
  return page.locator(".own-fingerprint").innerText();
}

export async function previewLocal(page: Page) {
  await page.getByRole("button", { name: "Nueva colección" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("Local fixture");
  await dialog.getByRole("checkbox", { name: "Comparar opiniones" }).check();
  await reviewLocal(page, ["compare"]);
}

async function reviewLocal(page: Page, guides: string[]) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Guardar colección" })
    .click();
  await page
    .getByRole("button", { name: "Buscar colecciones locales" })
    .click();
  await page.getByRole("button", { name: "Revisar · Local fixture" }).click();
  expect(JSON.parse(await page.locator(".sharing pre").innerText())).toEqual({
    version: 1,
    items: [],
    guides,
  });
}

export async function confirm(page: Page, value: string) {
  await page.getByLabel("Huella recibida por otra vía").fill(value);
  await page.getByRole("button", { name: "Confirmar y recordar" }).click();
}

async function publishKey(page: Page, groupId: string) {
  await page.goto("/#colecciones");
  const value = await openSharing(page);
  await page.getByRole("button", { name: "Consultar mi cuenta" }).click();
  await page.getByRole("button", { name: "Publicar mi clave pública" }).click();
  await expect(
    page.getByRole("button", { name: "Publicar mi clave pública" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Consultar mi cuenta" }).click();
  const group = page.getByRole("button", { name: "Abrir grupo · " + groupId });
  await expect(group).toBeVisible();
  return { value, group };
}

export async function checkGroupExchange(
  owner: Page,
  reader: Page,
  groupId: string,
) {
  const sender = await publishKey(owner, groupId);
  const recipient = await publishKey(reader, groupId);
  await previewLocal(owner);
  await sender.group.click();
  await confirm(owner, recipient.value);
  await owner
    .getByRole("button", { name: "Aprobar destinatarios y enviar cifrado" })
    .click();
  await expect(owner.getByText("Colección cifrada enviada.")).toBeVisible();
  await recipient.group.click();
  const open = reader.getByRole("button", { name: /Abrir envío de/ });
  await expect(open).toBeDisabled();
  await confirm(reader, sender.value);
  await open.click();
  await expect(reader.locator(".received code")).toHaveText(sender.value);
  await expect(reader.locator(".received")).toContainText("Comparar opiniones");

  const driver = accountDriver(reader);
  const initial = await driver.group(groupId);
  const [original] = initial.collections;
  if (!original) throw new Error("Missing signed collection");
  expect(original.version).toBe(1);
  await owner.locator("summary").filter({ hasText: "Local fixture" }).click();
  await owner.getByRole("button", { name: "Editar", exact: true }).click();
  await owner
    .getByRole("dialog")
    .getByRole("checkbox", { name: "Contrastar una noticia" })
    .check();
  await reviewLocal(owner, ["compare", "news"]);
  await sender.group.click();
  const replace = owner.getByRole("button", { name: /reemplazar envío/ });
  const previous = owner.getByRole("button", { name: /Abrir envío de/ });
  await expect(previous).toContainText(original.id);
  await expect(replace).toHaveCount(0);
  await previous.click();
  await expect(owner.locator(".received")).toContainText("Comparar opiniones");
  await replace.click();
  await expect(owner.getByText("Colección cifrada enviada.")).toBeVisible();
  await expect(owner.locator(".received")).toHaveCount(0);
  const current = await driver.group(groupId);
  expect(current.collections).toHaveLength(1);
  const [updated] = current.collections;
  if (!updated) throw new Error("Missing updated collection");
  expect(updated).toMatchObject({
    id: original.id,
    version: 2,
    senderId: original.senderId,
  });

  async function expectRejected() {
    await open.click();
    await expect(
      reader.getByText(/No se pudo verificar el envío actual/),
    ).toBeVisible();
    await expect(reader.locator(".received")).toHaveCount(0);
  }
  await expect(reader.locator(".received")).toContainText("Comparar opiniones");
  await recipient.group.click();
  await expect(open).toContainText("v2");
  await expect(reader.locator(".received")).toHaveCount(0);

  const route = "/api/groups/" + groupId;
  await reader.route(route, (request) => request.fulfill({ json: initial }), {
    times: 1,
  });
  await recipient.group.click();
  await expect(open).toContainText("v1");
  await expectRejected();

  await reader.route(route, (request) =>
    request.fulfill({
      json: {
        ...current,
        collections: [{ ...updated, ciphertext: original.ciphertext }],
      },
    }),
  );
  await recipient.group.click();
  await expect(open).toContainText("v2");
  await expectRejected();
  await reader.unroute(route);

  await recipient.group.click();
  await open.click();
  await expect(reader.locator(".received code")).toHaveText(sender.value);
  await expect(reader.locator(".received")).toContainText(
    "Contrastar una noticia",
  );
}
