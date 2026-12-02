import { expect, test } from '@playwright/test';

async function openFixture(page) {
  await page.goto('/test/browser/fixture.html');
  await expect(page.locator('[fs]')).toHaveAttribute('fs-ready', '');
  await page.waitForFunction(() => window.fullscroll?.state?.active === true);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'one');
}

test('moves exactly one route per wheel gesture', async ({ page }) => {
  await openFixture(page);

  const viewport = page.viewportSize();
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  await page.mouse.wheel(0, 160);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'two');

  // 같은 제스처가 이어지는 동안의 추가 휠은 무시된다.
  await page.mouse.wheel(0, 160);
  await page.mouse.wheel(0, 160);
  await page.waitForTimeout(200);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'two');

  // 유휴 시간이 지나면 다음 제스처는 정확히 한 칸만 이동한다.
  await page.waitForTimeout(700);
  await page.mouse.wheel(0, 160);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'scroll');
  await page.waitForTimeout(700);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'scroll');
});

test('scrolls an fs-scroll area before leaving the route', async ({ page }) => {
  await openFixture(page);

  await page.evaluate(() => window.fullscroll.moveTo('scroll'));
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'scroll');

  const scrollPage = page.locator('#page-scroll');
  const box = await scrollPage.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

  expect(await scrollPage.evaluate((element) => element.scrollTop)).toBe(0);

  await page.mouse.wheel(0, 200);
  await expect
    .poll(() => scrollPage.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'scroll');

  // 안쪽 스크롤 끝에서 새 제스처를 시작해야 다음 경로로 넘어간다.
  await page.evaluate(() => {
    const element = document.querySelector('#page-scroll');
    element.scrollTop = element.scrollHeight;
  });
  await page.waitForTimeout(700);
  await page.mouse.wheel(0, 200);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'four');
});

test('keeps keyboard movement inside the fs root', async ({ page }) => {
  await openFixture(page);

  await page.evaluate(() => {
    document.getElementById('outside-modal').hidden = false;
    document.getElementById('outside-panel').focus();
  });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);

  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'one');
  expect(await page.evaluate(() => window.__lastKeydown)).toMatchObject({
    key: 'ArrowDown',
    prevented: false,
    target: 'outside-panel',
  });

  // 루트 내부의 비대화형 요소에서 시작한 키보드 입력은 기존대로 이동한다.
  await page.evaluate(() => {
    document.getElementById('outside-modal').hidden = true;
    document.getElementById('page-one').focus();
  });
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'two');

  expect(await page.evaluate(() => window.__lastKeydown)).toMatchObject({
    key: 'ArrowDown',
    prevented: true,
    target: 'page-one',
  });
});

test('keeps pinch gestures out of page movement', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP 터치 주입은 Chromium에서만 지원합니다.');
  await openFixture(page);

  expect(
    await page.locator('[fs]').evaluate((element) => getComputedStyle(element).touchAction),
  ).toBe('pinch-zoom');

  const { width, height } = page.viewportSize();
  const left = width * 0.3;
  const right = width * 0.7;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: left, y: height * 0.4, id: 1 },
      { x: right, y: height * 0.4, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: left, y: height * 0.5, id: 1 },
      { x: right, y: height * 0.3, id: 2 },
    ],
  });
  // 핑치 중 첫 손가락만 먼저 떨어져도 페이지가 넘어가면 안 된다.
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [{ x: right, y: height * 0.3, id: 2 }],
  });
  await page.waitForTimeout(300);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'one');

  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(300);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'one');
});

test('still moves on a single-finger swipe', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP 터치 주입은 Chromium에서만 지원합니다.');
  await openFixture(page);

  const { width, height } = page.viewportSize();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: width / 2, y: height * 0.75, id: 1 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: width / 2, y: height * 0.5, id: 1 }],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'two');
});

test('exposes a 24px dot tap target around the 10px dot', async ({ page }) => {
  await openFixture(page);

  const dot = page.locator('.fs-nav-vertical .fs-dot').first();
  const metrics = await dot.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    return {
      width: rect.width,
      height: rect.height,
      near: document.elementFromPoint(centerX, rect.top - 5) === element,
      far: document.elementFromPoint(centerX, rect.top - 15) === element,
    };
  });

  // 보이는 점은 10px 그대로다.
  expect(metrics.width).toBeLessThanOrEqual(14);
  expect(metrics.height).toBeLessThanOrEqual(14);
  // 24px 타겟이라 점 바로 위 5px 지점도 버튼에 포함된다.
  expect(metrics.near).toBe(true);
  // 타겟 범위를 벗어난 지점은 버튼이 아니다.
  expect(metrics.far).toBe(false);
});

