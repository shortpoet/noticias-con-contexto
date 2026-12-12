import { defineConfig } from "vite";
const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'self'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; worker-src 'self'; img-src 'self' data:",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
export default defineConfig({
  build: { target: "es2022" },
  preview: { headers: securityHeaders },
  plugins: [
    {
      name: "static-security-headers",
      transformIndexHtml(html) {
        return html
          .replace('href="./.kept/Noticias.html"', 'href="./Noticias.html"')
          .replace('href="./public/launch.css"', 'href="./launch.css"');
      },
      generateBundle() {
        const lines = Object.entries(securityHeaders).map(
          ([name, value]) => "  " + name + ": " + value,
        );
        this.emitFile({
          type: "asset",
          fileName: "_headers",
          source: [
            "/*",
            ...lines,
            "/sw.js",
            "  Cache-Control: no-cache",
            "",
          ].join("\n"),
        });
      },
    },
  ],
});
