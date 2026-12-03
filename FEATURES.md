# FullScroll 1.4.0 레퍼런스

이 문서는 `npm run check`가 검사하는 소스, 실제 Swiper 14 통합 테스트, 타입 검사, 배포 산출물을 기준으로 합니다. 설치와 최소 마크업만 필요하면 [README](README.md)를 먼저 봅니다.

## 1. 경로 모델

FullScroll은 세로 페이지와 가로 슬라이드를 하나의 평면 경로로 계산합니다. API 인덱스는 0부터, 화면에 표시하는 번호는 1부터입니다.

```text
page 0        page 1                 page 2
section  ─→  horizon [0] [1] [2]  ─→  section
             slide 0  1   2
```

- 루트 직계 `section`은 페이지 한 장입니다. `section`이 아닌 요소는 `[fs-page]`가 있을 때만 페이지가 됩니다.
- `[fs-horizon]`의 직계 요소 자식 중 `[fs-overlay]`가 아닌 것이 가로 슬라이드입니다. 최소 두 개가 필요합니다. 하나뿐이면 경고하고 그 페이지를 일반 세로 페이지로 처리합니다.
- 가로 그룹의 마지막 슬라이드 다음 입력은 다음 세로 페이지로 이어집니다. 역방향도 같습니다.
- `[fs-anchor]`는 해시와 `moveTo()`의 이름입니다. `anchor/2`는 해당 가로 그룹의 두 번째 슬라이드입니다. URL 번호는 1부터, `moveTo()`의 슬라이드 인덱스는 0부터 셉니다.
- 1.4.0은 페이지당 루트 하나, 가로 중첩 한 단계만 지원합니다.

## 2. 화면 선언

| 선언 | 동작 | 주의 |
| --- | --- | --- |
| `[fs]` | FullScroll 루트 | 페이지당 하나. 같은 루트를 다시 초기화하면 기존 인스턴스를 반환합니다. |
| 루트 직계 `section` | 세로 페이지 | 별도 클래스가 필요 없습니다. |
| `[fs-page]` | `section`이 아닌 세로 페이지 | 태그를 바꿀 수 없는 예외에만. |
| `[fs-horizon]` | 가로 카드 묶음 | 직계 요소 자식이 슬라이드. 최소 2개. |
| `[fs-overlay]` | 가로 그룹의 공용 레이어 | `[fs-horizon]`의 직계 자식일 때만 의미가 있습니다. route, `slideIndex`, 히스토리, 가로 점에서 제외됩니다. |
| `[fs-horizon-only]` | 세로 입력이 가로 그룹을 건너뜀 | 좌우 입력으로만 카드를 이동합니다. |
| `[fs-horizon-first]` | 다른 세로 페이지에서 재진입 시 첫 카드 | 마지막으로 보던 카드 위치를 무시합니다. |
| `[fs-flow]` | 자연 높이 또는 자연 너비 | 일반 세로 페이지는 자연 높이, 가로 직계 슬라이드는 자연 너비. |
| `[fs-flow="footer"]` | 마지막 페이지를 전용 footer stage로 | 슬라이드별 또는 그룹 효과가 있는 축에서 일반 페이지의 `[fs-effect]`는 유지되고 footer 진입·이탈만 slide입니다. |
| `[fs-flow="prev,next"]` | 가로 동반 뷰 | 값은 `들어올 때 붙일 이웃, 나갈 때 붙일 이웃`입니다. `prev`는 앞 카드, `next`는 뒤 카드. 값이 없으면 자연 너비만 적용됩니다. |
| `[fs-step="n"]` | 같은 영역에서 n단계 진행 | n은 2 이상의 정수. 단계는 URL과 히스토리에 남지 않습니다. |
| `[fs-step-reentry]` | 단계 재진입 상태 | `preserve`(기본), `first`, `last`. |
| `[fs-effect]` | 전환 효과 | 루트, `[fs-horizon]`, 개별 세로 페이지, 개별 가로 슬라이드에 지정. `slide`, `fade`, `blur`, `zoom`, `creative`, `depth`, `layers`, `cover`, `flip`, `page`, `carousel`, `dolly`, `cartwheel`, `pop`, `cube`. 전환은 목적지 슬라이드의 효과를 따르고, 지정하지 않은 슬라이드는 그룹 효과, 그룹 효과도 없으면 축의 기본값을 씁니다. 그 축에 `[fs-flow]`가 하나라도 있으면 `slide`로 고정됩니다(footer 제외). |
| `[fs-theme]` | 현재 화면의 테마 이름 | 루트와 `themeTarget` 요소에 같은 속성으로 반영됩니다. 테마가 없으면 대상의 초기 값으로 돌아갑니다. |
| `[fs-video]` | 활성 경로에서만 미디어 재생 | 페이지·슬라이드 요소에 직접 붙입니다. HTML `video`, Vimeo, YouTube iframe. 이탈 시 일시정지. |
| `[fs-scroll]` | 내부 스크롤 영역 | 스크롤이 끝난 뒤 새 입력에서 페이지가 이동합니다. |
| `[fs-scroll-reset]` | 영역을 떠날 때 스크롤 위치 초기화 | 한 번 읽고 지나가는 글에 사용합니다. |
| `[fs-ignore]` | 입력 예외 영역 | 휠·터치·키보드 이동을 가로채지 않습니다. |
| `[fs-anchor="name"]` | 해시와 API 이름 | 세로 페이지에만 붙입니다. 가로 슬라이드는 `name/2`처럼 페이지 앵커와 번호로 가리킵니다. |

