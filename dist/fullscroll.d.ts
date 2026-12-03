import type Swiper from 'swiper';
import type { SwiperOptions } from 'swiper/types';

export type FullScrollEffect =
  | 'slide'
  | 'fade'
  | 'blur'
  | 'creative'
  | 'depth'
  | 'layers'
  | 'zoom'
  | 'cover'
  | 'flip'
  | 'page'
  | 'carousel'
  | 'dolly'
  | 'cartwheel'
  | 'pop'
  | 'cube';

export interface FullScrollCreativeEntry {
  translate?: [string | number, string | number, string | number];
  rotate?: [number, number, number];
  scale?: number;
  opacity?: number;
  // `origin`은 `page`·`cube` 프리셋에 고정되어 여기서는 덮을 수 없습니다.
}

/** `effects` 옵션으로 프리셋을 덮는 값. 없는 값은 프리셋을 그대로 씁니다. */
export interface FullScrollEffectOverride {
  prev?: FullScrollCreativeEntry;
  next?: FullScrollCreativeEntry;
}

export interface FullScrollRoute {
  readonly index: number;
  readonly pageIndex: number;
  readonly slideIndex: number | null;
  readonly anchor: string | null;
  readonly page: HTMLElement;
  readonly slide: HTMLElement | null;
  readonly effect: FullScrollEffect | null;
  readonly flow: boolean;
  readonly flowFooter: boolean;
  readonly flowEnterSide: 'prev' | 'next' | null;
  readonly flowExitSide: 'prev' | 'next' | null;
  readonly horizonOnly: boolean;
  readonly horizonFirst: boolean;
  readonly stepMax: number;
  readonly stepReentry: 'preserve' | 'first' | 'last' | null;
}

export interface FullScrollState {
  readonly version: string;
  readonly active: boolean;
  readonly responsive: boolean;
  readonly moving: boolean;
  readonly currentIndex: number;
  readonly total: number;
  readonly currentStep: number;
  readonly totalSteps: number;
  readonly current: FullScrollRoute | null;
  readonly routes: readonly FullScrollRoute[];
}

export interface FullScrollLabels {
  navigation?: string;
  page?: string;
  horizonNavigation?: string;
  horizonPage?: string;
}

export interface FullScrollOptions {
  speed?: number;
  easing?: string;
  breakpoint?: number;
  wheelThreshold?: number;
  wheelIdle?: number;
  touchThreshold?: number;
  dots?: boolean;
  history?: boolean;
  /** `[fs-flow]` 요소의 자연 크기 변화를 감지해 그리드를 자동으로 갱신합니다. 기본값 true. */
  observeFlow?: boolean;
  effect?: FullScrollEffect;
  /** 슬라이드별 효과가 있는 축(creative로 마운트되는 축)의 프리셋 값만 덮습니다. */
  effects?: Partial<Record<FullScrollEffect, FullScrollEffectOverride>>;
  stepReentry?: 'preserve' | 'first' | 'last';
  themeTarget?: string;
  labels?: FullScrollLabels;
  Swiper?: typeof Swiper;
  verticalSwiper?: SwiperOptions;
  horizontalSwiper?: SwiperOptions;
}

export interface FullScrollMoveOptions {
  trigger?: string;
  updateHistory?: boolean;
  instant?: boolean;
}

export default class FullScroll {
  static readonly version: string;
  static get(target: string | HTMLElement): FullScroll | null;

  constructor(target: string | HTMLElement, options?: FullScrollOptions);

  readonly root: HTMLElement;
  readonly state: FullScrollState;

  next(options?: FullScrollMoveOptions): Promise<boolean>;
  prev(options?: FullScrollMoveOptions): Promise<boolean>;
  moveTo(
    target: string | number,
    slideIndex?: number,
    options?: FullScrollMoveOptions,
  ): Promise<boolean>;
  /**
   * 페이지 효과를 바꿉니다. 전환 중에는 `false`이고, 축 설정이 달라지면
   * 현재 위치를 유지한 채 런타임을 다시 만듭니다.
   */
  setEffect(target: string | number, effect?: FullScrollEffect | null): boolean;
  enable(): void;
  disable(): void;
  refresh(): void;
  destroy(): void;
}

export { FullScroll };
