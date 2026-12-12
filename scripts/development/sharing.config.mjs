import { defineConfig } from "@playwright/test";
import { sharingOrigin } from "./resources.mjs";

export default defineConfig({
  testDir: "../../account-tests",
  testMatch: /\/account-tests\/sharing\.spec\.ts$/,
  timeout: 90_000,
  use: {
    baseURL: sharingOrigin(process.env.NOTICIAS_DEV_SHARING),
    browserName: "chromium",
    serviceWorkers: "block",
  },
});