`[fs-horizon]` 안에 다시 `[fs-horizon]`을 넣는 중첩은 지원하지 않습니다.

## 3. 가로 공용 레이어

카드마다 반복하지 않을 제목, 링크, 화살표는 `[fs-horizon]`의 직계 자식에 `[fs-overlay]`로 한 번만 작성합니다.

```html
<section fs-horizon fs-horizon-only fs-anchor="premium">
  <header fs-overlay class="premium-ui">
    <h2>공용 헤더</h2>
    <button type="button" data-premium-prev>이전</button>
    <button type="button" data-premium-next>다음</button>
  </header>

  <article>카드 1</article>
  <article>카드 2</article>
  <article>카드 3</article>
</section>
```

- overlay는 가로 wrapper 밖에서 현재 세로 페이지에 유지됩니다. 여러 개를 둘 수 있습니다.
- `refresh()`와 `destroy()` 뒤에도 overlay와 슬라이드의 원래 작성 순서가 복원됩니다.
- overlay에는 `[fs-ignore]`가 자동으로 붙지 않습니다. 링크와 버튼은 그대로 동작하고, 입력을 넘기지 않을 영역에만 `[fs-ignore]`를 명시합니다.
- 기본 CSS는 활성 런타임에서만 `position: absolute`와 `z-index: 10`을 제공합니다. 위치와 크기는 작성자 CSS로 정합니다. 생성되는 `.fs-nav-horizon`은 `z-index: 20`입니다.
- 사이트별 화살표는 새 속성 없이 `moveTo(anchor, slideIndex)`로 연결합니다.
- overlay는 독립 route나 GSAP scene이 아닙니다. GSAP은 각 실제 슬라이드 내부만 처리합니다.

## 4. 이동 규칙

### 입력

- 휠·트랙패드: 누적값이 `wheelThreshold`를 넘으면 한 칸만 이동하고, `wheelIdle` 동안 제스처를 잠급니다.
- 키보드: `ArrowDown`, `PageDown`, `Space`는 다음, `ArrowUp`, `PageUp`, `Shift+Space`는 이전입니다. `Home`과 `End`는 처음과 끝으로 이동합니다.
- 가로 방향키: 현재 가로 그룹 안에서만 `ArrowLeft`, `ArrowRight`가 동작합니다.
- 터치·펜: 더 큰 이동축과 `touchThreshold`로 한 칸을 판정합니다. iOS 탄성 스크롤 값은 실제 범위로 보정합니다.
- 폼 요소와 `[fs-ignore]` 안에서는 키보드·포인터 이동을 가로채지 않습니다.
- 스크롤 가능한 `textarea`와 `overflow-y: auto|scroll` 영역은 내부 스크롤을 우선합니다.
- 터치·펜은 손을 뗄 때 한 칸을 판정합니다. 끄는 동안 축을 무리하게 따라 움직이지 않고(`allowTouchMove: false`), 한 제스처는 한 번만 이동합니다.
- 연속 `popstate`·`hashchange`는 마지막 위치를 적용하고, bfcache `pageshow`, 화면 회전, 동적 뷰포트 변경에서 다시 동기화합니다.

### 가로 예외

