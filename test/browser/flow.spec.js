import { expect, test } from '@playwright/test';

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
  const viewport = page.viewportSize();
  const next = await box(page, '#flow-horizon');
  expect(Math.abs(next.top - flow.height)).toBeLessThanOrEqual(TOLERANCE);
  const visible = Math.min(viewport.height, next.bottom) - Math.max(0, next.top);
  expect(visible).toBeGreaterThanOrEqual(viewport.height - flow.height - TOLERANCE);
});

test('keeps a horizon fs-flow slide at its natural width', async ({ page }) => {
  // 픽스처의 자연 너비(420px)가 뷰포트보다 크면 슬라이드가 화면 폭으로 제한되므로,
  // 이 계약은 420px 이상 뷰포트에서만 검증한다.
  test.skip(page.viewportSize().width < 420, '뷰포트가 420px보다 좁습니다.');
  await openFlowFixture(page);
  await moveTo(page, 'horizon');
  await page.evaluate(() => window.fullscroll.nextWithinHorizon('spec'));

  const viewport = page.viewportSize();
  const narrow = await box(page, '#narrow-slide');
  // fs-flow="prev,next"는 "1 | 2" 뷰다: 컴패니언이 왼쪽에 남고 flow 슬라이드가 오른쪽에 붙는다.
  expect(Math.abs(narrow.width - 420)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(narrow.left - (viewport.width - 420))).toBeLessThanOrEqual(TOLERANCE);

  const wrapper = await box(page, '#flow-horizon > .fs-horizon-wrapper');
  expect(Math.abs(wrapper.width - viewport.width)).toBeLessThanOrEqual(TOLERANCE);

  // 왼쪽 컴패니언은 화면 끝까지 이어지고, 일반 슬라이드는 화면 폭을 유지한다.
  const wide = await box(page, '#wide-slide');
  expect(Math.abs(wide.width - viewport.width)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(wide.left + wide.width - narrow.left)).toBeLessThanOrEqual(TOLERANCE);
});

test('aligns the footer stage and restores it after leaving', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'footer');

  const viewport = page.viewportSize();
  const footer = await box(page, '#flow-footer');
  expect(Math.abs(footer.height - 120)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(footer.bottom - viewport.height)).toBeLessThanOrEqual(TOLERANCE);

  // stage는 footer 높이만큼 위로 당겨져 footer 하단이 뷰포트 하단에 맞는다.
  const stage = await box(page, '.fs-footer-stage');
  expect(Math.abs(stage.top + footer.height)).toBeLessThanOrEqual(TOLERANCE);

  await moveTo(page, 'flow');
  const stageAfter = await box(page, '.fs-footer-stage');
  expect(Math.abs(stageAfter.top)).toBeLessThanOrEqual(TOLERANCE);

  const footerAfter = await box(page, '#flow-footer');
  expect(Math.abs(footerAfter.top - viewport.height)).toBeLessThanOrEqual(TOLERANCE);
});

function countUpdates(page) {
  return page.evaluate(() => {
    window.__layoutCount = 0;
    window.__updateCount = 0;
    window.fullscroll.root.addEventListener('fullscroll:layout', () => {
      window.__layoutCount += 1;
    });
    const swiper = window.fullscroll.rootSwiper;
    const original = swiper.update.bind(swiper);
    swiper.update = (...args) => {
      window.__updateCount += 1;
      return original(...args);
    };
  });
}

function updateCounts(page) {
  return page.evaluate(() => ({
    updates: window.__updateCount,
    layouts: window.__layoutCount,
  }));
}

test('recalculates flow geometry when content grows', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'flow');
  await page.waitForTimeout(200);
  await countUpdates(page);

  await page.evaluate(() => {
    const block = document.createElement('div');
    block.style.height = '40px';
    document.querySelector('#flow-natural').append(block);
  });

  await expect
    .poll(() =>
      page.evaluate(() =>
        Math.round(document.querySelector('#flow-natural').getBoundingClientRect().height),
      ),
    )
    .toBe(240);

  // 크기 변경과 FullScroll의 100ms 스로틀 갱신은 별개이므로 갱신 완료를 기다립니다.
  await expect
    .poll(() => page.evaluate(() => window.__updateCount))
    .toBeGreaterThan(0);

  const next = await box(page, '#flow-horizon');
  expect(Math.abs(next.top - 240)).toBeLessThanOrEqual(TOLERANCE);
  expect(await page.evaluate(() => window.fullscroll.state.current.anchor)).toBe('flow');

  const counts = await updateCounts(page);
  expect(counts.updates).toBeGreaterThan(0);
  expect(counts.updates).toBeLessThanOrEqual(3);
  expect(counts.layouts).toBe(counts.updates);

  // 갱신이 스스로를 다시 호출하지 않는다.
  await page.waitForTimeout(400);
  expect((await updateCounts(page)).updates).toBe(counts.updates);
});

test('recalculates after a late image load', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'flow');
  await page.evaluate(() => {
    const image = document.createElement('img');
    image.alt = '';
    image.width = 120;
    image.style.display = 'block';
    image.src =
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>';
    document.querySelector('#flow-natural').append(image);
  });

  await expect
    .poll(() =>
      page.evaluate(() =>
        Math.round(document.querySelector('#flow-natural').getBoundingClientRect().height),
      ),
    )
    .toBe(280);

  const next = await box(page, '#flow-horizon');
  expect(Math.abs(next.top - 280)).toBeLessThanOrEqual(TOLERANCE);
});

test('stays idle on a settled flow page', async ({ page }) => {
  await openFlowFixture(page);
  await moveTo(page, 'flow');
  await page.waitForTimeout(300);

  const updates = await page.evaluate(async () => {
    const swiper = window.fullscroll.rootSwiper;
    const original = swiper.update.bind(swiper);
    let runs = 0;
    swiper.update = (...args) => {
      runs += 1;
      return original(...args);
    };
    await new Promise((resolve) => setTimeout(resolve, 600));
    return runs;
  });

  expect(updates).toBe(0);
});
