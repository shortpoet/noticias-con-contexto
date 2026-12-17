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
      name: "disk-launcher",
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          const index = bundle["index.html"];
          if (index?.type !== "asset" || typeof index.source !== "string")
            throw new Error("Missing reader HTML");
          const script = /<script id="disk-launcher">([\s\S]*?)<\/script>/.exec(
            index.source,
          );
          if (!script?.[1]) throw new Error("Missing disk launcher");
          this.emitFile({
            type: "asset",
            fileName: "launch.js",
            source: script[1].replace(
              "./.kept/Noticias.html",
              "./Noticias.html",
            ),
          });
          index.source = index.source
            .replace(script[0], '<script src="./launch.js"></script>')
            .replace('href="./public/launch.css"', 'href="./launch.css"');
        },
      },
    },
    {
      name: "static-security-headers",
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
