const STATIC_EFFECTS = Object.freeze({
  slide: { effect: 'slide' },
  fade: { effect: 'fade', fadeEffect: { crossFade: true } },
  blur: { effect: 'fade', fadeEffect: { crossFade: true } },
});

const DIRECTIONAL_EFFECTS = new Set(['creative', 'depth', 'layers']);

function translate(direction, offset, depth = 0) {
  return direction === 'vertical' ? [0, offset, depth] : [offset, 0, depth];
}

function directionalEffect(effect, direction) {
  if (effect === 'creative') {
    return {
      effect: 'creative',
      creativeEffect: {
        prev: { translate: translate(direction, '-20%', -240), scale: 0.9, opacity: 0 },
        next: { translate: translate(direction, '100%'), opacity: 0 },
      },
    };
  }

  if (effect === 'depth') {
    return {
      effect: 'creative',
      creativeEffect: {
        perspective: true,
        limitProgress: 1,
        prev: { translate: [0, 0, -520], scale: 0.88, opacity: 0.14 },
        next: { translate: translate(direction, '94%', -80), scale: 0.98, opacity: 0 },
      },
    };
  }

  return {
    effect: 'creative',
    creativeEffect: {
      limitProgress: 2,
      prev: { translate: translate(direction, '-110%', -260), rotate: [0, 0, -12], opacity: 0 },
      next: { translate: translate(direction, '110%', -260), rotate: [0, 0, 12], opacity: 0 },
    },
  };
}

// 축과 무관한 효과와, 축에 따라 이동 방향만 바꾸는 효과입니다. 모두 Swiper
// creative 파라미터로만 표현하므로 슬라이드별 교체에 런타임 수정이 필요 없습니다.
// `cube`는 이웃 두 면만 흉내 낸 근사 프리셋입니다. 실제 큐브는 슬라이드 폭의
// 절반만큼 translateZ가 필요해 기하 훅 없이는 정확히 만들 수 없습니다.
const PRESET_EFFECTS = Object.freeze({
  zoom: () => ({
    prev: { translate: [0, 0, -500], scale: 0.65, opacity: 0 },
    next: { translate: [0, 0, -500], scale: 1.25, opacity: 0 },
  }),
  cover: (direction) => ({
    prev: { translate: translate(direction, 0, -80), scale: 0.94, opacity: 0.55 },
    next: { translate: translate(direction, '100%', -60) },
  }),
  // 90°를 넘겨야 backface가 사라지며 들어오는 면이 드러납니다. 86°에서는
  // 끝까지 나가는 면이 가려고 마지막에 갑자기 바뀝니다.
  flip: () => ({
    prev: { translate: [0, 0, -260], rotate: [-110, 0, 0] },
    next: { translate: [0, 0, -260], rotate: [110, 0, 0] },
  }),
  page: (direction) =>
    direction === 'vertical'
      ? {
          prev: { origin: 'center top', translate: [0, 0, -120], rotate: [80, 0, 0] },
          next: { scale: 0.97 },
        }
      : {
          prev: { origin: 'left center', translate: [0, 0, -120], rotate: [0, 80, 0] },
          next: { scale: 0.97 },
        },
  carousel: (direction) => ({
    prev: {
      translate: translate(direction, '-45%', -600),
      rotate: [0, -150, 0],
      scale: 0.55,
      opacity: 0,
    },
    next: {
      translate: translate(direction, '45%', -600),
      rotate: [0, 150, 0],
      scale: 0.55,
      opacity: 0,
    },
  }),
  dolly: () => ({
    prev: { translate: [0, 0, -120], scale: 1.45, opacity: 0 },
    next: { translate: [0, 0, -600], scale: 0.55, opacity: 0 },
  }),
  cartwheel: (direction) => ({
    prev: { translate: translate(direction, '-55%', -300), rotate: [0, 0, -140], scale: 0.75, opacity: 0 },
    next: { translate: translate(direction, '100%', -200), rotate: [0, 0, 140], scale: 0.9, opacity: 0 },
  }),
  pop: () => ({
    prev: { scale: 1.3, opacity: 0 },
    next: { scale: 0.7, opacity: 0 },
  }),
  cube: (direction) =>
    direction === 'vertical'
      ? {
          prev: { origin: 'center bottom', translate: [0, 0, -140], rotate: [70, 0, 0] },
          next: { origin: 'center top', translate: [0, 0, -140], rotate: [-70, 0, 0] },
        }
      : {
          prev: { origin: 'right center', translate: [0, 0, -140], rotate: [0, 70, 0] },
          next: { origin: 'left center', translate: [0, 0, -140], rotate: [0, -70, 0] },
        },
});

