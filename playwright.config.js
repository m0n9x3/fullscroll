import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/browser',
  testMatch: '**/*.spec.js',
  timeout: 30000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1024, height: 720 },
    // 터치 제스처 검증을 위해 터치 가능한 컨텍스트로 실행합니다.
    hasTouch: true,
  },
  expect: {
    toHaveScreenshot: {
      // 효과 프리셋 스냅샷(FS_VISUAL=1)은 로컬 렌더링을 비교하므로 픽셀 차이를 조금 허용합니다.
      maxDiffPixelRatio: 0.02,
      animations: 'allow',
    },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // Firefox는 터치 이벤트 에뮬레이션을 지원하지 않으므로 데스크톱 입력만 검사합니다.
    { name: 'firefox', use: { browserName: 'firefox', hasTouch: false } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'node scripts/test-server.mjs',
    url: 'http://127.0.0.1:4173/test/browser/fixture.html',
    reuseExistingServer: !process.env.CI,
    timeout: 20000,
  },
});
