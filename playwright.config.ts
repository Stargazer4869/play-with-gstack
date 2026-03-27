import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "pnpm dev",
    env: {
      ...process.env,
      OPENAI_API_KEY: "",
      OPENAI_BASE_URL: "",
      SESSION_SECRET: "play-with-gstack-e2e-secret",
      DATABASE_URL: "file:./dev.db",
    },
    port: 3000,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: "Mobile Chrome",
      use: devices["Pixel 7"],
    },
  ],
});
