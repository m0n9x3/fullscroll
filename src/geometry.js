/**
 * `[fs-flow]` 요소의 자연 크기 변화를 감시합니다. ResizeObserver가 없는 환경(jsdom 등)에서는
 * null을 돌려주고, 호출자는 기존처럼 수동 `refresh()` 경로를 유지합니다.
 *
 * 갱신은 100ms 스로틀로 합쳐 초당 10회를 넘지 않습니다. observer 콜백은 실제로 크기가 바뀐
 * 경우에만 발생하고, FullScroll의 갱신은 대상 요소의 크기를 바꾸지 않으므로 스스로를 다시
 * 호출하지 않습니다.
 */
const MIN_DELTA = 1;
const THROTTLE = 100;

export function createFlowObserver({ elements, onResize, onWarn }) {
  if (typeof ResizeObserver === 'undefined' || elements.length === 0) return null;

  const sizes = new Map();
  let timer = 0;
  let lastRun = 0;
  let stopped = false;

  const run = () => {
    timer = 0;
    lastRun = Date.now();
    try {
      onResize();
    } catch (error) {
      onWarn(`레이아웃을 자동으로 갱신하지 못했습니다: ${error.message}`);
    }
  };

  const schedule = () => {
    if (stopped) return;
    const wait = THROTTLE - (Date.now() - lastRun);
    if (wait <= 0) {
      run();
      return;
    }
    if (!timer) timer = setTimeout(run, wait);
  };

  const observer = new ResizeObserver((entries) => {
    let changed = false;

    for (const entry of entries) {
      const target = entry.target;
      const previous = sizes.get(target);
      const next = {
        width: Math.round(entry.contentRect.width),
        height: Math.round(entry.contentRect.height),
      };
      sizes.set(target, next);

      // 첫 콜백은 기준값만 기록하고, 숨겨진(0×0) 요소는 갱신 대상에서 뺍니다.
      if (!previous || (!next.width && !next.height)) continue;
      if (
        Math.abs(previous.width - next.width) < MIN_DELTA &&
        Math.abs(previous.height - next.height) < MIN_DELTA
      ) {
        continue;
      }

      changed = true;
    }

    if (changed) schedule();
  });

  for (const element of elements) observer.observe(element);

  return {
    disconnect() {
      stopped = true;
      if (timer) clearTimeout(timer);
      timer = 0;
      observer.disconnect();
      sizes.clear();
    },
  };
}
