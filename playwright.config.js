import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  projects: [
    { name: "api", testDir: "./tests/api" },
    { name: "e2e", testDir: "./tests/e2e" },
    { name: "evals", testDir: "./tests/evals" },
  ],
});
