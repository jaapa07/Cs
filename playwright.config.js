import { defineConfig } from '@playwright/test';
// Testes de navegador contra a build de produção (vite preview). WebGL via SwiftShader no Chrome headless.
export default defineConfig({
  testDir: 'tests/e2e', timeout: 600000, expect: { timeout: 60000 }, workers: 1, retries: 0,
  reporter: [['list'], ['json', { outputFile: 'tests/results.json' }]],
  use: {
    baseURL: process.env.ZQ_URL || 'http://localhost:4173', viewport: { width: 1280, height: 720 },
    launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: process.env.ZQ_URL ? undefined : { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true, timeout: 60000 },
});