- `[fs-horizon-only]`에서 위·아래 입력, 세로 터치, `next()`·`prev()`는 가로 슬라이드를 건너뛰고 앞뒤 세로 페이지로 이동합니다. 좌우 입력만 그룹 안을 움직입니다.
- `[fs-horizon-first]`는 다른 세로 페이지에서 그룹으로 들어올 때 항상 첫 슬라이드를 표시합니다.
- 두 선언은 함께 쓸 수 있습니다.

### 자연 크기

- `[fs-flow]`가 없는 페이지와 슬라이드는 화면 크기를 유지합니다.
- 루트 직계 `[fs-flow]` 페이지는 내용 높이를 사용합니다. 인접 콘텐츠가 같은 화면에 보일 수 있습니다.
- `[fs-horizon]`의 직계 `[fs-flow]` 슬라이드만 자연 너비가 됩니다.
- `[fs-flow="prev,next"]`는 경로별 동반 뷰를 만듭니다. 값은 `들어올 때 붙일 이웃, 나갈 때 붙일 이웃` 순서입니다. 2번 슬라이드가 `prev,next`면 1번에서 들어올 때 `1 | 2`, 3번으로 나갈 때 `2 | 3`이 됩니다. 해시, 경로 번호, `fs-active`, 접근성 상태는 원래 슬라이드 단위로 유지됩니다.
- `[fs-flow]`가 있는 축은 슬라이드 크기가 고정되지 않아 전환 효과가 `slide`로 고정됩니다. 세로에 flow 페이지가 있으면 세로 전체, flow 슬라이드가 있으면 그 가로 그룹만 `slide`가 됩니다. `[fs-flow="footer"]`는 전용 stage에서 움직이므로 세로 페이지의 `[fs-effect]`를 유지합니다.
- `prefers-reduced-motion`에서는 전환 시간이 0이 되고 blur 필터도 적용되지 않습니다.
- 효과가 없는 그룹에 카드 효과나 `horizontalSwiper.effect`만 있으면 그룹으로 들어오는 세로 전환은 축 기본값을 쓰고, 둘 다 쓰이지 않습니다. 그래서 마운트 때 한 번 경고합니다.
- 슬라이드별 `[fs-effect]`는 목적지가 정합니다. 세로 전환은 들어가는 페이지의 값을, 가로 그룹으로 들어올 때는 그룹의 값을, 가로 전환은 들어가는 카드의 값을 씁니다. 가로 전환의 우선순위는 슬라이드·페이지 `[fs-effect]` > 그룹 `[fs-effect]` > 루트·`effect` 옵션이고, 그룹으로 들어올 때는 그룹 `[fs-effect]` > 루트·`effect` 옵션입니다(카드 효과는 무시합니다). 슬라이드별 효과가 하나라도 있는 축은 Swiper creative 엔진으로 마운트되고, 전환 직전에 목적지 파라미터로 교체됩니다. 효과를 지정하지 않은 슬라이드는 그룹 효과를, 그룹 효과도 없으면 축의 기본값을 그대로 씁니다. 그룹 효과가 없는 그룹으로 들어올 때는 들어오는 카드의 효과와 가로 기본값(`horizontalSwiper.effect`)을 쓰지 않습니다. 초기 로드는 축 기본값으로 마운트되고, 첫 전환 직전부터 슬라이드별 효과가 적용됩니다. 슬라이드별 또는 그룹 효과가 있는 축에서 footer 진입·이탈은 slide를 유지합니다.

| 전환 | 이기는 값 |
| --- | --- |
| 세로 페이지 이동 | 들어가는 페이지 `[fs-effect]` › 루트 `[fs-effect]` › `effect` › `verticalSwiper.effect` › `slide` |
| 그룹으로 세로 진입 | 그룹 `[fs-effect]` › 루트 `[fs-effect]` › `effect` › `verticalSwiper.effect` › `slide` (flow 그룹은 `slide`) |
| 그룹 안 가로 이동 | 들어가는 카드 `[fs-effect]` › 그룹 `[fs-effect]` › 루트 `[fs-effect]` › `effect` › `horizontalSwiper.effect` |
| footer 진입·이탈 | `slide` 고정 |
| `[fs-flow]`가 있는 축 | `slide` 고정(footer 제외) |

