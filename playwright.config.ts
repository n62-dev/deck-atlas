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
    ? [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    serviceWorkers: 'allow',
    // The phone asks for less motion, which the app honours (data-reduce-motion): no test waits for things to rise or fade.
    // Some files keep the motion: home.spec.ts, as the home screen and the way back are mostly motion, and the ones that measure the
    // table right after a change (amoled.spec.ts, table-fit.spec.ts). With less motion every change is a transition of 0.01ms, and a
    // measurement before the next frame still finds the old place.
    contextOptions: { reducedMotion: 'reduce' },
    // Every test phone has answered the OLED question of the first start with "No", so the table looks as without AMOLED mode.
    // amoled.spec.ts asks the question and plays in AMOLED mode.
    storageState: {
      cookies: [],
      origins: [{ origin: baseURL, localStorage: [{ name: 'deck-atlas-preferences', value: JSON.stringify({ oled: false }) }] }],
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
