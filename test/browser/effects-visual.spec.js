import { expect, test } from '@playwright/test';

const FIXTURE = '/test/browser/per-slide-effects-fixture.html';

// 스냅샷은 로컬 Windows에서 만든 기준 이미지를 비교합니다. 폰트·필터 렌더링이
// 운영체제마다 달라 CI에서는 돌리지 않고, FS_VISUAL=1일 때만 실행합니다.
const ENABLED = process.env.FS_VISUAL === '1';

async function startTransition(page, from, to) {
  await page.goto(FIXTURE);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-ready', '');
  await page.waitForFunction(() => window.fullscroll?.state?.active === true);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Animation.enable');

  await page.evaluate(
    async ({ fromAnchor, toAnchor }) => {
      window.fullscroll.options.speed = 0;
      await window.fullscroll.moveTo(fromAnchor);
      window.fullscroll.options.speed = 4000;
      window.__go = window.fullscroll.moveTo(toAnchor);
    },
    { fromAnchor: from, toAnchor: to },
  );

  return cdp;
}

for (const frame of [
  { name: 'fade', from: 'p3', to: 'p1' },
  { name: 'zoom', from: 'p1', to: 'p2' },
  { name: 'blur', from: 'p3', to: 'p4' },
  { name: 'depth', from: 'p5', to: 'p6' },
]) {
  test(`renders the ${frame.name} effect mid-transition`, async ({ page, browserName }) => {
    test.skip(!ENABLED, 'FS_VISUAL=1로 실행할 때만 프리셋 프레임을 비교합니다.');
    test.skip(browserName !== 'chromium', 'CDP로 전환을 고정하므로 Chromium에서만 실행합니다.');

    const cdp = await startTransition(page, frame.from, frame.to);
    await page.waitForTimeout(1200);
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });

    await expect(page).toHaveScreenshot(`${frame.name}-mid.png`, {
      animations: 'allow',
      maxDiffPixelRatio: 0.02,
    });

    // 끝 상태는 기존 수치 테스트가 확인하므로 여기서는 전환만 끝내고 떠납니다.
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 4 });
    await page.evaluate(() => window.__go);
  });
}
