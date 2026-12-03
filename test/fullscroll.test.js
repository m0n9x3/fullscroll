import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Swiper from 'swiper/bundle';
import FullScroll from '../src/fullscroll.js';
import { EFFECT_NAMES, creativeEffect, effectOptions } from '../src/effects.js';

const activeInstances = new Set();

class FakeSwiper {
  static instances = [];

  constructor(element, options = {}) {
    this.element = element;
    this.options = options;
    this.params = options;
    this.activeIndex = options.initialSlide ?? 0;
    this.listeners = new Map();
    this.destroyed = false;
    this.lastTranslate = null;
    FakeSwiper.instances.push(this);
  }

  on(name, callback) {
    const callbacks = this.listeners.get(name) ?? [];
    callbacks.push(callback);
    this.listeners.set(name, callbacks);
  }

  once(name, callback) {
    const wrapped = (...args) => {
      this.off(name, wrapped);
      callback(...args);
    };
    this.on(name, wrapped);
  }

  off(name, callback) {
    const callbacks = this.listeners.get(name) ?? [];
    this.listeners.set(
      name,
      callbacks.filter((item) => item !== callback),
    );
  }

  emit(name) {
    for (const callback of [...(this.listeners.get(name) ?? [])]) {
      callback();
    }
  }

  slideTo(index, duration = 0, runCallbacks = true) {
    this.activeIndex = index;
    if (duration > 0 && runCallbacks) {
      queueMicrotask(() => this.emit('transitionEnd'));
    }
  }

  isHorizontal() {
    return this.options.direction === 'horizontal';
  }

  maxTranslate() {
    return -10000;
  }

  translateTo(translate, duration = 0, runCallbacks = true) {
    this.lastTranslate = translate;
    if (duration > 0 && runCallbacks) {
      queueMicrotask(() => this.emit('transitionEnd'));
    }
  }

  update() {}

  destroy() {
    this.destroyed = true;
    this.listeners.clear();
  }
}

function mount(markup = `
  <main fs>
    <section fs-horizon fs-anchor="intro">
      <article>Intro 1</article>
      <article>Intro 2</article>
      <article>Intro 3</article>
    </section>
    <section fs-anchor="details"><div fs-scroll>Details</div></section>
    <div fs-page fs-anchor="outro">Outro</div>
  </main>
`) {
  document.body.innerHTML = markup;
  return document.querySelector('[fs]');
}

function create(root, options = {}) {
  const instance = new FullScroll(root, {
    Swiper: FakeSwiper,
    speed: 0,
    history: false,
    ...options,
  });
  activeInstances.add(instance);
  return instance;
}

function dispatchTouch(target, type, { id, x, y }) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const point = { identifier: id, clientX: x, clientY: y };
  Object.defineProperties(event, {
    touches: { value: type === 'touchend' ? [] : [point] },
    changedTouches: { value: [point] },
  });
  target.dispatchEvent(event);
}

beforeEach(() => {
  FakeSwiper.instances = [];
  window.history.replaceState({}, '', '/');
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
});

