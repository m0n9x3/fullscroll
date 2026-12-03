const STATIC_EFFECTS = Object.freeze({
  slide: { effect: 'slide' },
  fade: { effect: 'fade', fadeEffect: { crossFade: true } },
  blur: { effect: 'fade', fadeEffect: { crossFade: true } },
  zoom: {
    effect: 'creative',
    creativeEffect: {
      prev: { translate: [0, 0, -500], scale: 0.65, opacity: 0 },
      next: { translate: [0, 0, -500], scale: 1.25, opacity: 0 },
    },
  },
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

const CREATIVE_ENTRY_DEFAULTS = Object.freeze({
  translate: [0, 0, 0],
  rotate: [0, 0, 0],
  scale: 1,
  opacity: 1,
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
  } else if (effect === 'zoom') {
    params = STATIC_EFFECTS.zoom.creativeEffect;
  } else {
    params = directionalEffect(effect, direction).creativeEffect;
  }

  return {
    // Swiper가 extendParams로 채워 주는 값들입니다. 런타임에 통째로 교체할 때도
    // 이 값들이 없으면 progressMultiplier가 undefined가 되어 변환이 NaN이 됩니다.
    limitProgress: 1,
    progressMultiplier: 1,
    perspective: true,
    ...params,
    prev: mergeCreativeOverride(normalizeCreativeEntry(params.prev), overrides?.prev),
    next: mergeCreativeOverride(normalizeCreativeEntry(params.next), overrides?.next),
  };
}

export function isEffectName(value) {
  return typeof value === 'string' && (Object.hasOwn(STATIC_EFFECTS, value) || DIRECTIONAL_EFFECTS.has(value));
}

export function resolveEffect(value, fallback = 'slide') {
  return isEffectName(value) ? value : fallback;
}

export function effectOptions(name, direction = 'horizontal') {
  const effect = resolveEffect(name);
  return DIRECTIONAL_EFFECTS.has(effect)
    ? directionalEffect(effect, direction)
    : STATIC_EFFECTS[effect];
}

export function creativeEffect(name, direction = 'horizontal', overrides = null) {
  return creativeParams(resolveEffect(name), direction, overrides);
}

export function creativeEffectOptions(name, direction = 'horizontal', overrides = null) {
  return { effect: 'creative', creativeEffect: creativeEffect(name, direction, overrides) };
}

export const EFFECT_NAMES = Object.freeze([...Object.keys(STATIC_EFFECTS), ...DIRECTIONAL_EFFECTS]);
