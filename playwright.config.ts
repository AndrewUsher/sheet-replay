import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", testMatch: "**/core.spec.ts", use: { browserName: "firefox" } },
    { name: "webkit", testMatch: "**/core.spec.ts", use: { browserName: "webkit" } },
  ],
  use: {
    baseURL: "http://127.0.0.1:4174",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node .output/server/index.mjs",
    env: { PORT: "4174", HOST: "127.0.0.1" },
    url: "http://127.0.0.1:4174",
  },
});
