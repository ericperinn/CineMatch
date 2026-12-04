import { defineConfig } from "@playwright/test";

// Runs against a stack that is already up: `docker compose up -d`, the seed,
// and `npx expo start --web` in apps/mobile.
export default defineConfig({
  testDir: "./tests",
  // Both tests use the same two demo accounts, so they cannot run in parallel.
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:8081",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    // Set PW_CHANNEL=chrome to reuse the installed Chrome instead of downloading Chromium.
    channel: process.env.PW_CHANNEL,
  },
});
