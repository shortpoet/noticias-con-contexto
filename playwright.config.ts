import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4187";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL },
  webServer: {
    command:
      "wrangler dev --local --ip 127.0.0.1 --port 4187 --no-live-reload --no-show-interactive-dev-session",
    env: {
      WRANGLER_SEND_METRICS: "false",
      CLOUDFLARE_CF_FETCH_ENABLED: "false",
    },
    url: baseURL,
  },
});
