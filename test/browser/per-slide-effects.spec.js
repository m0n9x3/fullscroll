import { expect, test } from '@playwright/test';

const TOLERANCE = 1.5;
const FIXTURE = '/test/browser/per-slide-effects-fixture.html';

async function ready(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto(FIXTURE);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-ready', '');
  await page.waitForFunction(() => window.fullscroll?.state?.active === true);
  return errors;
}

async function moveTo(page, anchor) {
  await page.evaluate((target) => window.fullscroll.moveTo(target), anchor);
}

test('applies each page effect to the transition into that page', async ({ page }) => {
  const errors = await ready(page);
  const root = page.locator('[fs]');

  await expect(root).toHaveAttribute('fs-effect-active', 'slide');

  await moveTo(page, 'p2');
  await expect(page.locator('#p2')).toHaveClass(/swiper-slide-active/);
  await expect(root).toHaveAttribute('fs-effect-active', 'zoom');
  await expect(page.locator('#p2')).toHaveCSS('opacity', '1');

  const zoom = await page.evaluate(() => {
    const params = window.fullscroll.rootSwiper.params.creativeEffect;
    const rect = document.querySelector('#p2').getBoundingClientRect();
    return { prevScale: params.prev.scale, nextScale: params.next.scale, top: rect.top };
  });
  expect(zoom.prevScale).toBe(0.65);
  expect(zoom.nextScale).toBe(1.25);
  expect(Math.abs(zoom.top)).toBeLessThanOrEqual(TOLERANCE);

  await moveTo(page, 'p1');
  await expect(root).toHaveAttribute('fs-effect-active', 'fade');
  const fade = await page.evaluate(() => {
    const params = window.fullscroll.rootSwiper.params.creativeEffect;
    const opacity = Number(getComputedStyle(document.querySelector('#p1')).opacity);
    return { opacity: params.next.opacity, translate: params.next.translate, actual: opacity };
  });
  expect(fade.opacity).toBe(0);
  expect(fade.translate).toEqual([0, 0, 0]);
  expect(fade.actual).toBeGreaterThan(0.98);
  expect(errors).toEqual([]);
});

test('starts a per-page slide transition from the next position', async ({ page }) => {
  await ready(page);
  await moveTo(page, 'p2');

  const sample = await page.evaluate(async () => {
    const target = document.querySelector('#p3');
    const height = window.innerHeight;
    const pending = window.fullscroll.moveTo('p3');
    const start = {
      top: target.getBoundingClientRect().top,
      opacity: Number(getComputedStyle(target).opacity),
    };
    await pending;
    return {
      height,
      start,
      end: {
        top: target.getBoundingClientRect().top,
        opacity: Number(getComputedStyle(target).opacity),
      },
    };
  });

  expect(sample.start.top).toBeGreaterThan(sample.height * 0.5);
  expect(sample.start.opacity).toBeGreaterThan(0.9);
  expect(Math.abs(sample.end.top)).toBeLessThanOrEqual(TOLERANCE);
  expect(sample.end.opacity).toBeGreaterThan(0.98);
});

test('applies the blur filter for a page that asks for it', async ({ page }) => {
  await ready(page);
  await moveTo(page, 'p4');

  await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', 'blur');
  await expect(page.locator('#p4')).toHaveCSS('filter', 'blur(0px)');
  await expect(page.locator('#p3')).toHaveCSS('filter', 'blur(24px)');
});

test('skips the transition and the blur filter under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await ready(page);

  await moveTo(page, 'p4');

  await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', 'blur');
  await expect(page.locator('#p3')).toHaveCSS('filter', 'none');
  await expect(page.locator('#p4')).toHaveCSS('filter', 'none');
  expect(errors).toEqual([]);
});

test('keeps the axis default when entering a group without an effect', async ({ page }) => {
  const errors = await ready(page);
  const root = page.locator('[fs]');

  await moveTo(page, 'n');

  await expect(page.locator('#n1')).toHaveClass(/swiper-slide-active/);
  await expect(root).toHaveAttribute('fs-effect-active', 'slide');

  const state = await page.evaluate(() => {
    const params = window.fullscroll.rootSwiper.params.creativeEffect;
    const left = document.querySelector('#n1').getBoundingClientRect().left;
    return {
      translate: params.next.translate,
      scale: params.next.scale,
      opacity: params.next.opacity,
      left,
    };
  });
  expect(state.translate).toEqual([0, '100%', 0]);
  expect(state.scale).toBe(1);
  expect(state.opacity).toBe(1);
  expect(Math.abs(state.left)).toBeLessThanOrEqual(TOLERANCE);
  expect(errors).toEqual([]);
});

test('uses the group effect for a card without its own effect', async ({ page }) => {
  await ready(page);
  await moveTo(page, 'h');
  await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));
  await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));

  await expect(page.locator('#h3')).toHaveClass(/swiper-slide-active/);
  await expect(page.locator('#h')).toHaveAttribute('fs-effect-active', 'zoom');

  const left = await page.evaluate(
    () => document.querySelector('#h3').getBoundingClientRect().left,
  );
  expect(Math.abs(left)).toBeLessThanOrEqual(TOLERANCE);
});

