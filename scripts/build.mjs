import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);

// 체크아웃 줄바꿈(CRLF)이 소스맵에 섞이면 OS마다 dist가 달라집니다.
// 빌드가 읽는 소스는 항상 LF로 정규화해 결과를 결정적으로 만듭니다.
const lfSources = {
  name: 'lf-sources',
  setup(built) {
    built.onLoad({ filter: /[\\/]src[\\/].*\.(js|css)$/ }, async ({ path }) => ({
      contents: (await readFile(path, 'utf8')).replace(/\r\n/g, '\n'),
      loader: path.endsWith('.css') ? 'css' : 'js',
    }));
  },
};

async function copyLf(from, to) {
  const contents = await readFile(from, 'utf8');
  await writeFile(to, contents.replace(/\r\n/g, '\n'), 'utf8');
}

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
    build({
      entryPoints: [entry],
      bundle: true,
      target: ['es2020'],
      plugins: [lfSources],
      ...options,
    }),
  ),
);

await copyLf('src/fullscroll.d.ts', 'dist/fullscroll.d.ts');
await copyLf('src/gsap.d.ts', 'dist/gsap.d.ts');