| 효과 | creative 파라미터 |
| --- | --- |
| `slide` | 이전 `-100%`, 다음 `100%` 위치 이동 |
| `fade` | 이전·다음 opacity 0 (슬라이드별 효과가 없는 축에서는 Fade transport) |
| `blur` | fade에 `blur(24px)` CSS 층 |
| `zoom` | scale 0.65/1.25, translateZ -500, opacity 0 |
| `depth` | prev scale 0.88·translateZ -520, next `94%`·-80 |
| `layers` | ±`110%`·-260, rotate ±12° |
| `creative` | prev `-20%`·-240·scale 0.9, next `100%` |
| `cover` | 다음 `100%`·-60, prev scale 0.94·opacity 0.55·-80 |
| `flip` | 양쪽 translateZ -260, X축 ±110° |
| `page` | 다음 scale 0.97, prev `origin` 모서리 축 80°·-120 |
| `carousel` | ±`45%`·-600, ±150°, scale 0.55, opacity 0 |
| `dolly` | prev scale 1.45·-120, next scale 0.55·-600 |
| `cartwheel` | ±`55%`/`100%`·-300/-200, Z축 ±140° |
| `pop` | prev scale 1.3, next scale 0.7, opacity 0 |
| `cube` | `origin` 힌지 ±70°·-140 (이웃 두 면 근사) |

`origin`이 없는 효과는 `transform-origin`을 `center center`로 돌려, `page`·`cube`를 지나온 슬라이드에 이전 회전축이 남지 않습니다.

`effects` 옵션은 슬라이드별 효과가 있는 축(creative로 마운트되는 축)에서만 이 표의 값을 덮습니다. 그런 축이 아닌 `fade`·`blur`·`slide` 전환은 Fade transport나 위치 이동을 그대로 씁니다.
- `observeFlow`가 `ResizeObserver`로 자연 크기 변화를 감지하고 100ms 스로틀로 그리드를 갱신합니다. 이때 `fullscroll:layout` 이벤트가 발생합니다. 자동 갱신을 끄려면 `observeFlow: false`를 넘기고 직접 `refresh()`를 호출합니다.
- `[fs-flow="footer"]`는 `[fs]`의 마지막 세로 페이지에서만 유효합니다.

### 내부 스크롤

- 입력 위치에서 가장 가까운 `[fs-scroll]` 또는 CSS 스크롤 영역을 찾습니다.
- 그 영역이 움직일 공간을 가진 동안에는 페이지를 넘기지 않습니다.
- 경계에 닿은 뒤 새 제스처에서만 다음 또는 이전 화면으로 이동합니다. 휠은 스크롤이 끝난 뒤 `wheelIdle`이 지나야 페이지 이동으로 넘어갑니다.
- 스크롤 위치는 기본적으로 유지됩니다. `[fs-scroll-reset]`을 붙인 영역은 떠날 때 처음으로 돌아갑니다.
- 네이티브 모바일 관성 스크롤과 스크롤바 드래그는 FullScroll 제스처에서 제외됩니다.

iframe은 부모 문서와 입력을 공유하지 않습니다. iframe 위에서 시작한 휠·터치 이벤트와 iframe 안에 포커스가 있을 때의 키 입력은 내장 문서가 먼저 소비하고 `[fs]`에는 전달되지 않으므로, 그 위에서는 FullScroll이 페이지를 넘길 수 없습니다. 지도·영상·외부 위젯을 iframe으로 넣었다면 `[fs-ignore]`와 같은 입력 차단 영역으로 보고, 그 화면에서 페이지 이동이 필요하면 iframe 바깥에 이동 가능한 여백이나 컨트롤을 둡니다.

### 단계

- `[fs-step="3"]`은 같은 화면에서 1 → 2 → 3단계를 먼저 진행합니다. 마지막 단계 뒤 다음 입력에서 다음 경로로 이동합니다.
- 현재 단계는 대상 요소의 `fs-step-current="1"`처럼 반영됩니다.
- 기본 재진입 정책은 `stepReentry: 'preserve'`입니다. 섹션별로는 `fs-step-reentry="preserve|first|last"`로 덮어씁니다.
- 단계 변경은 `fullscroll:beforestepchange`와 `fullscroll:stepchange`로 관찰할 수 있습니다. `beforestepchange`는 취소할 수 있습니다.

### 반응형

