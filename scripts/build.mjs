import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

// import/require 조건이 같은 소스에서 나오도록 ESM·CJS를 한 설정으로 묶어 빌드합니다.
const libraries = [
  ['src/index.js', 'dist/fullscroll.esm.js', 'dist/fullscroll.cjs'],
  ['src/gsap.js', 'dist/gsap.esm.js', 'dist/gsap.cjs'],
];

const libraryBuilds = libraries.flatMap(([entry, esmOut, cjsOut]) =>
  [
    { format: 'esm', outfile: esmOut },
    { format: 'cjs', outfile: cjsOut },
  ].map(({ format, outfile }) =>
    build({
      entryPoints: [entry],
      bundle: true,
      format,
      outfile,
      sourcemap: true,
      target: ['es2020'],
    }),
  ),
);

await Promise.all([
  ...libraryBuilds,
  build({
    entryPoints: ['src/browser.js'],
    bundle: true,
    format: 'iife',
    outfile: 'dist/fullscroll.js',
    sourcemap: true,
    target: ['es2020'],
  }),
  build({
    entryPoints: ['src/browser.js'],
    bundle: true,
    format: 'iife',
    outfile: 'dist/fullscroll.min.js',
    minify: true,
    sourcemap: true,
    target: ['es2020'],
  }),
  build({
    entryPoints: ['src/fullscroll.css'],
    bundle: true,
    outfile: 'dist/fullscroll.css',
    target: ['es2020'],
  }),
  build({
    entryPoints: ['src/fullscroll.css'],
    bundle: true,
    outfile: 'dist/fullscroll.min.css',
    minify: true,
    target: ['es2020'],
  }),
]);

await cp('src/fullscroll.d.ts', 'dist/fullscroll.d.ts');
await cp('src/gsap.d.ts', 'dist/gsap.d.ts');