test('waits for the gesture to end before committing a touch move', async ({ page }) => {
  const errors = await ready(page);

  const during = await page.evaluate(() => {
    const root = document.querySelector('[fs]');
    if (typeof Touch !== 'function' || typeof TouchEvent !== 'function') return null;

    try {
      const point = (y) =>
        new Touch({ identifier: 1, target: root, clientX: 200, clientY: y });
      root.dispatchEvent(
        new TouchEvent('touchstart', {
          bubbles: true,
          cancelable: true,
          touches: [point(500)],
          targetTouches: [point(500)],
          changedTouches: [point(500)],
        }),
      );
    } catch {
      // 터치 이벤트를 만들 수 없는 엔진에서는 이 검사를 건너뜁니다.
      return null;
    }

    return {
      moving: window.fullscroll.state.moving,
      index: window.fullscroll.state.currentIndex,
    };
  });
  test.skip(during === null, 'touch 이벤트를 만들 수 없는 브라우저입니다.');
  expect(during.moving).toBe(false);
  expect(during.index).toBe(0);

  await page.evaluate(() => {
    const root = document.querySelector('[fs]');
    const point = new Touch({ identifier: 1, target: root, clientX: 200, clientY: 100 });
    root.dispatchEvent(
      new TouchEvent('touchend', {
        bubbles: true,
        cancelable: true,
        touches: [],
        targetTouches: [],
        changedTouches: [point],
      }),
    );
  });

  await expect(page.locator('#p2')).toHaveClass(/swiper-slide-active/);
  expect(errors).toEqual([]);
});

test('settles effects on an RTL document', async ({ page }) => {
  const errors = await ready(page);

  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
    window.fullscroll.refresh();
  });
  await expect(page.locator('[fs]')).toHaveAttribute('fs-ready', '');

  await moveTo(page, 'p2');
  await expect(page.locator('#p2')).toHaveClass(/swiper-slide-active/);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', 'zoom');

  await moveTo(page, 'h');
  await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));
  await expect(page.locator('#h2')).toHaveClass(/swiper-slide-active/);
  const left = await page.evaluate(
    () => document.querySelector('#h2').getBoundingClientRect().left,
  );
  expect(Math.abs(left)).toBeLessThanOrEqual(TOLERANCE);
  expect(errors).toEqual([]);
});

test('applies per-card effects inside a horizontal group', async ({ page }) => {
  const errors = await ready(page);
  const horizon = page.locator('#h');

  await expect(horizon).toHaveAttribute('fs-effect-active', 'zoom');
  await moveTo(page, 'h');
  await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', 'zoom');
  await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));

  await expect(page.locator('#h2')).toHaveClass(/swiper-slide-active/);
  await expect(horizon).toHaveAttribute('fs-effect-active', 'depth');
  await expect(page.locator('#h2')).toHaveCSS('opacity', '1');

  const depth = await page.evaluate(() => {
    const params = [...window.fullscroll.horizons.values()][0].swiper.params.creativeEffect;
    const rect = document.querySelector('#h2').getBoundingClientRect();
    return { prevScale: params.prev.scale, nextTranslate: params.next.translate, left: rect.left };
  });
  expect(depth.prevScale).toBe(0.88);
  expect(depth.nextTranslate).toEqual(['94%', 0, -80]);
  expect(Math.abs(depth.left)).toBeLessThanOrEqual(TOLERANCE);
  expect(errors).toEqual([]);
});

test('resets the hinge when a page effect hands over to flip', async ({ page }) => {
  const errors = await ready(page);

  await page.evaluate(() => {
    window.fullscroll.setEffect('p4', 'flip');
    window.fullscroll.setEffect('p5', 'page');
  });

  await moveTo(page, 'p5');
  const hinge = await page.evaluate(
    () => document.querySelector('#p4').style.transformOrigin,
  );
  // Firefox는 세 번째 z 값을 덧붙여 'center top 0px'로 직렬화합니다.
  expect(hinge).toMatch(/^center top( 0px)?$/);

  await moveTo(page, 'p4');

  await expect(page.locator('#p4')).toHaveClass(/swiper-slide-active/);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', 'flip');

  const mixed = await page.evaluate(() => ({
    origin: document.querySelector('#p4').style.transformOrigin,
    rotate: window.fullscroll.rootSwiper.params.creativeEffect.next.rotate,
  }));
  expect(mixed.origin).toMatch(/^center center( 0px)?$/);
  expect(mixed.rotate).toEqual([110, 0, 0]);
  expect(errors).toEqual([]);
});

test('swaps a page to a pure preset pair at runtime', async ({ page }) => {
  const errors = await ready(page);

  await page.evaluate(() => window.fullscroll.setEffect('p5', 'flip'));
  await moveTo(page, 'p5');

  await expect(page.locator('#p5')).toHaveClass(/swiper-slide-active/);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', 'flip');

  const state = await page.evaluate(() => {
    const params = window.fullscroll.rootSwiper.params.creativeEffect;
    return {
      rotate: params.next.rotate,
      translate: params.next.translate,
      left: document.querySelector('#p5').getBoundingClientRect().left,
    };
  });
  expect(state.rotate).toEqual([110, 0, 0]);
  expect(state.translate).toEqual([0, 0, -260]);
  expect(Math.abs(state.left)).toBeLessThanOrEqual(TOLERANCE);
  expect(errors).toEqual([]);
});
