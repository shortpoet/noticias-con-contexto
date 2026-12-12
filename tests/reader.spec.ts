import { test, expect } from "@playwright/test";
test("read, save and customize a local edition across offline restarts", async ({
  page,
  baseURL,
}) => {
  const remote: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== baseURL) remote.push(request.url());
  });
  const home = await page.goto("/");
  expect(home?.headers()["content-security-policy"]).toContain(
    "script-src 'self'",
  );
  expect(home?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.locator(".story")).toHaveCount(9);
  await expect
    .poll(() =>
      page
        .locator(".story img")
        .evaluateAll((images) =>
          images.every(
            (image) =>
              image instanceof HTMLImageElement && image.naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  const dialog = page.getByRole("dialog");
  const first = page.locator(".headline").first();
  await expect(first.locator("time")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}T/,
  );
  const title = await first.getByRole("heading").innerText();
  await first.locator(".open-story").click();
  await expect(
    dialog.getByRole("link", { name: /^Abrir en / }),
  ).toHaveAttribute(
    "href",
    /^https:\/\/(www\.agenciasinc\.es|es\.globalvoices\.org)\//,
  );
  await dialog.getByRole("button", { name: /^Guardar/ }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Ir al archivo" }).click();
  await expect(
    page.getByRole("heading", { name: "Lecturas de archivo" }),
  ).toBeFocused();
  await page.locator(".lead .open-story").click();
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    /^https:\/\/ciencia.nasa.gov\//,
  );
  await dialog.getByRole("button", { name: /^Guardar/ }).click();
  await dialog.getByText("Preparar una consulta").click();
  await expect(page.locator("#guide-question")).toHaveValue(/Carina/);
  await page.getByRole("link", { name: "Portada" }).click();
  await page.getByRole("button", { name: "Preferencias" }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Preferencias" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Preferencias" }).click();
  await dialog.getByText("Ciencia").click();
  await dialog.getByText("English").click();
  await dialog.getByText("Save changes").click();
  await expect(page.locator(".lead")).toContainText("butterflies");
  await expect(page.locator(".video-column .story")).toHaveCount(3);
  await expect(page.locator(".video-column")).not.toContainText(
    "glass shatter",
  );
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.context().setOffline(true);
  const offline = await page.goto("/?source=bookmark");
  expect(offline?.fromServiceWorker()).toBe(true);
  await page.getByRole("link", { name: "Saved" }).click();
  await expect(
    page.getByRole("heading", { name: "Your bookmarks" }),
  ).toBeVisible();
  await expect(page.locator(".headline")).toHaveCount(1);
  await expect(page.locator(".headline")).toContainText(title);
  await expect(page.locator(".story")).toHaveCount(1);
  await expect(page.locator(".story")).toContainText("Carina");
  await expect(
    page.getByRole("link", { name: "Organize collections" }),
  ).toHaveAttribute("href", "#colecciones");
  await page.getByRole("link", { name: "Videos" }).click();
  await expect(page.locator(".story")).toHaveCount(9);
  const topics = page.getByRole("group", { name: "Filter by topic" });
  await topics.getByRole("button", { name: "Nature" }).click();
  await expect(page.locator(".story")).toHaveCount(3);
  await page.locator(".open-story").first().click();
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    /^https:\/\/www.arte.tv\//,
  );
  expect(remote).toEqual([]);
  expect(errors).toEqual([]);
});
