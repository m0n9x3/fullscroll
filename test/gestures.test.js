import { describe, expect, it } from 'vitest';
import { normalizeWheelDelta } from '../src/gestures.js';

// WheelEvent.DOM_DELTA_PIXEL = 0, DOM_DELTA_LINE = 1, DOM_DELTA_PAGE = 2
describe('normalizeWheelDelta', () => {
  it('keeps pixel deltas unchanged', () => {
    expect(normalizeWheelDelta({ deltaMode: 0, deltaY: 120 })).toBe(120);
  });

  it('converts line deltas with a 16px line height and keeps the sign', () => {
    expect(normalizeWheelDelta({ deltaMode: 1, deltaY: 3 })).toBe(48);
    expect(normalizeWheelDelta({ deltaMode: 1, deltaY: -2 })).toBe(-32);
  });

  it('converts page deltas with the viewport height', () => {
    expect(normalizeWheelDelta({ deltaMode: 2, deltaY: 2 })).toBe(window.innerHeight * 2);
  });
});
