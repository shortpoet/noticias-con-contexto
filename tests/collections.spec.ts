import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("collections share reviewed public IDs offline without disclosing local names", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.locator('a[href="#colecciones"]').click();
  const dialog = page.getByRole("dialog");
  const localName = dialog.getByRole("textbox", {
    name: "Nombre en este dispositivo",
  });
  const guide = "Comparar opiniones";
  const firstName = "Mi biblioteca privada";
  const openOriginal = page.locator("summary").filter({ hasText: firstName });
  await page.getByRole("button", { name: "Nueva colección" }).click();
  await localName.fill(firstName);
  await dialog.getByRole("checkbox", { name: /Carina/ }).check();
  await dialog.getByRole("checkbox", { name: guide }).check();
  await dialog.getByRole("button", { name: "Guardar colección" }).click();
  await expect(openOriginal).toBeVisible();
  await page.reload();
  await openOriginal.click();
  await expect(page.getByRole("button", { name: guide })).toBeVisible();
  await page.getByRole("button", { name: "Preparar archivo" }).click();
  const preview = await dialog.locator("pre").innerText();
  const ids = { version: 1, items: ["webb"], guides: ["compare"] };
  expect(JSON.parse(preview)).toEqual(ids);
  const pending = page.waitForEvent("download");
  const downloadFile = dialog.getByRole("button", {
    name: "Descargar archivo",
  });
  await downloadFile.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("coleccion.json");
  const json = await readFile(await download.path(), "utf8");
  expect(json).toBe(preview);

  const otherTab = await context.newPage();
  await otherTab.goto("/#colecciones");
  await otherTab.locator("summary").filter({ hasText: firstName }).click();
  await otherTab.getByRole("button", { name: "Editar", exact: true }).click();
  const editor = otherTab.getByRole("dialog");
  await editor.getByRole("checkbox", { name: guide }).uncheck();
  await editor.getByRole("button", { name: "Guardar colección" }).click();
  await expect(editor).toBeHidden();
  await expect(dialog.locator("pre")).toBeHidden();
  await expect(downloadFile).toBeHidden();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await otherTab.close();
  await dialog.getByRole("button", { name: "Cerrar" }).click();

  const picker = page.locator(".collections input[type=file]");
  const select = (text: string) =>
    picker.setInputFiles({
      name: "prueba.json",
      mimeType: "application/json",
      buffer: Buffer.from(text),
    });
  for (const invalid of [
    { ...ids, url: "https://example.invalid" },
    { ...ids, items: ["unknown"] },
  ]) {
    await select(JSON.stringify(invalid));
    await expect(page.getByRole("alert")).toHaveText(/Archivo no válido/);
    await expect(dialog).toHaveCount(0);
  }
  await select(json);
  await expect(dialog.getByText(/Carina/)).toBeVisible();
  await expect(dialog.getByText(guide)).toBeVisible();
  await localName.fill(firstName);
  const add = dialog.getByRole("button", { name: "Añadir colección" });
  await expect(add).toBeDisabled();
  await localName.fill("Otra selección");
  await add.click();
  await expect(
    page.locator("summary").filter({ hasText: "Otra selección" }),
  ).toBeVisible();
  await expect(openOriginal).toBeVisible();
});
