import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/browser.spec.ts",
  use: { channel: "msedge", baseURL: "http://127.0.0.1:5123" },
  webServer: {
    command: "node --use-system-ca --import tsx server/api.ts",
    url: "http://127.0.0.1:5123/api/v1/health",
    env: {
      PORT: "5123",
      INDIA_JOBS: process.env.LIVE_INDIA_TEST === "1" ? "on" : "off",
      DATA_DIR: ".local/ui-" + Date.now(),
      ADMIN_EMAIL: "admin@example.org",
      ADMIN_PASSWORD: "test-password",
    },
  },
});
