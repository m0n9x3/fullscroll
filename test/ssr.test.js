// @vitest-environment node
import { expect, it } from 'vitest';
import FullScroll, { FullScroll as NamedFullScroll } from '../src/index.js';
import { createGsapScenes } from '../src/gsap.js';

it('imports the runtime and GSAP adapter without a DOM', () => {
  expect(FullScroll).toBe(NamedFullScroll);
  expect(FullScroll.version).toBe('1.4.0');
  expect(typeof createGsapScenes).toBe('function');
});
