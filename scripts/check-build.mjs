import { readFile, readdir, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const limits = new Map([
  // 56KB: the author-attribute preserving restore added ~2KB (src/dom.js), the
  // observeFlow ResizeObserver added ~1.7KB (src/geometry.js), per-slide
  // [fs-effect] added ~2.4KB (src/effects.js, src/fullscroll.js), and the runtime
  // setEffect, effect overrides, ignored-effect warnings, and effectchange added
  // ~2.7KB (src/fullscroll.js, src/config.js, src/runtime.js, src/routes.js),
  // and the eight pure creative presets added ~1.3KB (src/effects.js).
  ['dist/fullscroll.min.js', 56 * 1024],
  ['dist/fullscroll.min.css', 6 * 1024],
  ['dist/fullscroll.d.ts', 12 * 1024],
  ['examples/mobile/index.html', 400 * 1024],
]);

const rows = [];
for (const [file, maximum] of limits) {
  const details = await stat(file);
  const gzip = gzipSync(await readFile(file)).length;
  rows.push({ file, size: details.size, maximum, gzip });
}

// PR 본문에 남길 수 있도록 raw 한도와 gzip 참고값을 함께 출력합니다.
console.log('배포물 크기 (raw / 한도 / gzip)');
for (const { file, size, maximum, gzip } of rows) {
  const headroom = maximum - size;
  console.log(
    `${file.padEnd(32)} ${String(size).padStart(7)}B / ${String(maximum).padStart(7)}B` +
      ` · 여유 ${String(headroom).padStart(6)}B · gzip ${String(gzip).padStart(6)}B`,
  );
}

for (const { file, size, maximum } of rows) {
  if (size > maximum) {
    throw new Error(`${file} 크기가 제한을 넘었습니다: ${size} > ${maximum}`);
  }
}

const required = [
  'dist/fullscroll.esm.js',
  'dist/gsap.esm.js',
  'dist/fullscroll.js',
  'dist/fullscroll.css',
  'dist/fullscroll.d.ts',
  'dist/gsap.d.ts',
];

await Promise.all(required.map((file) => stat(file)));

const [packageJson, esm] = await Promise.all([
  readFile('package.json', 'utf8').then(JSON.parse),
  readFile('dist/fullscroll.esm.js', 'utf8'),
]);

// CommonJS 소비자는 exports의 require 조건을 타므로, 그 경로가 실제 CJS 파일인지까지 확인합니다.
for (const name of ['.', './gsap']) {
  const file = packageJson.exports[name]?.require;
  if (!file || !(await readFile(file, 'utf8')).includes('module.exports')) {
    throw new Error(`package.json exports['${name}'].require가 CommonJS 파일을 가리키지 않습니다: ${file}`);
  }
}

if (!esm.includes(`var VERSION = "${packageJson.version}"`)) {
  throw new Error('package.json 버전과 배포 JavaScript 버전이 일치하지 않습니다.');
}

// GitHub Pages는 node_modules를 제공하지 않으므로, 데모는 저장소에 포함한 번들만 참조해야 합니다.
await stat('examples/vendor/swiper/swiper-bundle.min.js');
await stat('examples/vendor/swiper/swiper-bundle.min.css');
await stat('examples/vendor/gsap/gsap.min.js');

const demoFiles = ['examples/index.html'];
for (const entry of await readdir('examples', { withFileTypes: true })) {
  if (entry.isDirectory() && entry.name !== 'mobile') {
    demoFiles.push(`examples/${entry.name}/index.html`);
  }
}

for (const file of demoFiles) {
  const html = await readFile(file, 'utf8').catch(() => '');
  if (html.includes('node_modules/swiper') || html.includes('node_modules/gsap')) {
    throw new Error(
      `${file}이 node_modules의 번들을 참조합니다. examples/vendor를 사용하세요.`,
    );
  }
}