- `breakpoint` 이하에서 Swiper를 제거하고 원본 콘텐츠를 세로 문서로 표시합니다.
- 현재 위치에 가까운 콘텐츠를 유지하고, 다시 넓어지면 FullScroll을 재구성합니다.
- 반응형 문서 모드에서 `[fs-move]` 링크는 가로채지 않습니다. JavaScript 실패 시에도 이동하려면 대상 `id`를 `fs-anchor`와 같은 값으로 둡니다.
- `prefers-reduced-motion: reduce`에서는 전환 시간이 0이 됩니다.

## 5. 선언형 컨트롤

| 선언 | 동작 |
| --- | --- |
| `[fs-prev]` | 이전 경로. 첫 화면, 반응형 모드, `disable()` 상태에서 비활성. |
| `[fs-next]` | 다음 경로. 마지막 화면, 반응형 모드, `disable()` 상태에서 비활성. |
| `[fs-move]` | 같은 요소의 `href` 또는 속성값 `anchor/slide`로 이동. |
| `[fs-current]` | 현재 평면 경로 번호를 1부터 표시. |
| `[fs-total]` | 전체 경로 수. |
| `[fs-progress]` | `--fs-progress`와 `aria-valuemin`·`aria-valuemax`·`aria-valuenow`·`aria-valuetext`를 갱신. `<progress>`면 `value`·`max`도, `role`이 없는 다른 요소면 `role="progressbar"`도 설정. |

- 컨트롤은 `[fs]` 안팎 어디에 있어도 됩니다.
- 현재 화면에 해당하는 `[fs-move]`에는 `aria-current="page"`가 붙습니다.
- `refresh()`는 새 컨트롤을 다시 찾습니다.
- `destroy()`는 FullScroll이 쓴 속성과 자식 노드를 되돌립니다. 런타임 중 작성자가 바꾼 `role`, `aria-*`, `max`, `value`, `disabled`는 유지합니다.

## 6. 옵션

```js
new FullScroll('[fs]', {
  speed: 1200,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  breakpoint: 720,
  wheelThreshold: 40,
  wheelIdle: 160,
  touchThreshold: 44,
  dots: false,
  history: true,
  effect: 'slide',
  effects: { zoom: { next: { scale: 1.4 } } },
  labels: { page: 'Page {index} of {total}' },
  Swiper,
  verticalSwiper: {},
  horizontalSwiper: {}
});
```

| 옵션 | 기본값 | 설명 |
| --- | ---: | --- |
| `speed` | `1200` | Swiper 전환 시간(ms). |
| `easing` | `cubic-bezier(0.22, 1, 0.36, 1)` | 전체 슬라이드 전환 타이밍 함수. |
| `breakpoint` | `0` | 이 너비 이하에서 일반 세로 문서로. `0`은 사용 안 함. |
| `wheelThreshold` | `40` | 한 번의 이동으로 인정할 휠 누적값. |
| `wheelIdle` | `160` | 휠 제스처 종료 판정 대기(ms). |
| `touchThreshold` | `44` | 터치 이동 최소 거리(px). |
| `dots` | `false` | 세로·가로 점 내비게이션 생성. |
| `history` | `true` | `fs-anchor`가 있을 때 URL 해시 기록. |
| `observeFlow` | `true` | 자연 크기 변화 감지와 자동 갱신(100ms 스로틀). |
| `effect` | `'slide'` | 루트와 별도 지정 없는 가로 그룹의 전환 효과. |
| `effects` | `{}` | 슬라이드별 효과가 있는 축에서 프리셋 값을 덮습니다. `{ zoom: { next: { scale: 1.4 } } }`처럼 쓰고, 모르는 효과·키는 던집니다. |
| `stepReentry` | `'preserve'` | 단계 재진입 정책. `preserve`, `first`, `last`. |
| `themeTarget` | `null` | 현재 `[fs-theme]`을 반영할 외부 요소 선택자. |
| `labels` | 영어 문구 | `navigation`, `page`, `horizonNavigation`, `horizonPage` 네 `aria-label` 템플릿. `{index}`, `{total}`. |
| `Swiper` | 전역 `Swiper` | 모듈 환경에서 넘기는 Swiper 생성자. |
| `verticalSwiper` | `{}` | 세로 Swiper에 추가할 옵션. |
| `horizontalSwiper` | `{}` | 모든 가로 Swiper에 추가할 옵션. |

