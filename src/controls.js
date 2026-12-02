import { captureAttributes, restoreAttributes } from './dom.js';

const CONTROL_SELECTOR =
  '[fs-prev], [fs-next], [fs-move], [fs-current], [fs-total], [fs-progress]';

function moveReference(element) {
  const direct = element.getAttribute('fs-move')?.trim();
  if (direct) return direct;

  const href = element.getAttribute('href');
  if (!href) return null;

  try {
    return new URL(href, document.baseURI).hash || null;
  } catch {
    return null;
  }
}

function isDisableable(element) {
  return element instanceof HTMLButtonElement || element instanceof HTMLInputElement;
}

function originalAttribute(snapshot, name) {
  return snapshot.attributes.find(([attribute]) => attribute === name)?.[1] ?? null;
}

export function createControls({ isActive, resolveRoute, onPrev, onNext, onMove, warn }) {
  const elements = Array.from(document.querySelectorAll(CONTROL_SELECTOR));
  const snapshots = new Map();
  const listeners = [];
  /** 컨트롤마다 FullScroll이 마지막으로 쓴 속성값. destroy에서 무엇을 되돌릴지 판단합니다. */
  const writes = new Map();

  for (const element of elements) {
    snapshots.set(element, {
      attributes: captureAttributes(element),
      childNodes: Array.from(element.childNodes),
    });
    writes.set(element, new Map());
  }

  const listen = (element, callback) => {
    element.addEventListener('click', callback);
    listeners.push([element, callback]);
  };

  /**
   * FullScroll이 쓴 값을 기록하고 반영합니다. `null`은 속성을 제거한 상태를 뜻합니다.
   */
  function writeAttribute(element, name, value) {
    writes.get(element)?.set(name, value);
    if (value === null) {
      element.removeAttribute(name);
      return;
    }
    element.setAttribute(name, value);
  }

  /** `null`이면 작성자가 원래 쓰던 값으로 돌아갑니다. */
  function setValueState(element, snapshot, name, value) {
    writeAttribute(element, name, value ?? originalAttribute(snapshot, name));
  }

  elements.filter((element) => element.hasAttribute('fs-prev')).forEach((element) => {
    listen(element, (event) => {
      if (!isActive() || element.getAttribute('aria-disabled') === 'true') {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      onPrev();
    });
  });

  elements.filter((element) => element.hasAttribute('fs-next')).forEach((element) => {
    listen(element, (event) => {
      if (!isActive() || element.getAttribute('aria-disabled') === 'true') {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      onNext();
    });
  });

  const moves = elements
    .filter((element) => element.hasAttribute('fs-move'))
    .map((element) => {
      const reference = moveReference(element);
      const routeIndex = reference ? resolveRoute(reference) : null;
      if (routeIndex === null) {
        warn(`fs-move 대상을 찾을 수 없습니다: ${reference ?? '(비어 있음)'}`);
      }

      listen(element, (event) => {
        if (!isActive() || routeIndex === null) return;
        event.preventDefault();
        onMove(routeIndex);
      });

      return { element, routeIndex };
    });

  function sync({ active, currentIndex, total }) {
    const safeTotal = Math.max(0, total);
    const humanIndex = safeTotal === 0 ? 0 : currentIndex + 1;
    const ratio = safeTotal === 0 ? 0 : humanIndex / safeTotal;

    for (const element of elements) {
      const snapshot = snapshots.get(element);

      if (element.hasAttribute('fs-current')) {
        element.replaceChildren(String(humanIndex));
      }

      if (element.hasAttribute('fs-total')) {
        element.replaceChildren(String(safeTotal));
      }

      if (element.hasAttribute('fs-progress')) {
        element.style.setProperty('--fs-progress', String(ratio));
        setValueState(element, snapshot, 'aria-valuemin', '1');
        setValueState(element, snapshot, 'aria-valuemax', String(safeTotal));
        setValueState(element, snapshot, 'aria-valuenow', String(humanIndex));
        setValueState(element, snapshot, 'aria-valuetext', `${humanIndex} / ${safeTotal}`);

        if (element instanceof HTMLProgressElement) {
          writeAttribute(element, 'max', String(safeTotal || 1));
          writeAttribute(element, 'value', String(humanIndex));
        } else if (!element.hasAttribute('role')) {
          writeAttribute(element, 'role', 'progressbar');
        }
      }

      if (element.hasAttribute('fs-prev') || element.hasAttribute('fs-next')) {
        const authorDisabled =
          originalAttribute(snapshot, 'disabled') !== null ||
          originalAttribute(snapshot, 'aria-disabled') === 'true';
        const unavailable =
          !active ||
          authorDisabled ||
          safeTotal === 0 ||
          element.hasAttribute('fs-prev') && currentIndex <= 0 ||
          element.hasAttribute('fs-next') && currentIndex >= safeTotal - 1;

        setValueState(element, snapshot, 'aria-disabled', unavailable ? 'true' : null);
        if (isDisableable(element)) {
          writeAttribute(element, 'disabled', unavailable ? '' : null);
        }
      }
    }

    for (const { element, routeIndex } of moves) {
      const snapshot = snapshots.get(element);
      setValueState(
        element,
        snapshot,
        'aria-current',
        routeIndex !== null && routeIndex === currentIndex ? 'page' : null,
      );
    }
  }

  /**
   * FullScroll이 쓴 속성만 되돌립니다. 작성자나 다른 라이브러리가 런타임 중 덮어쓴 값은
   * 그대로 두어 destroy가 작성자 변경을 지우지 않게 합니다.
   */
  function restoreWrittenAttributes(element, snapshot) {
    const record = writes.get(element);
    if (!record) return;

    for (const [name, written] of record) {
      if (element.getAttribute(name) !== written) continue;

      const original = originalAttribute(snapshot, name);
      if (original === null) element.removeAttribute(name);
      else element.setAttribute(name, original);
    }
  }

  function destroy() {
    listeners.forEach(([element, callback]) => element.removeEventListener('click', callback));
    for (const [element, snapshot] of snapshots) {
      restoreWrittenAttributes(element, snapshot);
      restoreAttributes(element, snapshot.attributes);

      if (element.hasAttribute('fs-current') || element.hasAttribute('fs-total')) {
        element.replaceChildren(...snapshot.childNodes);
      }
    }
  }

  return { sync, destroy };
}
