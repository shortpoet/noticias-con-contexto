import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { confirm, openSharing, previewLocal } from "./sharing-flow";

async function download(page: Page, name: string) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name }).click();
  const file = await pending;
  return {
    name: file.suggestedFilename(),
    mimeType: "application/pgp-encrypted",
    buffer: await readFile(await file.path()),
  };
}

test("offline readers verify contacts and exchange a signed selection", async ({
  page,
  browser,
}) => {
  const other = await browser.newContext({ offline: true });
  try {
    const peer = await other.newPage();
    const network: string[] = [];
    const fingerprints = [];
    for (const reader of [page, peer]) {
      reader.on("request", (request) => {
        if (/^https?:/.test(request.url())) network.push(request.url());
      });
      await reader.context().setOffline(true);
      await reader.goto(
        pathToFileURL(resolve(".kept/Noticias.html")).href + "#colecciones",
      );
      fingerprints.push(await openSharing(reader));
      await expect(reader.getByText("Consultar mi cuenta")).toHaveCount(0);
    }
    const [first, second] = fingerprints;
    if (!first || !second) throw new Error("Missing fingerprints");
    await page.reload();
    expect(await openSharing(page, false)).toBe(first);
    for (const [reader, sender, name, value] of [
      [page, peer, "B", second],
      [peer, page, "A", first],
    ] as const) {
      const key = await download(sender, "Descargar mi clave pública");
      await reader.getByLabel("Nombre local del contacto").fill(name);
      await reader.getByLabel("Abrir clave pública").setInputFiles(key);
      await confirm(reader, value);
      await expect(
        reader.getByText("Contacto confirmado · " + name),
      ).toBeVisible();
    }
    await previewLocal(page);
    const file = await download(page, "Cifrar y descargar para B");
    expect(file.buffer.toString()).toContain("BEGIN PGP MESSAGE");
    await page.getByText("Local fixture", { exact: true }).click();
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Eliminar colección" })
      .click();
    await expect(page.locator(".sharing pre")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Cifrar y descargar para B" }),
    ).toBeDisabled();
    await peer.getByLabel("Descifrar archivo de A").setInputFiles(file);
    await expect(peer.locator(".received code")).toHaveText(first);
    await expect(peer.locator(".received")).toContainText("Comparar opiniones");
    await peer.locator(".received").getByRole("textbox").fill("Copia local");
    await peer.getByRole("button", { name: "Añadir colección" }).click();
    await expect(peer.getByText("Copia local", { exact: true })).toBeVisible();
    expect(network).toEqual([]);
  } finally {
    await other.close();
  }
});