이동 정책을 깨지 않도록 `direction`, `initialSlide`, `speed`, `slidesPerView`, `allowTouchMove`, `simulateTouch`, `mousewheel`, `keyboard`, `observer`, `observeParents`, 효과 관련 옵션은 FullScroll 값이 최종 적용됩니다. `[fs-flow]` 축에는 `slidesPerGroup: 1`이, 가로 그룹 Swiper에는 `nested: true`가 함께 적용됩니다.

## 7. API

```js
await fullscroll.next();
await fullscroll.prev();
await fullscroll.moveTo('intro', 2); // intro의 세 번째 가로 슬라이드
await fullscroll.moveTo(1);          // 두 번째 세로 페이지
fullscroll.setEffect('intro', 'zoom'); // 다음 전환부터
fullscroll.setEffect('intro', null);   // 효과 없음

fullscroll.disable();
fullscroll.enable();
fullscroll.refresh();
fullscroll.destroy();

console.log(fullscroll.state);
console.log(FullScroll.get('[fs]'));
console.log(FullScroll.version);
```

| API | 설명 |
| --- | --- |
| `next()` · `prev()` | 다음 또는 이전 경로로 이동하고 완료를 기다립니다. |
| `moveTo(anchor, slide)` | 앵커 문자열 또는 페이지 인덱스로 이동합니다. 두 번째 값으로 가로 슬라이드를 지정합니다. |
| `setEffect(anchor, effect)` | 페이지 효과를 나중에 바꿉니다. 첫 값은 앵커 또는 페이지 인덱스이고, 전환 중에는 거부합니다. 축 설정이 달라지면 현재 위치를 유지한 채 런타임을 다시 만들고, `null`이면 효과를 지웁니다. |
| `enable()` · `disable()` | `disable()`은 런타임을 해체해 `[fs-disabled]` 일반 문서로 보여 주고, `enable()`은 현재 위치에서 다시 구성합니다. |
| `refresh()` | DOM 변경 뒤 경로와 컨트롤을 다시 탐색합니다. |
| `destroy()` | 래퍼와 이벤트를 정리하고 원래 마크업으로 되돌립니다. |
| `state` | `version`, `active`, `responsive`, `moving`, `currentIndex`, `total`, `currentStep`, `totalSteps`, `current`, `routes`를 담은 읽기 전용 스냅숏. |
| `FullScroll.get(selector)` | 루트에 연결된 인스턴스를 반환합니다. 없으면 `null`. |
| `FullScroll.version` | 버전 문자열. |

`state.routes`는 현재 인식한 전체 세로·가로 공개 route 목록입니다. `refresh()` 뒤에는 추가·제거된 route가 반영된 새 읽기 전용 배열을 반환합니다. `state.current`는 현재 route이며, 최상위 세로 페이지에서는 `slideIndex`가 `null`이고, `effect`는 그 페이지에 지정한 효과입니다.

## 8. 상태와 이벤트

현재 경로에는 `[fs-active]`가 붙습니다. 가로 페이지라면 페이지와 현재 가로 슬라이드에 함께 붙습니다. 루트에는 `[fs-ready]`와 상태에 따라 `[fs-view="intro/2"]`, `[fs-moving]`, `[fs-direction="next"]`, `[fs-responsive]`, `[fs-disabled]`, `[fs-effect-active="fade"]`, `[fs-theme="dark"]`가 반영됩니다. 자연 크기 경로 요소에는 `[fs-flow-active]`가 붙습니다.

```css
[fs] section > * {
  opacity: 0;
  transform: translateY(24px);
  transition: 500ms ease;
}

[fs] section[fs-active] > * {
  opacity: 1;
  transform: none;
}
```

이벤트는 `[fs]` 루트에서 버블링합니다.

```js
root.addEventListener('fullscroll:beforechange', (event) => {
  // 폼 검증 등으로 이동을 막으려면 취소합니다.
  // event.preventDefault();
});

root.addEventListener('fullscroll:change', (event) => {
  console.log(event.detail.origin, event.detail.destination);
});
```

지원 이벤트: `fullscroll:ready`, `fullscroll:beforechange`, `fullscroll:transitionstart`, `fullscroll:transitioncancel`, `fullscroll:change`, `fullscroll:beforestepchange`, `fullscroll:stepchange`, `fullscroll:effectchange`, `fullscroll:responsive`, `fullscroll:resize`, `fullscroll:layout`, `fullscroll:refresh`, `fullscroll:destroy`.

