import { defineConfig, devices } from '@playwright/test'

const isCI = Boolean(process.env.CI)
const baseURL = 'http://127.0.0.1:4174'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI
    // `github`: a test that passed only on a second try is named on the run's page; its trace is in the report, which is always kept (build-10).
    ? [['list'], ['github'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    serviceWorkers: 'allow',
    // The phone asks for less motion, which the app honours (data-reduce-motion): nothing moves or fades, so no test waits for it, and a
    // measurement right after a change finds the new place. Only home.spec.ts keeps the motion, as the home screen and the way back are
    // mostly motion.
    contextOptions: { reducedMotion: 'reduce' },
    // Every test phone has answered the OLED question of the first start with "No", so the table looks as without AMOLED mode.
    // amoled.spec.ts asks the question and plays in AMOLED mode. And it has seen "What's new", also that of later releases: the window would
    // lie over home. whats-new.spec.ts shows it.
    storageState: {
      cookies: [],
      origins: [{ origin: baseURL, localStorage: [{ name: 'deck-atlas-preferences', value: JSON.stringify({ oled: false }) }, { name: 'deck-atlas-news-seen', value: '9999-12-31' }] }],
    },
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        ...devices['Pixel 5'],
        // Chromium on a computer hides its address behind a name that other phones look up on the network. That fails here.
        launchOptions: { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] },
      },
    },
    {
      name: 'mobile-webkit',
      use: { ...devices['iPhone 13'] },
    },
  ],
  webServer: {
    command: isCI ? 'npm run preview:test' : 'npm run build && npm run preview:test',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
