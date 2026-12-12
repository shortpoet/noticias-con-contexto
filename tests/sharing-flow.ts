import { expect, type Page } from "@playwright/test";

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
  await dialog.getByRole("button", { name: "Guardar colección" }).click();
  await page
    .getByRole("button", { name: "Buscar colecciones locales" })
    .click();
  await page.getByRole("button", { name: "Revisar · Local fixture" }).click();
  expect(JSON.parse(await page.locator(".sharing pre").innerText())).toEqual({
    version: 1,
    items: [],
    guides: ["compare"],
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
}
