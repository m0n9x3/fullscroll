# FullScroll

세로 화면과 가로 카드가 번갈아 나오는 사이트를 위한 바닐라 JavaScript 컨트롤러입니다. Swiper 14를 애니메이션 엔진으로 쓰지만, 작성자는 Swiper 래퍼나 슬라이드 클래스를 만들지 않습니다. 화면 경로, 입력, 컨트롤, 상태를 FullScroll이 하나로 묶습니다.

[데모 17개](https://m0n9x3.github.io/fullscroll/examples/) · [기능 큐시트](https://m0n9x3.github.io/fullscroll/examples/docs/) · [전체 레퍼런스](FEATURES.md)

```text
SECTION 01 ─→ HORIZON 1 · 2 · 3 ─→ SECTION 02 ─→ FOOTER
```

휠 한 번, 키 한 번, 스와이프 한 번이 이 경로의 한 칸입니다. 가로 그룹의 끝에서는 다시 세로로 이어집니다.

## 설치

```bash
npm install @fullscroll/core swiper
```

Swiper는 peer 의존성이며 FullScroll 번들에 포함되지 않습니다. 브라우저에서 직접 불러올 때는 Swiper CSS, FullScroll CSS, Swiper JS, FullScroll JS 순서로 넣습니다.

`fullscroll.min.js`와 `fullscroll.min.css`는 [Releases](https://github.com/m0n9x3/fullscroll/releases/latest)의 릴리즈 에셋에서도 바로 내려받을 수 있습니다.

```html
<link rel="stylesheet" href="/swiper/swiper-bundle.min.css">
<link rel="stylesheet" href="/fullscroll/dist/fullscroll.min.css">

<script src="/swiper/swiper-bundle.min.js"></script>
<script src="/fullscroll/dist/fullscroll.min.js"></script>
```

## 최소 마크업

```html
<main fs>
  <section id="intro" fs-horizon fs-anchor="intro">
    <article>가로 1</article>
    <article>가로 2</article>
    <article>가로 3</article>
  </section>

  <section fs-anchor="about">세로 화면</section>

  <section fs-anchor="story">
    <div fs-scroll>이 영역의 글을 먼저 읽습니다.</div>
  </section>
</main>
```

```js
new FullScroll('[fs]', {
  Swiper,        // 모듈 환경에서 전달
  dots: true,
  breakpoint: 720
});
```

전환 효과는 루트에 하나를 고정하지 않고 슬라이드마다 지정합니다. 전환은 들어가는 슬라이드의 `fs-effect`를 따릅니다.

```html
<section fs-anchor="lead" fs-effect="fade">…</section>
```

```js
fullscroll.setEffect('lead', 'zoom'); // 다음 전환부터 적용, null이면 지움
```

루트 바로 아래 `section`은 세로 화면 한 장입니다. `[fs-horizon]`의 직계 요소 자식은 가로 카드가 됩니다. `[fs-overlay]`를 붙인 직계 자식은 카드로 세지 않고 그룹 위에 남습니다.

## 자주 쓰는 선언

| 선언 | 역할 |
| --- | --- |
| `[fs]` | 루트. 페이지당 하나만 지원합니다. |
| `[fs-horizon]` | 가로 카드 묶음. 직계 자식이 슬라이드가 됩니다. |
| `[fs-overlay]` | 가로 그룹의 공용 제목·버튼. 경로와 점 개수에서 제외됩니다. |
| `[fs-flow]` | 내용 높이만큼만 차지하는 세로 화면, 또는 자연 너비 가로 카드. |
| `[fs-scroll]` | 안쪽 글을 먼저 스크롤하고, 끝에서만 다음 화면으로 이동합니다. |
| `[fs-ignore]` | 지도, 폼, 캔버스처럼 입력을 넘기지 않을 영역. |

자연 높이 footer, 가로 재진입 규칙, 단계, 테마, 영상, 전환 효과까지 전체 목록은 [FEATURES.md](FEATURES.md)에 있습니다.

## 컨트롤

기존 버튼과 숫자에 속성만 붙입니다. 가로와 세로를 합친 전체 경로를 기준으로 움직입니다.

```html
<button type="button" fs-prev>이전</button>
<output fs-current>1</output> / <output fs-total>8</output>
<progress fs-progress></progress>
<button type="button" fs-next>다음</button>
<a href="#intro/2" fs-move>인트로 두 번째 카드</a>
```

처음과 끝, 반응형 문서 모드, `disable()` 상태에서 버튼 상태는 자동으로 바뀝니다. `[fs-current]`와 `[fs-total]`은 1부터, `moveTo()`의 페이지·슬라이드 인덱스는 0부터 시작합니다.

## 동작 감각

- 휠은 누적값이 임계값을 넘을 때 한 칸만 이동하고, 제스처가 끝날 때까지 잠깁니다.
- 키보드는 위·아래·좌·우, PageUp·PageDown, Space, Home·End를 처리합니다.
- 터치와 펜은 더 큰 이동축을 기준으로 한 칸 이동합니다.
- 폼 요소, `[fs-ignore]`, 스크롤 가능한 영역 안에서는 입력을 가로채지 않습니다.
- `breakpoint` 이하에서는 Swiper를 걷어내고 일반 세로 문서로 표시합니다.
- `[fs-effect]`는 루트나 가로 그룹뿐 아니라 개별 세로 페이지와 가로 카드에도 붙일 수 있습니다. 전환은 목적지 슬라이드의 효과를 따르고, 지정하지 않은 슬라이드는 그룹 효과, 그룹 효과도 없으면 축의 기본값을 씁니다.
- `[fs-flow]`가 있는 축은 전환 효과가 `slide`로 고정됩니다(footer 제외).
- `prefers-reduced-motion`에서는 전환 시간이 0이 됩니다.
- JavaScript가 실행되지 않아도 모든 콘텐츠는 세로로 읽힙니다.

## 문서 지도

| 문서 | 읽는 사람 | 내용 |
| --- | --- | --- |
| **README** | 처음 설치하는 퍼블리셔 | 설치, 최소 마크업, 컨트롤, 데모 입구 |
| [FEATURES.md](FEATURES.md) | 기능을 끝까지 써야 하는 퍼블리셔 | 전체 선언, 옵션, API, 이벤트, 검증된 동작 |
| [AI_GUIDE.md](AI_GUIDE.md) | 사이트에 적용하거나 코어를 고치는 AI 작업자 | 최소 완성본, 프레임워크 연동, 함정, 충돌 점검, 검증 시나리오 |
| [ROADMAP.md](ROADMAP.md) | 다음 범위를 정하는 사람 | 완료 단계, 후보, 보류, 승격 기준 |
| [CHANGELOG.md](CHANGELOG.md) | 버전 차이를 확인하는 사람 | 배포별 변경 기록 |

## 데모

데모는 기능 하나씩 대응합니다. [전체 목록](https://m0n9x3.github.io/fullscroll/examples/)에서 바로 열 수 있습니다.

| # | 데모 | 확인할 것 |
| ---: | --- | --- |
| 01 | [기본 구조](examples/basic-demo/index.html) | 세로 화면과 가로 카드의 경계 |
| 02 | [선언형 컨트롤](examples/controls-demo/index.html) | 이전·다음, 번호, 진행률, 앵커 |
| 03 | [전환 효과](examples/effects-demo/index.html) | 열다섯 가지 `fs-effect` |
| 04 | [자연 크기](examples/flow-demo/index.html) | `fs-flow`, 동반 카드, footer |
| 05 | [공용 레이어](examples/overlay-demo/index.html) | 카드만 움직이는 헤더 |
| 06 | [가로 건너뛰기](examples/horizon-only-demo/index.html) | 세로 입력이 카드를 지나감 |
| 07 | [첫 카드 재진입](examples/horizon-first-demo/index.html) | 돌아오면 첫 카드 |
| 08 | [가로 이동 옵션](examples/horizon-options-demo/index.html) | `only`와 `first` 비교 |
| 09 | [내부 스크롤](examples/scroll-demo/index.html) | 읽는 동안 멈추는 화면 |
| 10 | [한 화면의 단계](examples/steps-demo/index.html) | `fs-step` 장면 전환 |
| 11 | [헤더 테마](examples/theme-demo/index.html) | `fs-theme`과 `themeTarget` |
| 12 | [영상 재생](examples/video-demo/index.html) | 활성 화면에서만 재생 |
| 13 | [GSAP 연출](examples/gsap-demo/index.html) | 이동과 콘텐츠 연출의 분리 |
| 14 | [반응형](examples/responsive-demo/index.html) | 720px 이하 일반 문서 |
| 15 | [모바일 단일 파일](examples/mobile/index.html) | Swiper까지 포함한 터치 데모 |
| 16 | [슬라이드별 효과](examples/per-slide-effects-demo/index.html) | 페이지·카드마다 다른 `fs-effect` |
| 17 | [가로·세로 효과](examples/effects-axes-demo/index.html) | 여덟 프리셋을 두 축에서 |

## 개발

```bash
npm install
npm run check          # 소스 검사, 테스트, 빌드, 타입 검사, 배포물 검사
node scripts/test-server.mjs   # 127.0.0.1:4173
npx playwright test
```

`dist/`는 빌드 산출물입니다. 소스를 고친 뒤 `npm run check`로 다시 만듭니다. 소스 모듈 책임과 테스트 구성은 [AI_GUIDE.md](AI_GUIDE.md)에 정리되어 있습니다.

## 요구 환경

- Swiper 14.x
- ES2020 이상을 지원하는 최신 브라우저

Swiper는 MIT 라이선스이며 FullScroll과 별개의 의존성입니다.
