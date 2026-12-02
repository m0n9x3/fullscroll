import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFlowObserver } from '../src/geometry.js';

class FakeResizeObserver {
  static instances = [];

  constructor(callback) {
    this.callback = callback;
    this.targets = new Set();
    this.disconnected = false;
    FakeResizeObserver.instances.push(this);
  }

  observe(target) {
    this.targets.add(target);
  }

  unobserve(target) {
    this.targets.delete(target);
  }

  disconnect() {
    this.disconnected = true;
    this.targets.clear();
  }

  emit(target, width, height) {
    this.callback([{ target, contentRect: { width, height } }], this);
  }
}

function createElement() {
  const element = document.createElement('section');
  document.body.append(element);
  return element;
}

beforeEach(() => {
  FakeResizeObserver.instances = [];
  globalThis.ResizeObserver = FakeResizeObserver;
});

afterEach(() => {
  delete globalThis.ResizeObserver;
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createFlowObserver', () => {
  it('returns null without ResizeObserver support', () => {
    delete globalThis.ResizeObserver;
    const element = createElement();

    expect(createFlowObserver({ elements: [element], onResize: vi.fn(), onWarn: vi.fn() })).toBe(
      null,
    );
  });

  it('ignores the priming callback and unchanged sizes', () => {
    const element = createElement();
    const onResize = vi.fn();
    createFlowObserver({ elements: [element], onResize, onWarn: vi.fn() });
    const observer = FakeResizeObserver.instances[0];

    observer.emit(element, 800, 200);
    observer.emit(element, 800, 200);
    observer.emit(element, 800, 200);

    expect(onResize).not.toHaveBeenCalled();
  });

  it('recalculates once for a size change', () => {
    const element = createElement();
    const onResize = vi.fn();
    createFlowObserver({ elements: [element], onResize, onWarn: vi.fn() });
    const observer = FakeResizeObserver.instances[0];

    observer.emit(element, 800, 200);
    observer.emit(element, 800, 240);

    expect(onResize).toHaveBeenCalledTimes(1);
  });

  it('throttles a burst of changes into trailing updates', () => {
    vi.useFakeTimers();
    const element = createElement();
    const onResize = vi.fn();
    createFlowObserver({ elements: [element], onResize, onWarn: vi.fn() });
    const observer = FakeResizeObserver.instances[0];

    observer.emit(element, 800, 200);
    observer.emit(element, 800, 210);
    expect(onResize).toHaveBeenCalledTimes(1);

    // 스로틀 구간 안의 변화는 한 번으로 합쳐진다.
    observer.emit(element, 800, 220);
    observer.emit(element, 800, 230);
    expect(onResize).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(100);
    expect(onResize).toHaveBeenCalledTimes(2);
  });

  it('skips hidden elements but picks them up when they appear', () => {
    const element = createElement();
    const onResize = vi.fn();
    createFlowObserver({ elements: [element], onResize, onWarn: vi.fn() });
    const observer = FakeResizeObserver.instances[0];

    observer.emit(element, 0, 0);
    observer.emit(element, 0, 0);
    expect(onResize).not.toHaveBeenCalled();

    observer.emit(element, 800, 240);
    expect(onResize).toHaveBeenCalledTimes(1);
  });

  it('stops notifying after disconnect', () => {
    const element = createElement();
    const onResize = vi.fn();
    const handle = createFlowObserver({ elements: [element], onResize, onWarn: vi.fn() });
    const observer = FakeResizeObserver.instances[0];

    observer.emit(element, 800, 200);
    handle.disconnect();
    observer.emit(element, 800, 240);

    expect(observer.disconnected).toBe(true);
    expect(onResize).not.toHaveBeenCalled();
  });

  it('reports callback failures through warn instead of throwing', () => {
    const element = createElement();
    const onWarn = vi.fn();
    createFlowObserver({
      elements: [element],
      onResize: () => {
        throw new Error('layout failed');
      },
      onWarn,
    });
    const observer = FakeResizeObserver.instances[0];

    observer.emit(element, 800, 200);
    expect(() => observer.emit(element, 800, 240)).not.toThrow();
    expect(onWarn).toHaveBeenCalledTimes(1);
    expect(onWarn.mock.calls[0][0]).toContain('layout failed');
  });
});
