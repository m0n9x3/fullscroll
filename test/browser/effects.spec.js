import { expect, test } from '@playwright/test';

const TOLERANCE = 1.5;
const EFFECTS = ['slide', 'fade', 'blur', 'creative', 'depth', 'layers', 'zoom'];

async function expectActiveSlide(page, selector) {
  const slide = page.locator(selector);
  await expect(slide).toHaveClass(/swiper-slide-active/);
  await expect(slide).toHaveCSS('opacity', '1');
}

function slideState(page, selector) {
  return page.evaluate((target) => {
    const element = document.querySelector(target);
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      opacity: Number(style.opacity),
      filter: style.filter,
    };
  }, selector);
}

for (const effect of EFFECTS) {
  test(`applies the ${effect} effect to vertical and horizontal routes`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(`/test/browser/effects-fixture.html?effect=${effect}`);
    await expect(page.locator('[fs]')).toHaveAttribute('fs-ready', '');
    await page.waitForFunction(() => window.fullscroll?.state?.active === true);
    await expect(page.locator('[fs]')).toHaveAttribute('fs-effect-active', effect);

    const viewport = page.viewportSize();
    await page.evaluate(() => window.fullscroll.moveTo('v2'));
    await expectActiveSlide(page, '#v2');
    const vertical = await slideState(page, '#v2');
    expect(Math.abs(vertical.top)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(vertical.left)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(vertical.width - viewport.width)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(vertical.height - viewport.height)).toBeLessThanOrEqual(TOLERANCE);
    expect(vertical.opacity).toBeGreaterThan(0.98);

    if (effect === 'blur') {
      // 활성 슬라이드는 선명하고, 이전 슬라이드만 흐려진다.
      expect(vertical.filter).toBe('blur(0px)');
      const previous = await slideState(page, '#v1');
      expect(previous.filter).toBe('blur(24px)');
      expect(previous.opacity).toBeLessThan(0.02);
    }

    await page.evaluate(() => window.fullscroll.moveTo('h'));
    await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));
    await expectActiveSlide(page, '#h2');
    const horizontal = await slideState(page, '#h2');
    expect(Math.abs(horizontal.left)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(horizontal.width - viewport.width)).toBeLessThanOrEqual(TOLERANCE);
    expect(horizontal.opacity).toBeGreaterThan(0.98);
    await expect(page.locator('#horizon')).toHaveAttribute('fs-effect-active', effect);

    if (effect === 'blur') {
      expect(horizontal.filter).toBe('blur(0px)');
      expect((await slideState(page, '#h1')).filter).toBe('blur(24px)');
    }

    expect(errors).toEqual([]);
  });
}
