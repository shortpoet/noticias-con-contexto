import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

function syntheticPdf() {
  const stream = "BT /F1 14 Tf 32 700 Td (Presupuesto LUNA482) Tj ET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [6 0 R 3 0 R] /Count 2 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << >> >>",
  ];
  let pdf = "%PDF-1.4\n";
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, index) => {
    xref += `${String(pdf.length).padStart(10, "0")} 00000 n \n`;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  return Buffer.from(
    `${pdf}${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`,
    "ascii",
  );
}

for (const mode of ["hosted", "portable"]) {
  test(
    mode +
      " PDF produces an editable offline consultation with no retained draft",
    async ({ page, context }) => {
      const standalone = mode === "portable";
      const attempts: string[] = [];
      if (standalone) {
        context.on("request", (request) => {
          if (/^https?:/.test(request.url())) attempts.push(request.url());
        });
        await context.setOffline(true);
        for (const [start, destination] of [
          ["index.html", ".kept/Noticias.html"],
          ["dist/index.html", "dist/Noticias.html"],
        ] as const) {
          await page.goto(pathToFileURL(resolve(start)).href);
          await page
            .getByRole("link", { name: "Abrir la edición sin conexión" })
            .click();
          await expect(page).toHaveURL(
            pathToFileURL(resolve(destination)).href,
          );
          await expect(page.locator(".headline time").first()).toBeVisible();
          await expect(page.locator(".story")).toHaveCount(9);
        }
      } else {
        await page.goto("/");
        await page.waitForFunction(() =>
          Boolean(navigator.serviceWorker.controller),
        );
      }
      const origin = new URL(page.url()).origin;
      const unexpected: string[] = [];
      context.on("request", (request) => {
        const url = new URL(request.url());
        if (url.protocol === "data:") return;
        if (
          url.origin !== origin ||
          request.method() !== "GET" ||
          url.search ||
          url.href.includes("LUNA482")
        ) {
          unexpected.push(request.url());
        }
      });
      await context.setOffline(true);
      await page.locator('a[href="#consultar"]').click();
      await page.getByText("Revisar un presupuesto", { exact: true }).click();
      await page.locator('.guides input[type="file"]').setInputFiles({
        name: "sample.pdf",
        mimeType: "application/pdf",
        buffer: syntheticPdf(),
      });
      await expect(page.locator("#guide-excerpt")).toHaveValue(/LUNA482/);
      await expect(page.locator("#guide-check")).toContainText(
        "Páginas omitidas 1.",
      );
      await page.getByRole("button", { name: "Preparar mi consulta" }).click();
      const preview = page.locator("#guide-preview");
      await expect(preview).toHaveValue(
        /Fragmento del documento\nPresupuesto LUNA482/,
      );
      await preview.fill("Presupuesto sin identificadores");
      await page.getByText("Volver al borrador").click();
      await page.getByRole("button", { name: "Preparar mi consulta" }).click();
      await expect(preview).toHaveValue("Presupuesto sin identificadores");
      await page.reload();
      await expect(page.locator("#guide-question")).toHaveValue("");
      await expect(page.locator("#guide-excerpt, #guide-preview")).toHaveCount(
        0,
      );
      const saved = await page.evaluate(() =>
        JSON.stringify([localStorage, sessionStorage]),
      );
      expect(saved).not.toContain("LUNA482");
      expect(unexpected).toEqual([]);
      expect(attempts).toEqual([]);
    },
  );
}
