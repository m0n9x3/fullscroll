import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

// import/require 조건이 같은 소스에서 나오도록 ESM·CJS를 같은 목록에서 빌드합니다.
const libraries = [
  ['src/index.js', 'dist/fullscroll.esm.js', 'dist/fullscroll.cjs'],
  ['src/gsap.js', 'dist/gsap.esm.js', 'dist/gsap.cjs'],
];

const bundles = [
  ...libraries.flatMap(([entry, esmOut, cjsOut]) => [
    { entry, format: 'esm', outfile: esmOut, sourcemap: true },
    { entry, format: 'cjs', outfile: cjsOut, sourcemap: true },
  ]),
  { entry: 'src/browser.js', format: 'iife', outfile: 'dist/fullscroll.js', sourcemap: true },
  {
    entry: 'src/browser.js',
    format: 'iife',
    outfile: 'dist/fullscroll.min.js',
    minify: true,
    sourcemap: true,
  },
  { entry: 'src/fullscroll.css', outfile: 'dist/fullscroll.css' },
  { entry: 'src/fullscroll.css', outfile: 'dist/fullscroll.min.css', minify: true },
];

await Promise.all(
  bundles.map(({ entry, ...options }) =>
    build({ entryPoints: [entry], bundle: true, target: ['es2020'], ...options }),
  ),
);

await cp('src/fullscroll.d.ts', 'dist/fullscroll.d.ts');
await cp('src/gsap.d.ts', 'dist/gsap.d.ts');