afterEach(() => {
  activeInstances.forEach((instance) => instance.destroy());
  activeInstances.clear();
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('FullScroll 1.4.0', () => {
  it('requires an external Swiper constructor', () => {
    const root = mount();
    const previousSwiper = globalThis.Swiper;
    delete globalThis.Swiper;

    expect(() => new FullScroll(root)).toThrow('Swiper가 필요합니다');
    globalThis.Swiper = previousSwiper;
  });

  it('applies FullScroll values over consumer Swiper options', () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="h"><article>A</article><article>B</article></section>
        <section fs-anchor="after">After</section>
      </main>
    `);
    create(root, {
      speed: 20,
      verticalSwiper: {
        direction: 'horizontal',
        initialSlide: 1,
        speed: 3000,
        slidesPerView: 2,
        allowTouchMove: true,
        simulateTouch: true,
        mousewheel: true,
        keyboard: true,
        observer: true,
        observeParents: true,
      },
      horizontalSwiper: {
        direction: 'vertical',
        initialSlide: 1,
        speed: 3000,
        slidesPerView: 2,
        allowTouchMove: true,
        simulateTouch: true,
        nested: false,
        mousewheel: true,
        keyboard: true,
        observer: true,
        observeParents: true,
      },
    });
    const [horizonSwiper, rootSwiper] = FakeSwiper.instances;

    expect(rootSwiper.options).toMatchObject({
      direction: 'vertical',
      initialSlide: 0,
      speed: 20,
      slidesPerView: 1,
      allowTouchMove: false,
      simulateTouch: false,
      mousewheel: false,
      keyboard: false,
      observer: false,
      observeParents: false,
    });
    expect(horizonSwiper.options).toMatchObject({
      direction: 'horizontal',
      initialSlide: 0,
      speed: 20,
      slidesPerView: 1,
      allowTouchMove: false,
      simulateTouch: false,
      nested: true,
      mousewheel: false,
      keyboard: false,
      observer: false,
      observeParents: false,
    });
  });

  it('lets a flow axis keep natural sizing at one slide per group', () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="flow" fs-flow>Flow</section>
        <section fs-anchor="after">After</section>
      </main>
    `);
    create(root, {
      speed: 20,
      verticalSwiper: { slidesPerView: 3, slidesPerGroup: 3 },
    });

    expect(FakeSwiper.instances[0].options).toMatchObject({
      slidesPerView: 'auto',
      slidesPerGroup: 1,
      slidesPerGroupAuto: false,
    });
  });

  it('rolls back DOM and registry state when runtime construction fails', () => {
    const root = mount();
    const originalMarkup = root.innerHTML;

    class FailingSwiper {
      constructor() {
        throw new Error('runtime failed');
      }
    }

    expect(() => new FullScroll(root, { Swiper: FailingSwiper })).toThrow('runtime failed');
    expect(FullScroll.get(root)).toBeNull();
    expect(root.innerHTML).toBe(originalMarkup);
    expect(root.hasAttribute('fs-ready')).toBe(false);
    expect(root.querySelector('.swiper-wrapper')).toBeNull();
  });

  it('rolls back every Swiper when initial Flow positioning fails', () => {
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <article fs-flow="next">Flow</article>
          <article>Companion</article>
        </section>
        <section>After</section>
      </main>
    `);
    const horizon = root.firstElementChild;
    const [flow, companion] = horizon.children;
    Object.defineProperty(horizon, 'clientWidth', { configurable: true, value: 800 });
    Object.defineProperties(flow, {
      offsetLeft: { configurable: true, value: 0 },
      offsetWidth: { configurable: true, value: 320 },
    });
    Object.defineProperties(companion, {
      offsetLeft: { configurable: true, value: 320 },
      offsetWidth: { configurable: true, value: 800 },
    });
    const originalMarkup = root.innerHTML;

    class FlowFailingSwiper extends FakeSwiper {
      translateTo(...args) {
        if (this.isHorizontal()) throw new Error('flow positioning failed');
        super.translateTo(...args);
      }
    }

    expect(() => new FullScroll(root, { Swiper: FlowFailingSwiper })).toThrow(
      'flow positioning failed',
    );
    expect(FullScroll.get(root)).toBeNull();
    expect(root.innerHTML).toBe(originalMarkup);
    expect(root.querySelector('.swiper-wrapper')).toBeNull();
    expect(FakeSwiper.instances).toHaveLength(2);
    expect(FakeSwiper.instances.every((swiper) => swiper.destroyed)).toBe(true);
  });

  it('returns the existing instance for the same root', () => {
    const root = mount();
    const instance = create(root);

    expect(new FullScroll(root, { Swiper: FakeSwiper })).toBe(instance);
    expect(FullScroll.get(root)).toBe(instance);
  });

  it('rejects nested fs-horizon markup', () => {
    const root = mount(`
      <main fs>
        <section>
          <div fs-horizon><div>A</div><div>B</div></div>
        </section>
      </main>
    `);

    expect(() => create(root)).toThrow('fs-horizon 중첩');
  });

  it('discovers direct pages and creates vertical and horizontal Swipers', () => {
    const root = mount();
    const instance = create(root);

    expect(instance.state.total).toBe(5);
    expect(FakeSwiper.instances).toHaveLength(2);
    expect(FakeSwiper.instances[0].options.direction).toBe('horizontal');
    expect(FakeSwiper.instances[1].options.direction).toBe('vertical');
    expect(root.querySelector(':scope > .fs-vertical-wrapper')).not.toBeNull();
    expect(root.querySelector('[fs-horizon] > .fs-horizon-wrapper')).not.toBeNull();
    expect(root.querySelectorAll('[fs-active]')).toHaveLength(2);
    expect(root.style.getPropertyValue('--fs-easing')).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
  });

  it('exposes the complete immutable public route list through state', () => {
    const root = mount();
    const instance = create(root);
    const { routes } = instance.state;

    expect(routes).toHaveLength(instance.state.total);
    expect(routes.map((route) => route.index)).toEqual([0, 1, 2, 3, 4]);
    expect(routes[0].slide).toBe(instance.state.current.slide);
    expect(Object.isFrozen(routes)).toBe(true);
    expect(Object.isFrozen(routes[0])).toBe(true);
  });

  it('keeps fs-overlay outside the horizontal wrapper, routes, and dots', () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="premium">
          <aside fs-overlay><button type="button">공용 버튼</button></aside>
          <article>Premium 1</article>
          <article>Premium 2</article>
          <article>Premium 3</article>
        </section>
      </main>
    `);
    const instance = create(root, { dots: true });
    const horizon = instance.horizons.get(0);
    const overlay = root.querySelector('[fs-overlay]');

    expect(instance.state.total).toBe(3);
    expect(horizon.slides).toHaveLength(3);
    expect(horizon.overlays).toEqual([overlay]);
    expect(overlay.parentElement).toBe(horizon.page);
    expect(overlay.closest('.fs-horizon-wrapper')).toBeNull();
    expect(root.querySelectorAll('.fs-nav-horizon .fs-dot')).toHaveLength(3);
  });

  it('supports multiple fs-overlay elements without changing slide count', () => {
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <header fs-overlay>Title</header>
          <article>One</article>
          <nav fs-overlay><button type="button">Next</button></nav>
          <article>Two</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = instance.horizons.get(0);

    expect(horizon.overlays).toHaveLength(2);
    expect(horizon.slides).toHaveLength(2);
    horizon.overlays.forEach((overlay) => {
      expect(overlay.parentElement).toBe(horizon.page);
      expect(overlay.closest('.fs-horizon-wrapper')).toBeNull();
    });
  });

  it('keeps the existing warning when overlays leave fewer than two slides', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <aside fs-overlay>Shared</aside>
          <article>Only slide</article>
        </section>
        <section>Next</section>
      </main>
    `);
    const instance = create(root);

    expect(warning).toHaveBeenCalledWith(expect.stringContaining('슬라이드가 2개 이상 필요합니다'));
    expect(instance.horizons.size).toBe(0);
    expect(instance.state.total).toBe(2);
    expect(root.querySelector('.fs-horizon-wrapper')).toBeNull();
  });

  it('moves to real horizontal slide indexes without an overlay offset', async () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="premium">
          <aside fs-overlay>Shared</aside>
          <article id="premium-one">One</article>
          <article id="premium-two">Two</article>
          <article id="premium-three">Three</article>
        </section>
      </main>
    `);
    const instance = create(root);

    await instance.moveTo('premium', 1);

    expect(instance.state.current.slideIndex).toBe(1);
    expect(instance.state.current.slide).toBe(root.querySelector('#premium-two'));
    expect(instance.horizons.get(0).swiper.activeIndex).toBe(1);
  });

  it('applies named effects to full-view root and horizontal groups', () => {
    const root = mount(`
      <main fs fs-effect="fade">
        <section fs-horizon fs-effect="depth">
          <article>One</article><article>Two</article>
        </section>
        <section>Three</section>
      </main>
    `);
    create(root);

    expect(FakeSwiper.instances[0].options.effect).toBe('creative');
    expect(FakeSwiper.instances[0].options.creativeEffect.prev.translate).toEqual([0, 0, -520]);
    expect(FakeSwiper.instances[0].options.creativeEffect.prev.scale).toBe(0.88);
    expect(FakeSwiper.instances[0].options.creativeEffect.next.translate).toEqual(['94%', 0, -80]);
    expect(FakeSwiper.instances[1].options.effect).toBe('creative');
    expect(FakeSwiper.instances[1].options.creativeEffect.prev.opacity).toBe(0);
    expect(FakeSwiper.instances[1].options.creativeEffect.next.opacity).toBe(0);
  });

  it('uses the vertical axis for creative presets on the root Swiper', () => {
    const root = mount(`
      <main fs fs-effect="layers">
        <section>One</section><section>Two</section>
      </main>
    `);
    create(root);

    expect(FakeSwiper.instances[0].options.effect).toBe('creative');
    expect(FakeSwiper.instances[0].options.creativeEffect.next.translate).toEqual([0, '110%', -260]);
    expect(FakeSwiper.instances[0].options.creativeEffect.prev.translate).toEqual([0, '-110%', -260]);
  });

  it('mounts the creative engine when pages declare their own effect', () => {
    const root = mount(`
      <main fs fs-effect="slide">
        <section fs-anchor="one" fs-effect="fade">One</section>
        <section fs-anchor="two" fs-effect="zoom">Two</section>
        <section fs-anchor="three">Three</section>
      </main>
    `);
    const instance = create(root);

    expect(instance.routes.map((route) => route.effect)).toEqual(['fade', 'zoom', null]);
    expect(instance.runtime.perSlideRoot).toBe(true);
    expect(FakeSwiper.instances[0].options.effect).toBe('creative');
    expect(instance.rootSwiper.params.creativeEffect.next.translate).toEqual([0, '100%', 0]);
    expect(root.getAttribute('fs-effect-active')).toBe('slide');
  });

  it('switches the creative params to the destination page effect', async () => {
    const root = mount(`
      <main fs fs-effect="slide">
        <section fs-anchor="one" fs-effect="fade">One</section>
        <section fs-anchor="two" fs-effect="zoom">Two</section>
        <section fs-anchor="three">Three</section>
      </main>
    `);
    const instance = create(root);

    await instance.moveTo('two');
    expect(root.getAttribute('fs-effect-active')).toBe('zoom');
    expect(instance.rootSwiper.params.creativeEffect.next.translate).toEqual([0, 0, -500]);
    expect(instance.rootSwiper.params.creativeEffect.next.scale).toBe(1.25);

    await instance.moveTo('one');
    expect(root.getAttribute('fs-effect-active')).toBe('fade');
    expect(instance.rootSwiper.params.creativeEffect.next.translate).toEqual([0, 0, 0]);
    expect(instance.rootSwiper.params.creativeEffect.next.opacity).toBe(0);

    await instance.moveTo('three');
    expect(root.getAttribute('fs-effect-active')).toBe('slide');
    expect(instance.rootSwiper.params.creativeEffect.next.translate).toEqual([0, '100%', 0]);
  });

    it('applies per-slide effects inside a horizontal group', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="h">
          <article id="h1" fs-effect="fade">One</article>
          <article id="h2" fs-effect="depth">Two</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = root.querySelector('[fs-horizon]');

    expect(instance.routes.map((route) => route.effect)).toEqual(['fade', 'depth']);
    expect(instance.horizons.get(0).perSlideEffect).toBe(true);
    expect(FakeSwiper.instances[0].options.effect).toBe('creative');
    expect(horizon.getAttribute('fs-effect-active')).toBe('slide');

    await instance.moveTo('h');
    await instance.nextWithinHorizon('spec');

    expect(horizon.getAttribute('fs-effect-active')).toBe('depth');
    expect(instance.horizons.get(0).swiper.params.creativeEffect.prev.scale).toBe(0.88);
    expect(instance.horizons.get(0).swiper.params.creativeEffect.next.translate).toEqual([
      '94%',
      0,
      -80,
    ]);
  });

  it('falls back to the group effect for a card without its own effect', async () => {
    const root = mount(`
      <main fs fs-effect="slide">
        <section fs-horizon fs-anchor="h" fs-effect="layers">
          <article fs-effect="fade">One</article>
          <article>Two</article>
        </section>
        <section>Three</section>
      </main>
    `);
    const instance = create(root);
    const horizon = root.querySelector('[fs-horizon]');

    await instance.moveTo('h');

    expect(horizon.getAttribute('fs-effect-active')).toBe('layers');

    await instance.nextWithinHorizon('spec');

    expect(horizon.getAttribute('fs-effect-active')).toBe('layers');
    expect(instance.horizons.get(0).swiper.params.creativeEffect.next.rotate).toEqual([0, 0, 12]);
  });

  it('applies a group-only effect when entering the group', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="a">A</section>
        <section fs-horizon fs-anchor="h" fs-effect="layers">
          <article>One</article><article>Two</article>
        </section>
        <section>Three</section>
      </main>
    `);
    const instance = create(root);

    await instance.moveTo('h');

    expect(instance.runtime.perSlideRoot).toBe(true);
    expect(root.getAttribute('fs-effect-active')).toBe('layers');
    expect(instance.rootSwiper.params.creativeEffect.next.rotate).toEqual([0, 0, 12]);
  });

  it('keeps flow groups on slide when entering them', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="a" fs-effect="fade">A</section>
        <section fs-horizon fs-anchor="h" fs-effect="zoom">
          <article fs-flow>One</article><article fs-flow>Two</article>
        </section>
      </main>
    `);
    const instance = create(root);

    await instance.moveTo('h');

    expect(instance.horizons.get(1).runtimeEffect).toBe('slide');
    expect(root.getAttribute('fs-effect-active')).toBe('slide');
  });

  it('ignores the horizontal default when entering a group', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-anchor="a" fs-effect="zoom">A</section>
        <section fs-horizon fs-anchor="h">
          <article fs-effect="fade">One</article>
          <article fs-effect="depth">Two</article>
        </section>
        <section>Three</section>
      </main>
    `);
    const instance = create(root, { horizontalSwiper: { effect: 'fade' } });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '그룹으로 들어오는 세로 전환은 축 기본값을 쓰고, 카드 효과와 가로 기본값(horizontalSwiper.effect)은 쓰지 않습니다',
      ),
    );

    await instance.moveTo('h');

    expect(root.getAttribute('fs-effect-active')).toBe('slide');
    expect(instance.rootSwiper.params.creativeEffect.next.translate).toEqual([0, '100%', 0]);
  });

  it('changes a page effect at runtime with setEffect', () => {
    const root = mount(`
      <main fs fs-effect="slide">
        <section fs-anchor="one">One</section>
        <section fs-anchor="two">Two</section>
      </main>
    `);
    const instance = create(root);

    expect(instance.runtime.perSlideRoot).toBe(false);
    expect(instance.setEffect('two', 'zoom')).toBe(true);
    expect(instance.routes[1].effect).toBe('zoom');
    expect(instance.runtime.perSlideRoot).toBe(true);
    expect(FakeSwiper.instances.at(-1).options.effect).toBe('creative');

    expect(instance.setEffect('two', null)).toBe(true);
    expect(instance.routes[1].effect).toBe(null);
    expect(instance.runtime.perSlideRoot).toBe(false);
    expect(FakeSwiper.instances.at(-1).options.effect).toBe('slide');
  });

  it('refuses unknown pages and effects in setEffect', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-anchor="one">One</section><section>Two</section>
      </main>
    `);
    const instance = create(root);

    expect(instance.setEffect('missing', 'zoom')).toBe(false);
    expect(instance.setEffect('one', 'glow')).toBe(false);
    expect(instance.routes[0].effect).toBe(null);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('찾을 수 없습니다'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('effect는'));
  });

  it('merges effect overrides into the creative presets', async () => {
    const root = mount(`
      <main fs fs-effect="slide">
        <section fs-anchor="one">One</section>
        <section fs-anchor="two" fs-effect="zoom">Two</section>
      </main>
    `);
    const instance = create(root, {
      effects: { zoom: { next: { scale: 1.4, opacity: 0.2 } } },
    });

    await instance.moveTo('two');

    const params = instance.rootSwiper.params.creativeEffect;
    expect(params.next.scale).toBe(1.4);
    expect(params.next.opacity).toBe(0.2);
    // 프리셋에서 덮지 않은 값은 그대로 남습니다.
    expect(params.next.translate).toEqual([0, 0, -500]);
    expect(params.prev.scale).toBe(0.65);
  });

  it('rejects unknown effect override keys', () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="one">One</section><section>Two</section>
      </main>
    `);

    expect(() => create(root, { effects: { glow: {} } })).toThrow('glow');
    expect(() => create(root, { effects: { zoom: { side: {} } } })).toThrow('side');
    expect(() => create(root, { effects: { zoom: { next: { zoom: 1 } } } })).toThrow(
      'effects.zoom.next.zoom',
    );
  });

  it('reports the applied effect in details and emits effectchange', async () => {
    const root = mount(`
      <main fs fs-effect="slide">
        <section fs-anchor="one" fs-effect="fade">One</section>
        <section fs-anchor="two" fs-effect="zoom">Two</section>
        <section fs-anchor="three">Three</section>
      </main>
    `);
    const instance = create(root);
    const started = [];
    const changed = [];
    root.addEventListener('fullscroll:transitionstart', (event) =>
      started.push(event.detail.effect),
    );
    root.addEventListener('fullscroll:effectchange', (event) =>
      changed.push(event.detail.effect),
    );

    await instance.moveTo('two');
    await instance.moveTo('three');

    expect(started).toEqual(['zoom', 'slide']);
    expect(changed).toEqual(['zoom', 'slide']);
    expect(instance.state.current.effect).toBe(null);
  });

  it('rejects moves while a transition is running', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="one">One</section>
        <section fs-anchor="two">Two</section>
        <section fs-anchor="three">Three</section>
      </main>
    `);
    const instance = create(root, { speed: 30 });

    const first = instance.moveTo('two');
    expect(await instance.moveTo('three')).toBe(false);
    expect(instance.setEffect('three', 'fade')).toBe(false);
    expect(await first).toBe(true);
    expect(instance.state.current.anchor).toBe('two');
    expect(instance.routes[2].effect).toBe(null);
  });

  it('warns when fs-effect is set on an overlay', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <div fs-overlay fs-effect="fade">Overlay</div>
          <article>One</article><article>Two</article>
        </section>
      </main>
    `);
    create(root);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('fs-overlay'));
  });

  it('ignores per-page effects on an fs-flow axis', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs fs-effect="fade">
        <section fs-flow fs-effect="zoom">Compact</section>
        <section>Two</section>
      </main>
    `);
    const instance = create(root);

    expect(instance.runtime.perSlideRoot).toBe(false);
    expect(FakeSwiper.instances[0].options.effect).toBe('slide');
    expect(root.getAttribute('fs-effect-active')).toBe('slide');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('슬라이드별 fs-effect를 사용할 수 없습니다'),
    );
  });

  it('uses Fade transport and runtime markers for blur', () => {
    const root = mount(`
      <main fs fs-effect="blur">
        <section fs-horizon>
          <article>One</article><article>Two</article>
        </section>
        <section>Three</section>
      </main>
    `);
    create(root);

    const horizon = root.querySelector('[fs-horizon]');
    expect(FakeSwiper.instances[0].options.effect).toBe('fade');
    expect(FakeSwiper.instances[0].options.fadeEffect.crossFade).toBe(true);
    expect(FakeSwiper.instances[1].options.effect).toBe('fade');
    expect(FakeSwiper.instances[1].options.fadeEffect.crossFade).toBe(true);
    expect(root.getAttribute('fs-effect-active')).toBe('blur');
    expect(horizon?.getAttribute('fs-effect-active')).toBe('blur');
  });

  it('forces slide transitions for every fs-flow viewport', () => {
    const root = mount(`
      <main fs fs-effect="fade">
        <section fs-flow>Compact</section>
        <section fs-horizon fs-effect="zoom">
          <article>One</article><article fs-flow>Two</article>
        </section>
      </main>
    `);
    create(root, {
      verticalSwiper: { effect: 'creative' },
      horizontalSwiper: { effect: 'creative' },
    });

    expect(FakeSwiper.instances[0].options.effect).toBe('slide');
    expect(FakeSwiper.instances[1].options.effect).toBe('slide');
    expect(root.getAttribute('fs-effect-active')).toBe('slide');
    expect(root.querySelector('[fs-horizon]')?.getAttribute('fs-effect-active')).toBe('slide');
  });

  it('keeps fs-flow sizing and directional companion rules on the public route', () => {
    const root = mount(`
      <main fs>
        <section fs-flow fs-anchor="compact">Compact</section>
        <section fs-horizon fs-anchor="mixed">
          <article>One</article>
          <article fs-flow="prev,next">Two</article>
          <article>Three</article>
          <article>Four</article>
          <article fs-flow="next">Five</article>
          <article>Six</article>
        </section>
      </main>
    `);
    const instance = create(root);

    expect(instance.state.total).toBe(7);
    expect(instance.state.current.flow).toBe(true);
    expect(instance.routes[0].flow).toBe(true);
    expect(instance.routes[2].flow).toBe(true);
    expect(instance.routes[2].flowEnterSide).toBe('prev');
    expect(instance.routes[2].flowExitSide).toBe('next');
    expect(instance.routes[5].flowEnterSide).toBe('next');
    expect(FakeSwiper.instances[0].options.slidesPerView).toBe('auto');
    expect(FakeSwiper.instances[1].options.slidesPerView).toBe('auto');
    expect(FakeSwiper.instances[0].options.slidesPerGroup).toBe(1);
  });

  it('keeps fs-flow="footer" in a dedicated stage without disabling the root effect', async () => {
    const root = mount(`
      <main fs fs-effect="depth">
        <section fs-anchor="intro">Intro</section>
        <section fs-anchor="design">Design</section>
        <footer fs-page fs-flow="footer" fs-anchor="footer">Footer</footer>
      </main>
    `);
    const instance = create(root);
    const footerRoute = instance.routes[2];
    const footerStage = root.querySelector(':scope > .fs-footer-stage');
    const footer = footerRoute.page;

    footer.getBoundingClientRect = () => ({ height: 397 });

    expect(footerRoute.flow).toBe(true);
    expect(footerRoute.flowFooter).toBe(true);
    expect(instance.rootSwiper.options.slidesPerView).toBe(1);
    expect(instance.rootSwiper.options.effect).toBe('creative');
    expect(instance.rootSwiper.options.creativeEffect.prev.translate).toEqual([0, 0, -520]);
    expect(instance.rootSwiper.options.creativeEffect.next.translate).toEqual([0, '94%', -80]);
    expect(root.getAttribute('fs-effect-active')).toBe('depth');
    expect(footerStage).not.toBeNull();
    expect(footer.parentElement).toBe(footerStage);
    expect(footer.classList.contains('swiper-slide')).toBe(false);

    await instance.moveTo('footer');
    expect(footerStage.style.transform).toBe('translate3d(0, -397px, 0)');
    expect(instance.rootSwiper.activeIndex).toBe(1);

    await instance.prev();
    expect(footerStage.style.transform).toBe('translate3d(0, 0px, 0)');
    expect(instance.rootSwiper.activeIndex).toBe(1);
    expect(instance.state.current.anchor).toBe('design');

    instance.destroy();
    expect([...root.children].map((element) => element.getAttribute('fs-anchor'))).toEqual([
      'intro',
      'design',
      'footer',
    ]);
  });

  it('rejects fs-flow="footer" outside the final vertical page', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-flow="footer">Invalid</section>
        <section>Last</section>
      </main>
    `);
    const instance = create(root);

    expect(instance.routes[0].flow).toBe(false);
    expect(instance.routes[0].flowFooter).toBe(false);
    expect(instance.rootSwiper.options.slidesPerView).toBe(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('마지막 세로 페이지'));
  });

  it('does not activate footer flow sizing inside a horizontal group', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <article fs-flow="footer">Invalid footer flow</article>
          <article>Regular slide</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = instance.horizons.get(0);

    expect(instance.routes[0].flow).toBe(false);
    expect(horizon.swiper.options.slidesPerView).toBe(1);
    expect(horizon.slides[0].hasAttribute('fs-flow-active')).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('마지막 세로 페이지'));
  });

  it('uses direction-specific companion offsets for adjacent flow slides', async () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="mixed">
          <article>One</article>
          <article fs-flow="prev,next">Two</article>
          <article>Three</article>
          <article>Four</article>
          <article fs-flow="next">Five</article>
          <article>Six</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = instance.horizons.get(0);
    Object.defineProperty(horizon.page, 'clientWidth', { configurable: true, value: 1000 });
    const geometry = [
      [0, 1000],
      [1000, 200],
      [1200, 1000],
      [2200, 1000],
      [3200, 200],
      [3400, 1000],
    ];
    horizon.slides.forEach((slide, index) => {
      Object.defineProperty(slide, 'offsetLeft', { configurable: true, value: geometry[index][0] });
      Object.defineProperty(slide, 'offsetWidth', { configurable: true, value: geometry[index][1] });
    });

    await instance.next();
    expect(horizon.swiper.lastTranslate).toBe(-200);
    expect(horizon.slides[0].hasAttribute('inert')).toBe(false);

    await instance.next();
    expect(horizon.swiper.lastTranslate).toBe(-1000);
    expect(horizon.slides[1].hasAttribute('inert')).toBe(false);

    await instance.moveTo('mixed', 3);
    await instance.next();
    expect(horizon.swiper.lastTranslate).toBe(-3200);
    expect(horizon.slides[5].hasAttribute('inert')).toBe(false);

    await instance.next();
    expect(horizon.swiper.activeIndex).toBe(5);
    expect(horizon.swiper.lastTranslate).toBe(-3200);
  });

  it('keeps each fs-flow route viewport identical in both directions', async () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="mixed">
          <article>One</article>
          <article fs-flow="prev,next">Two</article>
          <article>Three</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = instance.horizons.get(0);
    Object.defineProperty(horizon.page, 'clientWidth', { configurable: true, value: 1000 });
    const geometry = [[0, 1000], [1000, 200], [1200, 1000]];
    horizon.slides.forEach((slide, index) => {
      Object.defineProperty(slide, 'offsetLeft', { configurable: true, value: geometry[index][0] });
      Object.defineProperty(slide, 'offsetWidth', { configurable: true, value: geometry[index][1] });
    });

    await instance.next();
    expect(horizon.swiper.lastTranslate).toBe(-200);
    expect(instance.flowView.companion).toBe(horizon.slides[0]);

    await instance.next();
    expect(horizon.swiper.lastTranslate).toBe(-1000);
    expect(instance.flowView.companion).toBe(horizon.slides[2]);

    await instance.prev();
    expect(horizon.swiper.lastTranslate).toBe(-200);
    expect(instance.flowView.companion).toBe(horizon.slides[0]);
  });

  it('uses Swiper slide grids when resolving flow companion offsets', async () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="mixed">
          <article>One</article>
          <article fs-flow="prev">Two</article>
          <article>Three</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = instance.horizons.get(0);
    Object.defineProperty(horizon.page, 'clientWidth', { configurable: true, value: 1000 });
    Object.defineProperties(horizon.slides[1], {
      offsetLeft: { configurable: true, value: 1400 },
      offsetWidth: { configurable: true, value: 400 },
    });
    horizon.swiper.slidesGrid = [0, 900, 1300];
    horizon.swiper.slidesSizesGrid = [900, 200, 900];

    await instance.next();

    expect(horizon.swiper.lastTranslate).toBe(-100);
  });

  it('recomputes the active Flow offset after the viewport changes', async () => {
    vi.useFakeTimers();
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <article>One</article>
          <article fs-flow="prev">Two</article>
          <article>Three</article>
        </section>
      </main>
    `);
    const instance = create(root);
    const horizon = instance.horizons.get(0);
    let viewportWidth = 1000;
    Object.defineProperty(horizon.page, 'clientWidth', {
      configurable: true,
      get: () => viewportWidth,
    });
    Object.defineProperties(horizon.slides[1], {
      offsetLeft: { configurable: true, value: 1000 },
      offsetWidth: { configurable: true, value: 200 },
    });

    await instance.next();
    expect(horizon.swiper.lastTranslate).toBe(-200);

    viewportWidth = 800;
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(121);

    expect(horizon.swiper.lastTranslate).toBe(-400);
  });

  it('creates and destroys the runtime with the real Swiper package', () => {
    const root = mount();
    const instance = new FullScroll(root, {
      Swiper,
      speed: 0,
      history: false,
    });
    activeInstances.add(instance);

    expect(instance.rootSwiper).toBeInstanceOf(Swiper);
    expect(instance.horizons.get(0).swiper).toBeInstanceOf(Swiper);
    expect(instance.rootSwiper.params.allowTouchMove).toBe(false);

    instance.destroy();
    expect(root.querySelector('.swiper-wrapper')).toBeNull();
  });

  it('moves through a flattened horizontal-vertical route in order', async () => {
    const root = mount();
    const instance = create(root);

    await instance.next();
    expect(instance.state.current.pageIndex).toBe(0);
    expect(instance.state.current.slideIndex).toBe(1);
    expect(FakeSwiper.instances[0].activeIndex).toBe(1);

    await instance.next();
    await instance.next();
    expect(instance.state.current.pageIndex).toBe(1);
    expect(instance.state.current.slideIndex).toBeNull();
    expect(FakeSwiper.instances[1].activeIndex).toBe(1);

    await instance.prev();
    expect(instance.state.current.pageIndex).toBe(0);
    expect(instance.state.current.slideIndex).toBe(2);
  });

  it('mirrors the active fs-theme to configured header targets', async () => {
    const root = mount(`
      <header id="header" fs-theme="default"></header>
      <main fs>
        <section fs-theme="dark">Dark</section>
        <section fs-theme="light">Light</section>
        <section>Default</section>
      </main>
    `);
    const instance = create(root, { themeTarget: '#header' });
    const header = document.querySelector('#header');

    expect(root.getAttribute('fs-theme')).toBe('dark');
    expect(header.getAttribute('fs-theme')).toBe('dark');

    await instance.next();
    expect(root.getAttribute('fs-theme')).toBe('light');
    expect(header.getAttribute('fs-theme')).toBe('light');

    await instance.next();
    expect(root.hasAttribute('fs-theme')).toBe(false);
    expect(header.getAttribute('fs-theme')).toBe('default');

    instance.destroy();
    expect(header.getAttribute('fs-theme')).toBe('default');
  });

  it('progresses fs-step without changing the route or URL', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="story" fs-step="3">Story</section>
        <section fs-anchor="next">Next</section>
      </main>
    `);
    const instance = create(root, { history: true });
    const story = instance.pages[0];
    const changes = [];
    root.addEventListener('fullscroll:stepchange', (event) => changes.push(event.detail));

    expect(instance.state.currentStep).toBe(1);
    expect(story.getAttribute('fs-step-current')).toBe('1');
    await instance.next();
    expect(instance.state.currentIndex).toBe(0);
    expect(instance.state.currentStep).toBe(2);
    expect(window.location.hash).toBe('');
    await instance.next();
    expect(story.getAttribute('fs-step-current')).toBe('3');
    await instance.next();

    expect(instance.state.current.anchor).toBe('next');
    expect(story.hasAttribute('fs-step-current')).toBe(false);
    expect(changes).toHaveLength(2);
    expect(changes[0]).toMatchObject({ originStep: 1, destinationStep: 2, totalSteps: 3 });
  });

  it('applies global and per-section fs-step reentry policies', async () => {
    const root = mount(`
      <main fs>
        <section fs-step="3" fs-step-reentry="first">First</section>
        <section fs-step="2" fs-step-reentry="last">Last</section>
        <section>End</section>
      </main>
    `);
    const instance = create(root);

    await instance.next();
    await instance.next();
    await instance.next();
    expect(instance.state.current.pageIndex).toBe(1);
    expect(instance.state.currentStep).toBe(2);

    await instance.next();
    await instance.prev();
    expect(instance.state.current.pageIndex).toBe(1);
    expect(instance.state.currentStep).toBe(2);

    await instance.prev();
    await instance.prev();
    expect(instance.state.current.pageIndex).toBe(0);
    expect(instance.state.currentStep).toBe(1);
  });

  it('plays fs-video media on entry and pauses it on exit', async () => {
    const root = mount(`
      <main fs>
        <section fs-video><video></video></section>
        <section fs-video><video></video></section>
      </main>
    `);
    const videos = root.querySelectorAll('video');
    const firstPlay = vi.fn(() => Promise.resolve());
    const firstPause = vi.fn();
    const secondPlay = vi.fn(() => Promise.resolve());
    const secondPause = vi.fn();
    Object.defineProperties(videos[0], { play: { configurable: true, value: firstPlay }, pause: { configurable: true, value: firstPause } });
    Object.defineProperties(videos[1], { play: { configurable: true, value: secondPlay }, pause: { configurable: true, value: secondPause } });
    const instance = create(root);

    expect(firstPlay).toHaveBeenCalledOnce();
    await instance.next();
    expect(firstPause).toHaveBeenCalledOnce();
    expect(secondPlay).toHaveBeenCalledOnce();

    instance.destroy();
    expect(secondPause).toHaveBeenCalledOnce();
  });

  it('enables the YouTube IFrame API for fs-video and restores the author src', () => {
    const root = mount(`
      <main fs>
        <section fs-video><iframe src="https://www.youtube.com/embed/abc"></iframe></section>
        <section>After</section>
      </main>
    `);
    const iframe = root.querySelector('iframe');
    const source = iframe.getAttribute('src');
    const instance = create(root);

    expect(new URL(iframe.getAttribute('src')).searchParams.get('enablejsapi')).toBe('1');

    instance.destroy();
    expect(iframe.getAttribute('src')).toBe(source);
  });

  it('lets fs-horizon-only skip horizontal slides for vertical movement', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="before">Before</section>
        <section fs-horizon fs-horizon-only fs-anchor="only">
          <aside fs-overlay>Shared controls</aside>
          <article>Only 1</article><article>Only 2</article><article>Only 3</article>
        </section>
        <section fs-anchor="after">After</section>
      </main>
    `);
    const instance = create(root);

    await instance.next();
    expect(instance.state.current.anchor).toBe('only');
    expect(instance.state.current.slideIndex).toBe(0);
    expect(instance.state.current.horizonOnly).toBe(true);
    expect(instance.horizons.get(1).slides).toHaveLength(3);

    await instance.nextWithinHorizon('test');
    expect(instance.state.current.slideIndex).toBe(1);

    await instance.next();
    expect(instance.state.current.anchor).toBe('after');

    await instance.prev();
    expect(instance.state.current.anchor).toBe('only');
    expect(instance.state.current.slideIndex).toBe(0);

    const target = instance.pages[1];
    dispatchTouch(target, 'touchstart', { id: 4, x: 300, y: 300 });
    dispatchTouch(target, 'touchend', { id: 4, x: 100, y: 300 });
    await Promise.resolve();
    expect(instance.state.current.slideIndex).toBe(1);
  });

  it('always enters fs-horizon-first on its first slide from another page', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="before">Before</section>
        <section fs-horizon fs-horizon-first fs-anchor="first">
          <article>First 1</article><article>First 2</article><article>First 3</article>
        </section>
        <section fs-anchor="after">After</section>
      </main>
    `);
    const instance = create(root);

    await instance.next();
    await instance.nextWithinHorizon('test');
    await instance.nextWithinHorizon('test');
    expect(instance.state.current.slideIndex).toBe(2);

    await instance.next();
    expect(instance.state.current.anchor).toBe('after');
    await instance.prev();
    expect(instance.state.current.anchor).toBe('first');
    expect(instance.state.current.slideIndex).toBe(0);
    expect(instance.state.current.horizonFirst).toBe(true);
  });

  it('allows beforechange to cancel movement', async () => {
    const root = mount();
    const instance = create(root);
    root.addEventListener('fullscroll:beforechange', (event) => event.preventDefault());

    expect(await instance.next()).toBe(false);
    expect(instance.state.currentIndex).toBe(0);
  });

  it('emits transition lifecycle events around an accepted route change', async () => {
    const root = mount();
    const instance = create(root);
    const events = [];

    ['fullscroll:transitionstart', 'fullscroll:change'].forEach((name) => {
      root.addEventListener(name, () => events.push(name));
    });

    expect(await instance.next()).toBe(true);
    expect(events).toEqual(['fullscroll:transitionstart', 'fullscroll:change']);
  });

  it('emits transitioncancel when the runtime is destroyed during movement', async () => {
    const root = mount();
    const instance = create(root);
    const events = [];
    root.addEventListener('fullscroll:transitioncancel', () => events.push('cancel'));
    root.addEventListener('fullscroll:transitionstart', () => instance.destroy(), { once: true });

    expect(await instance.next()).toBe(false);
    expect(events).toEqual(['cancel']);
  });

  it('restores the origin runtime state when Swiper movement throws', async () => {
    const root = mount();
    const events = [];

    class MovementFailingSwiper extends FakeSwiper {
      slideTo(index, duration = 0, runCallbacks = true) {
        if (this.isHorizontal() && duration > 0) {
          this.activeIndex = index;
          throw new Error('movement failed');
        }
        super.slideTo(index, duration, runCallbacks);
      }
    }

    const instance = new FullScroll(root, {
      Swiper: MovementFailingSwiper,
      speed: 20,
      history: false,
    });
    activeInstances.add(instance);
    root.addEventListener('fullscroll:transitioncancel', () => events.push('cancel'));

    await expect(instance.next()).rejects.toThrow('movement failed');

    expect(instance.state.currentIndex).toBe(0);
    expect(instance.horizons.get(0).swiper.activeIndex).toBe(0);
    expect(root.hasAttribute('fs-moving')).toBe(false);
    expect(events).toEqual(['cancel']);
  });

  it('warns instead of leaving unhandled rejections when input-triggered moves fail', async () => {
    const root = mount();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.body.insertAdjacentHTML('beforeend', '<button fs-next>Next</button>');

    class MovementFailingSwiper extends FakeSwiper {
      slideTo(index, duration = 0, runCallbacks = true) {
        if (duration > 0) {
          this.activeIndex = index;
          throw new Error('movement failed');
        }
        super.slideTo(index, duration, runCallbacks);
      }
    }

    const instance = new FullScroll(root, {
      Swiper: MovementFailingSwiper,
      speed: 20,
      history: true,
      dots: true,
    });
    activeInstances.add(instance);

    const settle = () => vi.waitFor(() => expect(instance.state.moving).toBe(false));

    root.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 }));
    await settle();

    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    await settle();

    const page = instance.routes[0].page;
    dispatchTouch(page, 'touchstart', { id: 7, x: 300, y: 400 });
    dispatchTouch(page, 'touchend', { id: 7, x: 300, y: 200 });
    await settle();

    root.querySelector('.fs-nav-vertical .fs-dot:nth-child(2)').click();
    await settle();

    window.history.replaceState({}, '', '#details');
    instance.location.onChange();
    await settle();

    document.querySelector('[fs-next]').click();
    await settle();

    expect(warning).toHaveBeenCalledTimes(6);
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('이동을 완료하지 못했습니다'));
    expect(instance.state.currentIndex).toBe(0);
  });

  it('reports the current route through refresh and responsive events', () => {
    vi.useFakeTimers();
    const root = mount();
    const instance = create(root, { breakpoint: 720 });
    const responsive = [];
    const refreshed = [];
    root.addEventListener('fullscroll:responsive', (event) => responsive.push(event.detail));
    root.addEventListener('fullscroll:refresh', (event) => refreshed.push(event.detail));

    instance.refresh();
    expect(refreshed.at(-1).current.pageIndex).toBe(0);

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(121);
    expect(responsive.at(-1).responsive).toBe(true);
    expect(responsive.at(-1).current.pageIndex).toBe(0);

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(121);
    expect(responsive.at(-1).responsive).toBe(false);
    expect(responsive.at(-1).current.pageIndex).toBe(0);
  });

  it('keeps duplicate anchors out of history after warning', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-anchor="same">First</section>
        <section fs-anchor="same">Second</section>
      </main>
    `);
    const instance = create(root, { history: true });

    await instance.moveTo(1);

    expect(warning).toHaveBeenCalledOnce();
    expect(instance.state.current.anchor).toBeNull();
    expect(window.location.hash).toBe('');
  });

  it('reads and writes anchor history including horizontal slide numbers', async () => {
    const root = mount();
    window.history.replaceState({}, '', '#intro/2');
    const instance = create(root, { history: true });

    expect(instance.state.current.slideIndex).toBe(1);
    await instance.moveTo('details');
    expect(window.location.hash).toBe('#details');

    await instance.moveTo('intro', 1);
    expect(window.location.hash).toBe('#intro/2');
    window.history.replaceState({}, '', '/');
    instance.location.onChange();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(0);
  });

  it('round-trips encoded slash characters in anchors', async () => {
    const root = mount(`
      <main fs>
        <section fs-anchor="intro">Intro</section>
        <section fs-horizon fs-anchor="case/study">
          <article>Case 1</article>
          <article>Case 2</article>
        </section>
      </main>
    `);
    const instance = create(root, { history: true });

    await instance.moveTo('case/study', 1);

    expect(window.location.hash).toBe('#case%2Fstudy/2');
    expect(instance.location.read()).toBe(2);
  });

  it('rejects malformed slide suffixes instead of silently selecting the first slide', () => {
    const root = mount();
    const instance = create(root, { history: true });

    expect(instance.location.resolve('#intro/0')).toBeNull();
    expect(instance.location.resolve('#intro/two')).toBeNull();
    expect(instance.location.resolve('#intro/2/more')).toBeNull();
    expect(instance.location.resolve('#intro/999')).toBe(2);
  });

  it('lets an fs-scroll region consume wheel input until its boundary', async () => {
    vi.useFakeTimers();
    const root = mount();
    const instance = create(root, { wheelThreshold: 30, wheelIdle: 100 });
    await instance.moveTo('details');
    const scrollArea = root.querySelector('[fs-scroll]');
    Object.defineProperties(scrollArea, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 600 },
      scrollTop: { configurable: true, writable: true, value: 100 },
    });

    scrollArea.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 60 }));
    expect(instance.state.current.pageIndex).toBe(1);

    scrollArea.scrollTop = 400;
    vi.advanceTimersByTime(101);
    scrollArea.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 60 }));
    await Promise.resolve();
    expect(instance.state.current.pageIndex).toBe(2);
  });

  it('moves only once until the current wheel gesture becomes idle', async () => {
    vi.useFakeTimers();
    const root = mount();
    const instance = create(root, { wheelThreshold: 20, wheelIdle: 100 });
    const wheel = () =>
      root.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));

    wheel();
    await Promise.resolve();
    wheel();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(1);

    vi.advanceTimersByTime(101);
    wheel();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(2);
  });

  it('normalizes line and page wheel deltas before the threshold check', async () => {
    vi.useFakeTimers();
    const root = mount();
    const instance = create(root, { wheelThreshold: 40, wheelIdle: 100 });
    const line = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 3 });
    Object.defineProperty(line, 'deltaMode', { configurable: true, value: 1 });

    // 3줄 × 16px = 48px이라 40px 임계값을 넘는다.
    root.dispatchEvent(line);
    await Promise.resolve();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(1);

    vi.advanceTimersByTime(101);
    const page = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 1 });
    Object.defineProperty(page, 'deltaMode', { configurable: true, value: 2 });

    // 1페이지 = 뷰포트 높이만큼 누적된 것으로 보므로 1틱으로도 임계값을 넘는다.
    root.dispatchEvent(page);
    await Promise.resolve();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(2);
  });

  it('moves past an overflow container that cannot scroll', async () => {
    const root = mount(`
      <main fs>
        <section>A</section>
        <section><div id="short" style="overflow-y:auto">B</div></section>
        <section>C</section>
      </main>
    `);
    const instance = create(root, { wheelThreshold: 20, wheelIdle: 100 });
    await instance.moveTo(1);
    const short = root.querySelector('#short');
    Object.defineProperties(short, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 200 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    });
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 });

    short.dispatchEvent(event);
    await Promise.resolve();
    await Promise.resolve();

    // 넘칠 내용이 없으므로 스크롤 영역으로 오판하지 않고 페이지를 넘긴다.
    expect(event.defaultPrevented).toBe(true);
    expect(instance.state.currentIndex).toBe(2);
  });

  it('does not trap the page on an fs-scroll element with nothing to scroll', async () => {
    vi.useFakeTimers();
    const root = mount(`
      <main fs>
        <section>A</section>
        <section fs-scroll>B</section>
        <section>C</section>
      </main>
    `);
    const instance = create(root, { wheelThreshold: 20, wheelIdle: 100 });
    await instance.moveTo(1);
    const area = instance.pages[1];
    Object.defineProperties(area, {
      clientHeight: { configurable: true, value: 300 },
      scrollHeight: { configurable: true, value: 300 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    });
    // 첫 입력은 직전 네이티브 스크롤 쿨다운에 걸릴 수 있으므로, 유휴 뒤 한 번 더 시도한다.
    area.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    await Promise.resolve();
    vi.advanceTimersByTime(101);
    area.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    await Promise.resolve();
    await Promise.resolve();

    expect(instance.state.currentIndex).toBe(2);
  });

  it('warns and falls back to slide for an unknown fs-effect', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs fs-effect="spin">
        <section>A</section>
        <section>B</section>
      </main>
    `);
    create(root);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('effect는'));
    expect(root.getAttribute('fs-effect-active')).toBe('slide');
  });

  it('warns when fs-step is not an integer of at least two', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-step="1">A</section>
        <section>B</section>
      </main>
    `);
    create(root);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('fs-step은 2 이상의 정수'));
  });

  it('warns and ignores an unknown fs-flow relation', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <article>A</article>
          <article fs-flow="sideways">B</article>
        </section>
        <section>C</section>
      </main>
    `);
    const instance = create(root);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('fs-flow에는 prev, next'));
    expect(instance.state.routes[1].flowEnterSide).toBeNull();
    expect(instance.state.routes[1].flowExitSide).toBeNull();
  });

  it('warns when themeTarget is not a selector string', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount();
    create(root, { themeTarget: 42 });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('themeTarget은'));
  });

  it('warns when themeTarget is not a valid selector', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount();
    create(root, { themeTarget: '[' });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('themeTarget 선택자가 올바르지 않습니다'),
    );
  });

  it('warns and resolves false for an unknown moveTo target', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount();
    const instance = create(root);

    await expect(instance.moveTo('missing')).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('이동할 페이지를 찾을 수 없습니다: missing'),
    );
  });

  it('warns when a declarative fs-move target does not exist', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const root = mount(`
      <main fs>
        <section><button type="button" fs-move="nowhere">Go</button></section>
        <section>B</section>
      </main>
    `);
    create(root);

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('fs-move 대상을 찾을 수 없습니다: nowhere'),
    );
  });

  it('uses normal stacked content at and below the responsive breakpoint', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    const root = mount();
    const instance = create(root, { breakpoint: 720 });

    expect(instance.state.responsive).toBe(true);
    expect(instance.state.active).toBe(false);
    expect(root.hasAttribute('fs-responsive')).toBe(true);
    expect(root.querySelector('.swiper-wrapper')).toBeNull();
  });

  it('switches between runtime and responsive mode on resize', () => {
    vi.useFakeTimers();
    const root = mount();
    const instance = create(root, { breakpoint: 720 });

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(121);
    expect(instance.state.responsive).toBe(true);
    expect(root.querySelector('.swiper-wrapper')).toBeNull();

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(121);
    expect(instance.state.active).toBe(true);
    expect(root.querySelector(':scope > .fs-vertical-wrapper')).not.toBeNull();
  });

  it('leaves fs-overlay in normal document flow in responsive mode', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    const root = mount(`
      <main fs>
        <section fs-horizon>
          <aside fs-overlay style="color: tomato">Shared</aside>
          <article>One</article>
          <article>Two</article>
        </section>
      </main>
    `);
    const instance = create(root, { breakpoint: 720 });
    const overlay = root.querySelector('[fs-overlay]');

    expect(instance.state.responsive).toBe(true);
    expect(root.hasAttribute('fs-ready')).toBe(false);
    expect(root.querySelector('.fs-horizon-wrapper')).toBeNull();
    expect(overlay.parentElement).toBe(instance.pages[0]);
    expect(overlay.style.position).toBe('');
  });

  it('supports keyboard movement without capturing form input', async () => {
    const root = mount();
    const instance = create(root);
    const input = document.createElement('input');
    instance.routes[0].slide.append(input);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(0);

    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(1);
  });

  it('updates state through generated dot navigation', async () => {
    const root = mount();
    const instance = create(root, { dots: true });
    const secondHorizontalDot = root.querySelector('.fs-nav-horizon .fs-dot:nth-child(2)');

    secondHorizontalDot.click();
    await Promise.resolve();

    expect(instance.state.currentIndex).toBe(1);
    expect(secondHorizontalDot.getAttribute('aria-current')).toBe('true');
  });

  it('labels generated navigation in English by default', () => {
    const root = mount();
    create(root, { dots: true });

    expect(root.querySelector('.fs-nav-vertical').getAttribute('aria-label')).toBe(
      'Page navigation',
    );
    expect(root.querySelector('.fs-nav-vertical .fs-dot').getAttribute('aria-label')).toMatch(
      /^Page 1 of \d+$/,
    );
    expect(root.querySelector('.fs-nav-horizon').getAttribute('aria-label')).toMatch(
      /^Horizontal navigation of page \d+$/,
    );
    expect(root.querySelector('.fs-nav-horizon .fs-dot').getAttribute('aria-label')).toMatch(
      /^Slide 1 of \d+$/,
    );
  });

  it('accepts localized navigation labels and keeps defaults for the rest', () => {
    const root = mount();
    create(root, {
      dots: true,
      labels: { navigation: '페이지 이동', page: '{index}/{total} 페이지' },
    });

    expect(root.querySelector('.fs-nav-vertical').getAttribute('aria-label')).toBe('페이지 이동');
    expect(root.querySelector('.fs-nav-vertical .fs-dot').getAttribute('aria-label')).toMatch(
      /^1\/\d+ 페이지$/,
    );
    expect(root.querySelector('.fs-nav-horizon').getAttribute('aria-label')).toMatch(
      /^Horizontal navigation of page \d+$/,
    );
  });

  it('rejects empty navigation labels', () => {
    const root = mount();

    expect(() => create(root, { labels: { page: ' ' } })).toThrow(TypeError);
  });

  it('connects declarative controls and flattened progress without JavaScript wiring', async () => {
    document.body.innerHTML = `
      <nav id="controls">
        <button fs-prev>Previous</button>
        <output fs-current><strong>Before</strong></output>
        <span fs-total>Total</span>
        <progress fs-progress></progress>
        <button fs-next>Next</button>
        <a fs-move href="#intro/3">Third intro</a>
      </nav>
      <main fs>
        <section fs-horizon fs-anchor="intro"><article>A</article><article>B</article><article>C</article></section>
        <section fs-anchor="finish">Finish</section>
      </main>
    `;
    const root = document.querySelector('[fs]');
    const instance = create(root);
    const previous = document.querySelector('[fs-prev]');
    const next = document.querySelector('[fs-next]');
    const current = document.querySelector('[fs-current]');
    const total = document.querySelector('[fs-total]');
    const progress = document.querySelector('[fs-progress]');
    const move = document.querySelector('[fs-move]');

    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);
    expect(current.textContent).toBe('1');
    expect(total.textContent).toBe('4');
    expect(progress.max).toBe(4);
    expect(progress.value).toBe(1);
    expect(progress.style.getPropertyValue('--fs-progress')).toBe('0.25');

    next.click();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(1);
    expect(current.textContent).toBe('2');

    const moveEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    move.dispatchEvent(moveEvent);
    await Promise.resolve();
    expect(moveEvent.defaultPrevented).toBe(true);
    expect(instance.state.currentIndex).toBe(2);
    expect(move.getAttribute('aria-current')).toBe('page');
  });

  it('supports fs-move values and CSS-variable progress elements', async () => {
    document.body.innerHTML = `
      <button fs-move="second">Second</button>
      <div fs-progress></div>
      <main fs><section fs-anchor="first">A</section><section fs-anchor="second">B</section></main>
    `;
    const instance = create(document.querySelector('[fs]'));
    const progress = document.querySelector('[fs-progress]');

    document.querySelector('[fs-move]').click();
    await Promise.resolve();

    expect(instance.state.currentIndex).toBe(1);
    expect(progress.style.getPropertyValue('--fs-progress')).toBe('1');
    expect(progress.getAttribute('role')).toBe('progressbar');
  });

  it('prefers an exact slash-containing anchor in fs-move references', async () => {
    document.body.innerHTML = `
      <button fs-move="case%2Fstudy">Case study</button>
      <main fs>
        <section fs-anchor="intro">Intro</section>
        <section fs-anchor="case/study">Case study</section>
      </main>
    `;
    const instance = create(document.querySelector('[fs]'));

    document.querySelector('[fs-move]').click();
    await Promise.resolve();

    expect(instance.state.currentIndex).toBe(1);
  });

  it('restores declarative control attributes and child nodes on destroy', () => {
    document.body.innerHTML = `
      <div id="controls">
        <button fs-prev data-author="yes">Previous</button>
        <output fs-current><strong>Original</strong></output>
        <span fs-total>Unknown</span>
        <div fs-progress style="color: red"></div>
      </div>
      <main fs><section>A</section><section>B</section></main>
    `;
    const controls = document.querySelector('#controls');
    const before = controls.outerHTML;
    const instance = create(document.querySelector('[fs]'));

    instance.destroy();

    expect(controls.outerHTML).toBe(before);
  });

  it('restores author progress max and value on destroy', () => {
    document.body.innerHTML = `
      <progress fs-progress max="100" value="40"></progress>
      <main fs><section>A</section><section>B</section><section>C</section></main>
    `;
    const progress = document.querySelector('[fs-progress]');
    const instance = create(document.querySelector('[fs]'));

    expect(progress.max).toBe(3);
    expect(progress.value).toBe(1);

    instance.destroy();

    expect(progress.getAttribute('max')).toBe('100');
    expect(progress.getAttribute('value')).toBe('40');
    expect(progress.max).toBe(100);
    expect(progress.value).toBe(40);
  });

  it('removes progress and role attributes FullScroll added when the author had none', () => {
    document.body.innerHTML = `
      <progress fs-progress></progress>
      <div fs-progress></div>
      <main fs><section>A</section><section>B</section></main>
    `;
    const [progress, meter] = document.querySelectorAll('[fs-progress]');
    const instance = create(document.querySelector('[fs]'));

    expect(progress.hasAttribute('max')).toBe(true);
    expect(progress.hasAttribute('value')).toBe(true);
    expect(meter.getAttribute('role')).toBe('progressbar');

    instance.destroy();

    expect(progress.hasAttribute('max')).toBe(false);
    expect(progress.hasAttribute('value')).toBe(false);
    expect(progress.value).toBe(0);
    expect(meter.hasAttribute('role')).toBe(false);
    expect(meter.hasAttribute('aria-valuenow')).toBe(false);
  });

  it('leaves role and aria changes made by the author during the runtime', () => {
    document.body.innerHTML = `
      <button fs-prev>Previous</button>
      <div fs-progress></div>
      <main fs><section>A</section><section>B</section></main>
    `;
    const instance = create(document.querySelector('[fs]'));
    const previous = document.querySelector('[fs-prev]');
    const progress = document.querySelector('[fs-progress]');
    const page = instance.routes[0].page;

    expect(previous.getAttribute('aria-disabled')).toBe('true');
    expect(progress.getAttribute('role')).toBe('progressbar');

    // 작성자 또는 다른 라이브러리가 런타임 중 접근성 속성을 추가·변경합니다.
    previous.setAttribute('aria-label', '이전 화면');
    previous.setAttribute('aria-disabled', 'false');
    previous.setAttribute('aria-describedby', 'hint');
    progress.setAttribute('role', 'status');
    progress.setAttribute('aria-live', 'polite');
    page.setAttribute('role', 'region');
    page.setAttribute('aria-label', '첫 화면');

    instance.destroy();

    expect(previous.getAttribute('aria-label')).toBe('이전 화면');
    expect(previous.getAttribute('aria-disabled')).toBe('false');
    expect(previous.getAttribute('aria-describedby')).toBe('hint');
    expect(progress.getAttribute('role')).toBe('status');
    expect(progress.getAttribute('aria-live')).toBe('polite');
    expect(progress.hasAttribute('aria-valuenow')).toBe(false);
    expect(page.getAttribute('role')).toBe('region');
    expect(page.getAttribute('aria-label')).toBe('첫 화면');
  });

  it('leaves disabled changes made by the author during the runtime', () => {
    document.body.innerHTML = `
      <button fs-prev disabled>Previous</button>
      <button fs-next>Next</button>
      <main fs><section>A</section><section>B</section><section>C</section></main>
    `;
    const instance = create(document.querySelector('[fs]'));
    const previous = document.querySelector('[fs-prev]');
    const next = document.querySelector('[fs-next]');

    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    // 작성자가 런타임 중 버튼 상태를 직접 바꿉니다.
    previous.disabled = false;
    next.disabled = true;

    instance.destroy();

    expect(previous.disabled).toBe(false);
    expect(next.disabled).toBe(true);
  });

  it('keeps native anchor behavior and disables step controls in responsive mode', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    document.body.innerHTML = `
      <button fs-next>Next</button>
      <a fs-move href="#second">Second</a>
      <main fs><section fs-anchor="first">A</section><section fs-anchor="second">B</section></main>
    `;
    const instance = create(document.querySelector('[fs]'), { breakpoint: 720 });
    const next = document.querySelector('[fs-next]');
    const move = document.querySelector('[fs-move]');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    move.dispatchEvent(event);

    expect(instance.state.responsive).toBe(true);
    expect(next.disabled).toBe(true);
    expect(event.defaultPrevented).toBe(false);
  });

  it('skips route-local steps when next and prev run in responsive mode', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    const root = mount(`
      <main fs>
        <section fs-step="3">Steps</section>
        <section>Next route</section>
      </main>
    `);
    const instance = create(root, { breakpoint: 720 });

    expect(instance.state.responsive).toBe(true);
    expect(await instance.next()).toBe(true);
    expect(instance.state.currentIndex).toBe(1);
    expect(await instance.prev()).toBe(true);
    expect(instance.state.currentIndex).toBe(0);
  });

  it('discovers newly added declarative controls on refresh', () => {
    const root = mount();
    const instance = create(root);
    const current = document.createElement('output');
    current.setAttribute('fs-current', '');
    document.body.prepend(current);

    instance.refresh();

    expect(current.textContent).toBe('1');
  });

  it('makes inactive pages and horizontal slides inert', async () => {
    const root = mount();
    const instance = create(root);
    const slides = instance.horizons.get(0).slides;

    expect(instance.pages[0].hasAttribute('inert')).toBe(false);
    expect(instance.pages[1].hasAttribute('inert')).toBe(true);
    expect(slides[0].hasAttribute('inert')).toBe(false);
    expect(slides[1].hasAttribute('inert')).toBe(true);

    await instance.next();

    expect(slides[0].hasAttribute('inert')).toBe(true);
    expect(slides[1].hasAttribute('inert')).toBe(false);
  });

  it('keeps active overlay controls available and relies on page inert when inactive', async () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="premium">
          <aside fs-overlay><button type="button" id="overlay-action">Action</button></aside>
          <article>One</article>
          <article>Two</article>
        </section>
        <section fs-anchor="after">After</section>
      </main>
    `);
    const button = root.querySelector('#overlay-action');
    const clicked = vi.fn();
    button.addEventListener('click', clicked);
    const instance = create(root);
    const overlay = root.querySelector('[fs-overlay]');

    button.focus();
    button.click();
    expect(document.activeElement).toBe(button);
    expect(clicked).toHaveBeenCalledOnce();
    expect(overlay.hasAttribute('inert')).toBe(false);
    expect(instance.pages[0].hasAttribute('inert')).toBe(false);

    await instance.moveTo('after');

    expect(overlay.hasAttribute('inert')).toBe(false);
    expect(instance.pages[0].hasAttribute('inert')).toBe(true);
    expect(button.closest('[inert]')).toBe(instance.pages[0]);
  });

  it('disables and rebuilds the runtime without losing the route', async () => {
    const root = mount();
    const instance = create(root);
    await instance.next();

    instance.disable();
    expect(instance.state.active).toBe(false);
    expect(root.hasAttribute('fs-disabled')).toBe(true);
    expect(root.querySelector('.swiper-wrapper')).toBeNull();

    instance.enable();
    expect(instance.state.active).toBe(true);
    expect(instance.state.currentIndex).toBe(1);
    expect(root.querySelector(':scope > .fs-vertical-wrapper')).not.toBeNull();
  });

  it('stops wheel, keyboard, and control input while disabled', async () => {
    document.body.innerHTML = `
      <button fs-prev>Previous</button>
      <button fs-next>Next</button>
      <main fs>
        <section fs-anchor="one">One</section>
        <section fs-anchor="two">Two</section>
        <section fs-anchor="three">Three</section>
      </main>
    `;
    const root = document.querySelector('[fs]');
    const instance = create(root, { wheelThreshold: 20, wheelIdle: 100 });
    const previous = document.querySelector('[fs-prev]');
    const next = document.querySelector('[fs-next]');
    await instance.moveTo(1);

    instance.disable();

    // 해체 뒤에는 입력 리스너가 없으므로 이벤트를 소비하지도, 경로를 바꾸지도 않는다.
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 });
    root.dispatchEvent(wheel);
    await Promise.resolve();
    expect(wheel.defaultPrevented).toBe(false);
    expect(instance.state.currentIndex).toBe(1);

    const key = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    });
    root.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
    expect(instance.state.currentIndex).toBe(1);

    // 컨트롤도 비활성 상태로 동기화되고 클릭이 경로를 바꾸지 않는다.
    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(true);
    next.click();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(1);
  });

  it('keeps the route and reattaches input and controls after enable', async () => {
    document.body.innerHTML = `
      <button fs-prev>Previous</button>
      <button fs-next>Next</button>
      <main fs>
        <section fs-anchor="one">One</section>
        <section fs-anchor="two">Two</section>
        <section fs-anchor="three">Three</section>
        <section fs-anchor="four">Four</section>
      </main>
    `;
    const root = document.querySelector('[fs]');
    const instance = create(root, { dots: true, wheelThreshold: 20, wheelIdle: 100 });
    const previous = document.querySelector('[fs-prev]');
    const next = document.querySelector('[fs-next]');
    await instance.moveTo(1);
    const view = root.getAttribute('fs-view');
    const dots = root.querySelectorAll('.fs-nav-vertical .fs-dot').length;

    instance.disable();
    expect(root.hasAttribute('fs-disabled')).toBe(true);
    expect(root.querySelector('.fs-vertical-wrapper')).toBeNull();
    expect(root.querySelectorAll('.fs-nav-vertical')).toHaveLength(0);

    instance.enable();
    expect(root.hasAttribute('fs-disabled')).toBe(false);
    expect(instance.state.active).toBe(true);
    expect(instance.state.currentIndex).toBe(1);
    expect(root.getAttribute('fs-view')).toBe(view);
    expect(root.querySelectorAll(':scope > .fs-vertical-wrapper')).toHaveLength(1);
    expect(root.querySelectorAll('.fs-nav-vertical')).toHaveLength(1);
    expect(root.querySelectorAll('.fs-nav-vertical .fs-dot')).toHaveLength(dots);
    expect(previous.disabled).toBe(false);
    expect(next.disabled).toBe(false);

    // 재구성한 컨트롤과 휠 입력이 같은 인스턴스에서 다시 동작한다.
    next.click();
    await vi.waitFor(() => expect(instance.state.currentIndex).toBe(2));

    root.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    await Promise.resolve();
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(3);
  });

  it('treats repeated disable and enable calls as no-ops', async () => {
    const root = mount();
    const instance = create(root, { dots: true });
    await instance.moveTo(1);

    instance.disable();
    const disabledMarkup = root.innerHTML;
    const disabledNodes = root.querySelectorAll('*').length;

    instance.disable();
    expect(root.hasAttribute('fs-disabled')).toBe(true);
    expect(instance.state.active).toBe(false);
    expect(root.innerHTML).toBe(disabledMarkup);
    expect(root.querySelectorAll('*')).toHaveLength(disabledNodes);

    instance.enable();
    const enabledMarkup = root.innerHTML;
    const enabledNodes = root.querySelectorAll('*').length;

    instance.enable();
    expect(root.hasAttribute('fs-disabled')).toBe(false);
    expect(instance.state.active).toBe(true);
    expect(root.innerHTML).toBe(enabledMarkup);
    expect(root.querySelectorAll('*')).toHaveLength(enabledNodes);
    expect(root.querySelectorAll(':scope > .fs-vertical-wrapper')).toHaveLength(1);
    expect(root.querySelectorAll('.fs-nav-vertical')).toHaveLength(1);
  });

  it('does not finish a transition after destroy invalidates the runtime', async () => {
    vi.useFakeTimers();
    const root = mount();
    const change = vi.fn();
    root.addEventListener('fullscroll:change', change);
    const instance = create(root, { speed: 20 });
    const moving = instance.next();

    instance.destroy();
    vi.advanceTimersByTime(201);

    await expect(moving).resolves.toBe(false);
    expect(change).not.toHaveBeenCalled();
    expect(instance.state.currentIndex).toBe(0);
  });

  it('scrolls the current route when manually enabling responsive mode', async () => {
    const root = mount();
    const instance = create(root, { breakpoint: 720 });
    await instance.moveTo(2);
    const target = instance.pages[2];
    const scrollIntoView = vi.fn();
    target.scrollIntoView = scrollIntoView;

    instance.disable();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
    instance.enable();

    expect(instance.state.responsive).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('does not capture wheel input inside fs-ignore', () => {
    const root = mount();
    const instance = create(root, { wheelThreshold: 20 });
    const ignored = document.createElement('div');
    ignored.setAttribute('fs-ignore', '');
    instance.routes[0].slide.append(ignored);
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 });

    ignored.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(instance.state.currentIndex).toBe(0);
  });

  it('does not capture wheel input over editable form controls', () => {
    const root = mount();
    const instance = create(root, { wheelThreshold: 20 });
    const textarea = document.createElement('textarea');
    instance.routes[0].slide.append(textarea);
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 });

    textarea.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(instance.state.currentIndex).toBe(0);
  });

  it('emits ready, change, and destroy events with public route details', async () => {
    const root = mount();
    const ready = vi.fn();
    const change = vi.fn();
    const destroy = vi.fn();
    root.addEventListener('fullscroll:ready', ready);
    root.addEventListener('fullscroll:change', change);
    root.addEventListener('fullscroll:destroy', destroy);
    const instance = create(root);

    expect(ready).toHaveBeenCalledOnce();
    expect(ready.mock.calls[0][0].detail.current.index).toBe(0);

    await instance.next({ trigger: 'test' });
    expect(change).toHaveBeenCalledOnce();
    expect(change.mock.calls[0][0].detail.trigger).toBe('test');
    expect(change.mock.calls[0][0].detail.destination.index).toBe(1);

    instance.destroy();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('keeps author-added pages in place when refresh rebuilds the runtime', () => {
    const root = mount();
    const instance = create(root);
    const added = document.createElement('section');
    added.setAttribute('fs-anchor', 'added');
    added.textContent = 'Added later';
    root.append(added);

    instance.refresh();

    expect(instance.state.total).toBe(6);
    expect(instance.pages.at(-1)).toBe(added);
    expect(root.querySelector('.fs-vertical-wrapper')?.lastElementChild).toBe(added);
  });

  it('refreshes real slides without reclassifying overlays and restores author order', () => {
    const root = mount(`
      <main fs>
        <section fs-horizon fs-anchor="premium">
          <aside id="overlay-top" fs-overlay class="author-overlay">Top</aside>
          <article id="slide-one">One</article>
          <nav id="overlay-middle" fs-overlay aria-label="Shared navigation">Middle</nav>
          <article id="slide-two">Two</article>
        </section>
      </main>
    `);
    const instance = create(root, { dots: true });
    const page = instance.pages[0];
    const overlay = root.querySelector('#overlay-top');
    const added = document.createElement('article');
    added.id = 'slide-three';
    added.textContent = 'Three';
    overlay.textContent = 'Changed shared content';
    page.append(added);

    instance.refresh();

    const horizon = instance.horizons.get(0);
    expect(instance.state.total).toBe(3);
    expect(horizon.slides).toHaveLength(3);
    expect(horizon.overlays).toHaveLength(2);
    expect(horizon.wrapper.querySelectorAll(':scope > article')).toHaveLength(3);
    expect(horizon.overlays.every((item) => item.parentElement === page)).toBe(true);
    expect(overlay.textContent).toBe('Changed shared content');
    expect(root.querySelectorAll('.fs-nav-horizon .fs-dot')).toHaveLength(3);

    instance.destroy();

    expect(Array.from(page.children, (child) => child.id)).toEqual([
      'overlay-top',
      'slide-one',
      'overlay-middle',
      'slide-two',
      'slide-three',
    ]);
    expect(overlay.hasAttribute('fs-overlay')).toBe(true);
    expect(overlay.className).toBe('author-overlay');
    expect(root.querySelector('.fs-horizon-wrapper')).toBeNull();
  });

  it('turns one touch swipe into one flattened route step', async () => {
    const root = mount();
    const instance = create(root);
    const target = instance.pages[0];

    dispatchTouch(target, 'touchstart', { id: 1, x: 200, y: 500 });
    dispatchTouch(target, 'touchend', { id: 1, x: 195, y: 400 });
    await Promise.resolve();

    expect(instance.state.currentIndex).toBe(1);
    expect(instance.state.current.slideIndex).toBe(1);
  });

  it('moves after a new touch gesture starts at an fs-scroll boundary', async () => {
    const root = mount();
    const instance = create(root);
    await instance.moveTo('details');
    const scrollArea = root.querySelector('[fs-scroll]');
    Object.defineProperties(scrollArea, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 600 },
      scrollTop: { configurable: true, writable: true, value: 100 },
    });

    dispatchTouch(scrollArea, 'touchstart', { id: 7, x: 180, y: 500 });
    scrollArea.scrollTop = 400;
    dispatchTouch(scrollArea, 'touchend', { id: 7, x: 180, y: 350 });
    await Promise.resolve();
    expect(instance.state.current.pageIndex).toBe(1);

    dispatchTouch(scrollArea, 'touchstart', { id: 8, x: 180, y: 500 });
    scrollArea.scrollTop = 430;
    dispatchTouch(scrollArea, 'touchend', { id: 8, x: 180, y: 350 });
    await Promise.resolve();
    expect(instance.state.current.pageIndex).toBe(2);
  });

  it('lets a page-level fs-scroll consume wheel input', async () => {
    vi.useFakeTimers();
    const root = mount(`
      <main fs>
        <section>A</section>
        <section fs-scroll>B</section>
        <section>C</section>
      </main>
    `);
    const instance = create(root, { wheelThreshold: 20, wheelIdle: 100 });
    await instance.moveTo(1);
    const page = instance.pages[1];
    Object.defineProperties(page, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 600 },
      scrollTop: { configurable: true, writable: true, value: 120 },
    });

    page.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    expect(instance.state.currentIndex).toBe(1);

    page.scrollTop = 400;
    vi.advanceTimersByTime(101);
    page.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(2);
  });

  it('lets a scrollable parent consume input when a nested area is at its boundary', async () => {
    vi.useFakeTimers();
    const root = mount(`
      <main fs>
        <section>A</section>
        <section><div fs-scroll><div id="nested" style="overflow-y:auto">Nested</div></div></section>
        <section>C</section>
      </main>
    `);
    const instance = create(root, { wheelThreshold: 20, wheelIdle: 100 });
    await instance.moveTo(1);
    const outer = root.querySelector('[fs-scroll]');
    const nested = root.querySelector('#nested');
    Object.defineProperties(outer, {
      clientHeight: { configurable: true, value: 300 },
      scrollHeight: { configurable: true, value: 900 },
      scrollTop: { configurable: true, writable: true, value: 200 },
    });
    Object.defineProperties(nested, {
      clientHeight: { configurable: true, value: 150 },
      scrollHeight: { configurable: true, value: 450 },
      scrollTop: { configurable: true, writable: true, value: 300 },
    });

    nested.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    expect(instance.state.currentIndex).toBe(1);

    outer.scrollTop = 600;
    vi.advanceTimersByTime(101);
    nested.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 80 }));
    await Promise.resolve();
    expect(instance.state.currentIndex).toBe(2);
  });

  it('preserves scroll position by default and resets only fs-scroll-reset areas on leave', async () => {
    const root = mount(`
      <main fs>
        <section>A</section>
        <section fs-scroll fs-scroll-reset>B</section>
        <section>C</section>
      </main>
    `);
    const instance = create(root);
    const scrollPage = instance.pages[1];
    Object.defineProperty(scrollPage, 'scrollTop', {
      configurable: true,
      writable: true,
      value: 0,
    });

    await instance.moveTo(1);
    scrollPage.scrollTop = 180;
    instance.disable();
    instance.enable();
    expect(scrollPage.scrollTop).toBe(180);

    await instance.moveTo(2);
    expect(scrollPage.scrollTop).toBe(0);
  });

  it('applies the latest location when popstate and hashchange arrive together', async () => {
    const root = mount();
    const instance = create(root, { history: true, speed: 20 });

    window.history.replaceState({}, '', '#details');
    instance.location.onChange();
    window.history.replaceState({}, '', '#outro');
    instance.location.onChange();

    await vi.waitFor(() => {
      expect(instance.state.current.anchor).toBe('outro');
    });
  });

  it('restores the source DOM and author attributes on destroy', () => {
    const root = mount();
    const before = root.outerHTML;
    const instance = create(root, { dots: true });

    instance.destroy();

    expect(root.outerHTML).toBe(before);
    expect(FullScroll.get(root)).toBeNull();
    expect(FakeSwiper.instances.every((swiper) => swiper.destroyed)).toBe(true);
  });

  it('ignores keyboard input that starts outside the fs root', async () => {
    document.body.innerHTML = `
      <div id="modal"><div id="modal-panel" tabindex="-1">Modal</div></div>
      <main fs><section>A</section><section>B</section></main>
    `;
    const instance = create(document.querySelector('[fs]'));
    const panel = document.getElementById('modal-panel');
    const outside = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    });

    panel.dispatchEvent(outside);
    await Promise.resolve();

    expect(outside.defaultPrevented).toBe(false);
    expect(instance.state.currentIndex).toBe(0);

    instance.pages[0].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    await Promise.resolve();

    expect(instance.state.currentIndex).toBe(1);
  });

  it('keeps author attributes, classes, and styles across refresh and destroy', () => {
    document.body.innerHTML = `
      <main fs>
        <section id="author-page" class="author-page" data-state="closed" style="color: tomato">A</section>
        <section>B</section>
      </main>
    `;
    const root = document.querySelector('[fs]');
    const page = document.getElementById('author-page');
    const instance = create(root);

    page.classList.add('is-open');
    page.setAttribute('data-state', 'open');
    page.setAttribute('aria-expanded', 'true');

    instance.refresh();

    expect(page.getAttribute('data-state')).toBe('open');
    expect(page.getAttribute('aria-expanded')).toBe('true');
    expect(page.classList.contains('is-open')).toBe(true);
    expect(page.classList.contains('author-page')).toBe(true);
    expect(page.classList.contains('swiper-slide')).toBe(true);
    expect(page.style.color).toBe('tomato');

    page.classList.add('swiper-slide-active');
    instance.destroy();

    expect(page.getAttribute('data-state')).toBe('open');
    expect(page.getAttribute('aria-expanded')).toBe('true');
    expect(page.classList.contains('is-open')).toBe(true);
    expect(page.classList.contains('author-page')).toBe(true);
    expect(page.classList.contains('swiper-slide')).toBe(false);
    expect(page.classList.contains('swiper-slide-active')).toBe(false);
    expect(page.hasAttribute('fs-active')).toBe(false);
    expect(page.hasAttribute('inert')).toBe(false);
    expect(page.style.color).toBe('tomato');
    expect(root.hasAttribute('style')).toBe(false);
    expect(root.classList.contains('fs-root')).toBe(false);
  });
});

