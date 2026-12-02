import { readFile, stat } from 'node:fs/promises';

const limits = new Map([
  // 48KB: the author-attribute preserving restore added ~2KB (src/dom.js) and the
  // observeFlow ResizeObserver added ~1.7KB (src/geometry.js).
  ['dist/fullscroll.min.js', 48 * 1024],
  ['dist/fullscroll.min.css', 6 * 1024],
  ['dist/fullscroll.d.ts', 12 * 1024],
  ['examples/mobile/index.html', 400 * 1024],
]);

for (const [file, maximum] of limits) {
  const details = await stat(file);
  if (details.size > maximum) {
    throw new Error(`${file} 크기가 제한을 넘었습니다: ${details.size} > ${maximum}`);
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