`beforechange`, `transitionstart`, `change`의 `detail.effect`는 그 전환에 쓴 효과(`slide`, `fade`, `blur`, `zoom`, `creative`, `depth`, `layers`, `cover`, `flip`, `page`, `carousel`, `dolly`, `cartwheel`, `pop`, `cube`)이고, 효과를 쓰지 않는 이동이면 `null`입니다. 축 효과가 바뀌면 `effectchange`가 발생합니다.

`ready`, `layout`, `responsive`, `refresh`의 `detail.current`에는 현재 공개 경로가 포함됩니다.

## 9. 테마, 영상, GSAP

### 테마

`themeTarget`에 헤더나 퀵 메뉴 선택자를 지정하면 현재 섹션의 `[fs-theme]` 값이 대상 요소의 `fs-theme` 속성으로 반영됩니다. 테마가 없는 섹션에서는 대상의 초기 값으로 돌아갑니다.

```js
new FullScroll('[fs]', { themeTarget: '#header, .quick' });
```

```css
#header[fs-theme="dark"] { color: #fff; }
#header[fs-theme="light"] { color: #111; }
```

### 영상

`[fs-video]`는 활성 경로의 HTML `video`와 Vimeo·YouTube iframe에 재생을 요청하고, 경로를 떠나면 일시정지합니다. 브라우저 정책상 `muted`와 `playsinline`을 권장합니다.

YouTube iframe은 `enablejsapi=1`이 없으면 `postMessage` 명령을 무시합니다. FullScroll은 런타임을 만들 때 `[fs-video]` 안의 YouTube iframe `src`에 `enablejsapi=1`과 현재 페이지 `origin`을 채우고, 플레이어 재로드가 끝난 뒤 명령을 보냅니다. `destroy()`, `disable()`, 반응형 전환에서는 원래 `src`로 복원합니다. 재로드를 피하려면 마크업에 직접 파라미터를 적습니다.

### GSAP

이동은 계속 Swiper가 담당하고, GSAP은 route 안쪽 콘텐츠만 연출합니다. GSAP은 본체 번들에 포함되지 않습니다.

```js
import FullScroll from '@fullscroll/core';
import { createGsapScenes } from '@fullscroll/core/gsap';
import { gsap } from 'gsap';

const fullscroll = new FullScroll('[fs]', { Swiper });
const scenes = createGsapScenes(fullscroll, {
  gsap,
  animations: [{
    selector: '[data-gsap]',
    prepare: 'gsap',
    from: { autoAlpha: 0, y: 28 },
    to: { autoAlpha: 1, y: 0, duration: 0.6 },
    at: { initial: 'manual', enter: 'change', leave: 'transitionstart' },
    reentry: 'always'
  }]
});

scenes.playCurrent();
```

- 각 애니메이션 그룹은 `prepare`(`gsap`|`css`), `at.initial`(`ready`|`manual`), `at.enter`(`transitionstart`|`change`), `at.leave`(`transitionstart`|`change`|`none`)를 선택합니다.
- `reentry`는 `always`, `once`, `preserve`입니다.
- `respectReducedMotion` 기본값은 `true`입니다. `scenes.refresh()`는 context를 다시 만들고, `scenes.destroy()`는 모든 context를 정리합니다.
- `transitioncancel`에서는 origin과 취소된 destination의 직전 진행 상태를 복구합니다.
- `refresh()`, 반응형 전환, `destroy()`에서 GSAP context를 정리합니다.
- `prefers-reduced-motion`에서는 duration이 보정됩니다.

## 10. 접근성과 복원

- 활성 페이지와 현재 가로 슬라이드를 제외한 경로에 런타임 동안 `inert`가 적용됩니다. `[fs-flow]`로 화면에 걸쳐 보이는 페이지는 제외됩니다.
- 작성자가 원래 지정한 `inert`는 유지되고 `destroy()` 후 원래 상태로 돌아갑니다.
- 동반 뷰로 함께 보이는 슬라이드는 `inert`에서 제외됩니다.
- 점 내비게이션은 보이는 크기(`--fs-dot-size`)와 별도로 `--fs-dot-target`(기본 24px)만큼 클릭·터치 영역을 확보합니다.
- 점의 화면 낭독기 문구는 `labels`로 사이트 언어에 맞춥니다.
- 한 손가락 이동은 FullScroll이 처리하고, 두 손가락 확대는 브라우저에 맡깁니다(`touch-action: pinch-zoom`). 핀치 중에는 페이지가 이동하지 않습니다.
- `destroy()`는 생성한 래퍼, 클래스, 내비게이션, 상태 속성을 제거하고 원본 DOM 순서를 복원합니다.
- 고정 헤더와 하단 바는 `--fs-viewport-offset-top`, `--fs-viewport-offset-bottom`으로 보정합니다.

