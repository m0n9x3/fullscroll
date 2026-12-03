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
