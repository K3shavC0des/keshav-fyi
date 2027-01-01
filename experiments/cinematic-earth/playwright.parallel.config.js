import { defineConfig } from "@playwright/test";
import shared from "./playwright.config.js";

export default defineConfig({
  ...shared,
  testMatch: "**/parallel-preview.check.mjs",
  use: { ...shared.use, baseURL: process.env.PARALLEL_PREVIEW_URL || "http://127.0.0.1:5175" },
});
