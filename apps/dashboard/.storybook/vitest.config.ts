import { fileURLToPath } from "node:url"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

// Every story as a test in headless Chromium: it renders, does what its play says and passes an accessibility check.
// Usage, from the root: pnpm --filter @spawn/dashboard exec vitest run --config .storybook/vitest.config.ts
export default defineConfig({
  plugins: [storybookTest({ configDir: fileURLToPath(new URL(".", import.meta.url)) })],
  // Found only once the first story loads, which would reload the page in the middle of the tests.
  optimizeDeps: { include: ["@storybook/addon-a11y"] },
  test: {
    name: "stories",
    testTimeout: 30_000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
      instances: [{ browser: "chromium" }]
    }
  }
})