test('restores the authored DOM when destroyed', async ({ page }) => {
  await openFixture(page);
  await page.evaluate(() => window.fullscroll.moveTo('two'));

  // 작성자가 런타임 중 직접 바꾼 role·aria·disabled는 destroy가 건드리지 않는다.
  await page.evaluate(() => {
    document.getElementById('page-one').setAttribute('aria-label', 'author label');
    document.getElementById('one-button').disabled = true;
    window.fullscroll.destroy();
  });

  const result = await page.evaluate(() => {
    const root = document.querySelector('[fs]');
    return {
      ids: Array.from(root.children).map((element) => element.id),
      runtimeNodes: document.querySelectorAll(
        '.fs-vertical-wrapper, .fs-horizon-wrapper, .fs-footer-stage, .swiper-wrapper, .fs-nav-vertical, .fs-nav-horizontal',
      ).length,
      runtimeAttributes: document.querySelectorAll(
        '[fs] [inert], [fs] [fs-active], [fs] [fs-effect-active], [fs] [fs-flow-active]',
      ).length,
      rootClasses: root.className,
      speed: root.style.getPropertyValue('--fs-speed'),
      view: root.getAttribute('fs-view'),
      authorLabel: document.getElementById('page-one').getAttribute('aria-label'),
      authorDisabled: document.getElementById('one-button').disabled,
      anchors: ['page-one', 'page-two', 'page-scroll', 'page-four'].map((id) =>
        document.getElementById(id)?.getAttribute('fs-anchor'),
      ),
      scrollArea: document.getElementById('page-scroll').hasAttribute('fs-scroll'),
      tabIndex: document.getElementById('page-one').tabIndex,
    };
  });

  // 원래 페이지가 작성 순서 그대로 루트의 직계 자식으로 돌아온다.
  expect(result.ids).toEqual(['page-one', 'page-two', 'page-scroll', 'page-four']);
  expect(result.runtimeNodes).toBe(0);
  expect(result.runtimeAttributes).toBe(0);
  expect(result.rootClasses).toBe('');
  expect(result.speed).toBe('');
  expect(result.view).toBeNull();

  // 작성자 속성은 그대로 남는다.
  expect(result.authorLabel).toBe('author label');
  expect(result.authorDisabled).toBe(true);
  expect(result.anchors).toEqual(['one', 'two', 'scroll', 'four']);
  expect(result.scrollArea).toBe(true);
  expect(result.tabIndex).toBe(-1);

  // destroy는 다시 호출해도 아무 것도 바꾸지 않는다.
  await page.evaluate(() => window.fullscroll.destroy());
});

test('keeps focus out of inert routes and restores it after destroy', async ({ page }) => {
  await openFixture(page);

  await page.locator('#one-button').focus();
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('one-button');

  await page.evaluate(() => window.fullscroll.moveTo('two'));
  await expect(page.locator('#page-one')).toHaveAttribute('inert', '');
  expect(await page.locator('#page-two').getAttribute('inert')).toBeNull();

  // 비활성 경로의 버튼은 inert에 가려 포커스를 받지 못한다.
  const blocked = await page.evaluate(() => {
    document.activeElement?.blur?.();
    document.getElementById('one-button').focus();
    return document.activeElement?.id ?? null;
  });
  expect(blocked).not.toBe('one-button');

  // destroy는 런타임 inert를 제거하므로 작성자 마크업이 다시 포커스를 받는다.
  await page.evaluate(() => window.fullscroll.destroy());
  const restored = await page.evaluate(() => {
    document.getElementById('one-button').focus();
    return {
      active: document.activeElement?.id ?? null,
      inertCount: document.querySelectorAll('[inert]').length,
    };
  });
  expect(restored.active).toBe('one-button');
  expect(restored.inertCount).toBe(0);
});

test('removes transitions when reduced motion is preferred', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFixture(page);

  const durations = await page.locator('.fs-vertical-wrapper').evaluate((element) =>
    getComputedStyle(element)
      .transitionDuration.split(',')
      .map((value) => Number.parseFloat(value)),
  );

  expect(durations.every((value) => value === 0)).toBe(true);
});

test('skips the inert route in tab order after moving', async ({ page }) => {
  await openFixture(page);

  await page.locator('#one-button').focus();
  await page.evaluate(() => window.fullscroll.moveTo('two'));
  await expect(page.locator('#page-one')).toHaveAttribute('inert', '');

  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('two-button');
});