describe('flow geometry observer', () => {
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

  const flowMarkup = `
    <main fs>
      <section id="plain">Plain</section>
      <section id="flow-page" fs-flow>Flow</section>
      <section fs-horizon>
        <article id="normal-slide">A</article>
        <article id="flow-slide" fs-flow>B</article>
      </section>
      <footer id="footer" fs-page fs-flow="footer">Footer</footer>
    </main>
  `;

  beforeEach(() => {
    FakeResizeObserver.instances = [];
    globalThis.ResizeObserver = FakeResizeObserver;
  });

  afterEach(() => {
    delete globalThis.ResizeObserver;
  });

  it('observes only fs-flow pages, flow slides, and the footer', () => {
    const root = mount(flowMarkup);
    create(root);

    const observed = Array.from(FakeResizeObserver.instances[0].targets).map(
      (element) => element.id,
    );
    expect(observed).toEqual(['flow-page', 'flow-slide', 'footer']);
  });

  it('recalculates the grid once when a flow page grows', () => {
    const root = mount(flowMarkup);
    const instance = create(root);
    instance.rootSwiper.update = vi.fn();
    const layout = vi.fn();
    root.addEventListener('fullscroll:layout', layout);
    const observer = FakeResizeObserver.instances[0];
    const flowPage = document.getElementById('flow-page');

    // 첫 콜백은 기준값만 기록한다.
    observer.emit(flowPage, 800, 200);
    expect(instance.rootSwiper.update).not.toHaveBeenCalled();

    observer.emit(flowPage, 800, 240);
    expect(instance.rootSwiper.update).toHaveBeenCalledTimes(1);
    expect(layout).toHaveBeenCalledTimes(1);
    expect(layout.mock.calls[0][0].detail).toMatchObject({ reason: 'flow' });
    expect(instance.state.currentIndex).toBe(0);
  });

  it('stays off when observeFlow is false', () => {
    const root = mount(flowMarkup);
    create(root, { observeFlow: false });

    expect(FakeResizeObserver.instances).toHaveLength(0);
  });

  it('disconnects on destroy', () => {
    const root = mount(flowMarkup);
    const instance = create(root);
    const observer = FakeResizeObserver.instances[0];

    instance.destroy();

    expect(observer.disconnected).toBe(true);
  });

  it('defers geometry updates while a route change is running', async () => {
    const root = mount(flowMarkup);
    const instance = create(root);
    instance.rootSwiper.update = vi.fn();
    const layout = vi.fn();
    root.addEventListener('fullscroll:layout', layout);

    instance.moving = true;
    expect(instance.updateRouteGeometry('flow')).toBe(false);

    instance.moving = false;
    instance.pendingGeometry = true;
    await instance.moveTo(1);

    // 이동이 끝난 뒤 보류된 갱신을 한 번 적용한다.
    expect(layout).toHaveBeenCalledTimes(1);
    expect(instance.rootSwiper.update).toHaveBeenCalledTimes(1);
  });
});

