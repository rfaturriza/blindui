import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
import { rmSync } from "node:fs";
const baseURL = "http://127.0.0.1:3488";
const database = resolve(".data/test.sqlite");
// Start each run from an empty local fixture database. Workers reload this
// file while the server is running, so only the main runner resets it.
if (!process.env.TEST_WORKER_INDEX)
  for (const suffix of ["", "-wal", "-shm", "-journal"])
    rmSync(database + suffix, { force: true });
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  retries: 0,
  timeout: 30000,
  use: { baseURL, screenshot: "only-on-failure", reducedMotion: "reduce" },
  projects: [1440, 768, 390, 360].map((width) => ({
    name: String(width),
    use: {
      viewport: { width, height: width === 1440 ? 970 : 850 },
      isMobile: width < 800,
      hasTouch: width < 800,
    },
  })),
  webServer: {
    command: "npm run start -- -p 3488 -H 127.0.0.1",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 25000,
    env: {
      BLINDUI_DB: database,
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