const CREATIVE_ENTRY_DEFAULTS = Object.freeze({
  translate: [0, 0, 0],
  rotate: [0, 0, 0],
  scale: 1,
  opacity: 1,
  // Swiper는 origin이 있을 때만 transform-origin을 바꿉니다. 효과마다 항상
  // 넘겨야 page/cube를 지나온 슬라이드에 이전 회전축이 남지 않습니다.
  origin: 'center center',
});

export const CREATIVE_OVERRIDE_KEYS = Object.freeze(['translate', 'rotate', 'scale', 'opacity']);

// creative는 rotate/scale/opacity가 항상 있다고 가정합니다. 효과별로 필요한
// 값만 적고 나머지는 기본값으로 채워, 런타임에 파라미터를 바꿔도 안전하게 합니다.
function normalizeCreativeEntry(entry = {}) {
  return {
    ...entry,
    translate: [...(entry.translate ?? CREATIVE_ENTRY_DEFAULTS.translate)],
    rotate: [...(entry.rotate ?? CREATIVE_ENTRY_DEFAULTS.rotate)],
    scale: entry.scale ?? CREATIVE_ENTRY_DEFAULTS.scale,
    opacity: entry.opacity ?? CREATIVE_ENTRY_DEFAULTS.opacity,
    origin: entry.origin ?? CREATIVE_ENTRY_DEFAULTS.origin,
  };
}

// `effects` 옵션으로 넘긴 값만 프리셋 위에 덮습니다. 덮지 않은 값은 프리셋 그대로입니다.
function mergeCreativeOverride(entry, override = {}) {
  if (!override) return entry;

  const merged = { ...entry };
  if (override.translate !== undefined) merged.translate = [...override.translate];
  if (override.rotate !== undefined) merged.rotate = [...override.rotate];
  if (override.scale !== undefined) merged.scale = override.scale;
  if (override.opacity !== undefined) merged.opacity = override.opacity;
  return merged;
}

/**
 * Swiper creative 파라미터로 표현한 효과. 슬라이드별 효과는 이 값들을
 * 전환 직전에 목적지 슬라이드의 값으로 바꿔 한 축에서 섞어 씁니다.
 */
function creativeParams(effect, direction, overrides = null) {
  let params;

  if (effect === 'slide') {
    params = {
      prev: { translate: translate(direction, '-100%') },
      next: { translate: translate(direction, '100%') },
    };
  } else if (effect === 'fade' || effect === 'blur') {
    params = {
      prev: { opacity: 0 },
      next: { opacity: 0 },
    };
  } else if (Object.hasOwn(PRESET_EFFECTS, effect)) {
    params = PRESET_EFFECTS[effect](direction);
  } else {
    params = directionalEffect(effect, direction).creativeEffect;
  }

  const { prev, next, ...presetParams } = params;
  return {
    // Swiper가 extendParams로 채워 주는 값들입니다. 런타임에 통째로 교체할 때도
    // 이 값들이 없으면 progressMultiplier가 undefined가 되어 변환이 NaN이 됩니다.
    limitProgress: 1,
    progressMultiplier: 1,
    perspective: true,
    ...presetParams,
    prev: mergeCreativeOverride(normalizeCreativeEntry(prev), overrides?.prev),
    next: mergeCreativeOverride(normalizeCreativeEntry(next), overrides?.next),
  };
}

export function isEffectName(value) {
  return (
    typeof value === 'string' &&
    (Object.hasOwn(STATIC_EFFECTS, value) ||
      Object.hasOwn(PRESET_EFFECTS, value) ||
      DIRECTIONAL_EFFECTS.has(value))
  );
}

export function resolveEffect(value, fallback = 'slide') {
  return isEffectName(value) ? value : fallback;
}

export function effectOptions(name, direction = 'horizontal') {
  const effect = resolveEffect(name);
  // 축 마운트도 정규화해, page/cube가 아닌 효과로 바뀔 때 회전축을 되돌립니다.
  return STATIC_EFFECTS[effect] ?? {
    effect: 'creative',
    creativeEffect: creativeParams(effect, direction),
  };
}

export function creativeEffect(name, direction = 'horizontal', overrides = null) {
  return creativeParams(resolveEffect(name), direction, overrides);
}

export function creativeEffectOptions(name, direction = 'horizontal', overrides = null) {
  return { effect: 'creative', creativeEffect: creativeEffect(name, direction, overrides) };
}

export const EFFECT_NAMES = Object.freeze([
  ...Object.keys(STATIC_EFFECTS),
  ...Object.keys(PRESET_EFFECTS),
  ...DIRECTIONAL_EFFECTS,
]);
