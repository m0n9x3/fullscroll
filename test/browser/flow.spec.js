import { expect, test } from '@playwright/test';

const VIEWPORT = { width: 1024, height: 720 };
const TOLERANCE = 2;

async function openFlowFixture(page) {
  await page.goto('/test/browser/flow-fixture.html');
  await expect(page.locator('[fs]')).toHaveAttribute('fs-ready', '');
  await page.waitForFunction(() => window.fullscroll?.state?.active === true);
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'start');
}

async function moveTo(page, anchor) {
  await page.evaluate((target) => window.fullscroll.moveTo(target), anchor);
}

function box(page, selector) {
  return page.evaluate((target) => {
    const element = document.querySelector(target);
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      bottom: rect.bottom,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    };
  }, selector);
}

test('keeps a vertical fs-flow page at its natural height', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'flow');
  await expect(page.locator('[fs]')).toHaveAttribute('fs-view', 'flow');

  const flow = await box(page, '#flow-natural');
  // 콘텐츠가 200px이므로 페이지도 화면이 아니라 콘텐츠 높이를 따른다.
  expect(Math.abs(flow.height - 200)).toBeLessThanOrEqual(TOLERANCE);
  expect(flow.scrollHeight).toBeLessThanOrEqual(flow.clientHeight + 1);
  expect(Math.abs(flow.top)).toBeLessThanOrEqual(TOLERANCE);

  // 다음 페이지는 자연 높이 바로 뒤에서 시작해 남은 화면에 보인다.
  const next = await box(page, '#flow-horizon');
  expect(Math.abs(next.top - flow.height)).toBeLessThanOrEqual(TOLERANCE);
  const visible = Math.min(VIEWPORT.height, next.bottom) - Math.max(0, next.top);
  expect(visible).toBeGreaterThanOrEqual(VIEWPORT.height - flow.height - TOLERANCE);
});

test('keeps a horizon fs-flow slide at its natural width', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'horizon');
  await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));

  const narrow = await box(page, '#narrow-slide');
  // fs-flow="prev,next"는 "1 | 2" 뷰다: 컴패니언이 왼쪽에 남고 flow 슬라이드가 오른쪽에 붙는다.
  expect(Math.abs(narrow.width - 420)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(narrow.left - (VIEWPORT.width - 420))).toBeLessThanOrEqual(TOLERANCE);

  const wrapper = await box(page, '#flow-horizon > .fs-horizon-wrapper');
  expect(Math.abs(wrapper.width - VIEWPORT.width)).toBeLessThanOrEqual(TOLERANCE);

  // 왼쪽 컴패니언은 화면 끝까지 이어지고, 일반 슬라이드는 화면 폭을 유지한다.
  const wide = await box(page, '#wide-slide');
  expect(Math.abs(wide.width - VIEWPORT.width)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(wide.left + wide.width - narrow.left)).toBeLessThanOrEqual(TOLERANCE);
});

test('aligns the footer stage and restores it after leaving', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'footer');

  const footer = await box(page, '#flow-footer');
  expect(Math.abs(footer.height - 120)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(footer.bottom - VIEWPORT.height)).toBeLessThanOrEqual(TOLERANCE);

  // stage는 footer 높이만큼 위로 당겨져 footer 하단이 뷰포트 하단에 맞는다.
  const stage = await box(page, '.fs-footer-stage');
  expect(Math.abs(stage.top + footer.height)).toBeLessThanOrEqual(TOLERANCE);

  await moveTo(page, 'flow');
  const stageAfter = await box(page, '.fs-footer-stage');
  expect(Math.abs(stageAfter.top)).toBeLessThanOrEqual(TOLERANCE);

  const footerAfter = await box(page, '#flow-footer');
  expect(Math.abs(footerAfter.top - VIEWPORT.height)).toBeLessThanOrEqual(TOLERANCE);
});