describe('effect presets', () => {
  const presets = ['cover', 'flip', 'page', 'carousel', 'dolly', 'cartwheel', 'pop', 'cube'];

  it('lists every preset', () => {
    for (const name of presets) expect(EFFECT_NAMES).toContain(name);
  });

  it('maps every preset to a creative pair', () => {
    for (const name of presets) {
      const options = effectOptions(name, 'horizontal');
      expect(options.effect).toBe('creative');
      expect(options.creativeEffect.prev).toBeTypeOf('object');
      expect(options.creativeEffect.next).toBeTypeOf('object');
    }
  });

  it('keeps the hinge presets on their origin and axis', () => {
    expect(effectOptions('page').creativeEffect.prev.origin).toBe('left center');
    expect(effectOptions('page', 'vertical').creativeEffect.prev.origin).toBe('center top');
    expect(effectOptions('cube').creativeEffect.next.origin).toBe('left center');
    expect(effectOptions('cube', 'vertical').creativeEffect.prev.rotate).toEqual([70, 0, 0]);
    expect(effectOptions('flip').creativeEffect.next.rotate).toEqual([110, 0, 0]);
    expect(effectOptions('pop').creativeEffect.next.opacity).toBe(0);
    expect(effectOptions('flip').creativeEffect.prev.origin).toBe('center center');
    expect(effectOptions('page').creativeEffect.next.origin).toBe('center center');
    expect(effectOptions('cover', 'vertical').creativeEffect.next.translate).toEqual([0, '100%', -60]);
  });
});

describe('effect paths', () => {
  const creative = [
    'zoom', 'cover', 'flip', 'page', 'carousel', 'dolly', 'cartwheel', 'pop', 'cube',
    'creative', 'depth', 'layers',
  ];

  it('lists every effect once', () => {
    expect(EFFECT_NAMES).toHaveLength(15);
    expect(new Set(EFFECT_NAMES).size).toBe(15);
  });

  it('gives the mount and per-slide paths the same creative params', () => {
    for (const name of creative) {
      for (const direction of ['horizontal', 'vertical']) {
        expect(effectOptions(name, direction)).toEqual({
          effect: 'creative',
          creativeEffect: creativeEffect(name, direction),
        });
      }
    }
  });
});
