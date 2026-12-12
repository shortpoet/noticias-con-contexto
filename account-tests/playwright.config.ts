import { defineConfig } from "@playwright/test";
const baseURL = "http://localhost:4391";
export default defineConfig({
  testDir: ".",
  use: { baseURL, browserName: "chromium" },
  webServer: {
    command: [
      "vite build --emptyOutDir --outDir ../.volatile/account-ui",
      "wrangler d1 migrations apply DB --local --persist-to ../.volatile/account-test-d1",
      "wrangler dev --local --persist-to ../.volatile/account-test-d1 --ip 127.0.0.1 --port 4391 --no-live-reload --no-show-interactive-dev-session",
    ].join(" && "),
    env: {
      WRANGLER_SEND_METRICS: "false",
      CLOUDFLARE_CF_FETCH_ENABLED: "false",
    },
    url: baseURL + "/api/session",
  },
});