## 11. 검증된 동작

`npm run check`와 실제 Swiper 통합 테스트가 확인하는 범위입니다.

### 경로와 마크업

- 같은 루트의 중복 초기화 방지, 루트 직계 `section`과 `[fs-page]` 예외 인식.
- `[fs-horizon]` 직계 슬라이드 자동 인식, 직계 `[fs-overlay]` 제외, 복수 overlay와 원래 순서 복원.
- 세로 → 가로 → 세로를 하나의 평면 경로로 계산, 2단계 이상 가로 중첩 거부.
- 중복 `[fs-anchor]` 경고와 잘못된 히스토리 기록 방지, 인코딩된 `/` 앵커 왕복.
- `[fs-flow]` 자연 높이·자연 너비, `fs-flow="footer"` 전용 stage, `fs-flow="prev,next"` 경로별 동반 뷰.
- `[fs-horizon-only]`의 세로 통과와 `[fs-horizon-first]`의 첫 슬라이드 재진입.
- `observeFlow`의 ResizeObserver 갱신과 `fullscroll:layout` 이벤트.

### 입력과 안정화

- 휠 누적 임계값과 한 제스처당 한 경로 이동, 키보드 전체 키, 폼·`[fs-ignore]` 제외.
- 터치·펜 주 이동축 판정, iOS 탄성 스크롤 보정, 연속 위치 이벤트의 마지막 값 적용.
- bfcache `pageshow`, 화면 회전, 동적 뷰포트 재동기화.
- 비활성 페이지와 가로 슬라이드의 `inert` 포커스 차단.
- 중첩 스크롤과 페이지 스크롤의 경계 판정, 스크롤 위치 유지와 reset, 뷰포트 오프셋.

### 컨트롤과 상태

- `[fs-prev]`, `[fs-next]`, `[fs-move]`, `[fs-current]`, `[fs-total]`, `[fs-progress]` 동기화.
- 처음·끝·반응형 상태의 자동 비활성화, 현재 `[fs-move]`의 `aria-current="page"`.
- `refresh()` 컨트롤 재탐색, `destroy()` 원상복구와 작성자 런타임 변경 유지.
- `[fs-active]`, `[fs-view]`, `[fs-moving]`, `[fs-direction]`, 선택형 점 내비게이션.
- `state`, `state.routes`, `FullScroll.get()`, `FullScroll.version`.

### 연출과 배포

- `slide`, `fade`, `blur`, `zoom`, `creative`, `depth`, `layers`, `cover`, `flip`, `page`, `carousel`, `dolly`, `cartwheel`, `pop`, `cube` 전환. 세로에서도 축에 맞는 구성이 됩니다.
- `[fs-step]` 단계와 `fs-step-current`, `[fs-theme]`·`themeTarget`, `[fs-video]` 재생·정지와 YouTube `src` 복원.
- GSAP 어댑터의 초기화 방식, 시작 시점, 세 재진입 정책, context 정리, reduced-motion 보정.
- ESM, IIFE, minified JavaScript·CSS, TypeScript 선언, Swiper를 포함하지 않는 배포물.
- 실제 Swiper 패키지 통합 테스트, TypeScript 소비 코드 컴파일, 배포 파일 존재·버전·크기 검사.

## 12. 1.4.0 범위 밖

- 여러 FullScroll 루트
- 2단계 이상 가로 중첩
- 외부에서 생성한 Swiper 인스턴스 연결
- 페이지 이동 잠금 API
- 무한 루프와 자동재생
- MutationObserver 자동 갱신
- fullPage.js API 호환 계층

## 13. 데모

선언별 실제 마크업은 [데모 러닝 오더](https://m0n9x3.github.io/fullscroll/examples/)와 [README의 데모 표](README.md#데모)에 기능 단위로 대응합니다. 이 문서는 동작 계약을, 데모는 한 기능씩의 실행 예를 맡습니다.

이후 범위는 [ROADMAP.md](ROADMAP.md)의 승격 기준을 만족할 때만 확장합니다.
