# FullScroll AI 작업자 가이드

FullScroll을 다른 사이트에 적용하거나 코어를 수정하는 AI 작업자의 계약입니다. 먼저 대상 사이트의 HTML, CSS, JavaScript와 Swiper 버전을 실제 파일에서 확인합니다. 기억이나 이 문서만으로 마크업을 추정하지 않습니다.

## 1. 변하지 않는 계약

- Swiper 14.x는 외부 필수 의존성입니다. FullScroll 번들에 넣지 않습니다.
- GSAP은 선택 의존성입니다. `@fullscroll/core/gsap`에도 GSAP을 번들에 넣지 않습니다.
- FullScroll이 세로와 가로 Swiper 인스턴스를 생성·소유·제거합니다.
- Swiper의 `mousewheel`, `keyboard`, `allowTouchMove`를 직접 켜지 않습니다.
- `[fs-horizon]`만 가로 그룹 선언입니다. `fs-horizontal` 같은 별칭을 만들지 않습니다.
- 일반 세로 페이지는 루트 직계 `section`입니다. 다른 태그일 때만 `[fs-page]`를 씁니다.
- 가로 슬라이드는 `[fs-horizon]`의 직계 요소 자식 중 `[fs-overlay]`가 아닌 요소입니다. 슬라이드마다 클래스나 속성을 추가하지 않습니다. 전환만 다르게 할 때의 `[fs-effect]`는 예외입니다.
- 반복하지 않을 가로 공용 UI에만 직계 `[fs-overlay]`를 씁니다. 별칭이나 중첩 horizon 대체 규칙을 만들지 않습니다.
- `[fs-anchor]`는 세로 페이지에만 붙입니다. 가로 슬라이드는 `anchor/2`처럼 페이지 앵커와 번호로 가리킵니다.
- 예외가 필요한 곳에만 `[fs-scroll]`, `[fs-scroll-reset]`, `[fs-ignore]`, `[fs-anchor]`를 붙입니다. 마지막 자연 높이 footer에는 `[fs-flow="footer"]`를 씁니다.
- `[fs-flow="footer"]`는 전용 flow stage에서 움직이므로 일반 세로 페이지의 `[fs-effect]`를 유지합니다. 슬라이드별·그룹 효과가 있는 축에서 footer와 맞닿는 이동만 slide입니다.
- 그 밖의 `[fs-flow]`가 있는 축은 크기 계산이 달라져 `[fs-effect]`가 `slide`로 고정됩니다. 세로에 flow 페이지가 있으면 세로 전체, flow 슬라이드가 있으면 그 가로 그룹만 해당합니다.
- `[fs-effect]`는 루트·`[fs-horizon]`·개별 페이지·개별 카드에 붙일 수 있습니다. 전환은 목적지 슬라이드의 값(없으면 그룹 값, 그룹 값도 없으면 축 기본값)을 따르고, 그룹으로 들어올 때는 그룹의 값(없으면 축 기본값)을 씁니다. 그룹 효과가 없으면 들어오는 카드의 효과와 가로 기본값(`horizontalSwiper.effect`)은 쓰지 않습니다. 초기 로드는 축 기본값으로 마운트되고 첫 전환 직전부터 슬라이드별 효과가 적용됩니다. 슬라이드별 효과가 있는 축은 Swiper creative 엔진으로 마운트하고 이동 직전에 목적지 파라미터로 교체합니다. 슬라이드별 효과를 위해 축을 다시 만들지 않습니다.
- 페이지 효과는 나중에 `setEffect(anchor 또는 페이지 인덱스, effect)`로 바꿀 수 있습니다. 전환 중에는 거부하고, 축 설정이 달라지면 현재 위치를 유지한 채 런타임을 다시 만듭니다.
- `effects` 옵션은 슬라이드별 효과가 있는 축에서 프리셋 값을 덮습니다. 그런 축이 아닌 `fade`·`blur`·`slide` 전환에는 적용되지 않습니다.
- `cover`·`flip`·`page`·`carousel`·`dolly`·`cartwheel`·`pop`·`cube` 프리셋도 creative 파라미터만 씁니다. `page`·`cube`는 `origin`을 프리셋에 고정하므로 `effects` 옵션으로는 못 덮습니다. `cube`는 이웃 두 면만 흉내 낸 근사입니다.
- `origin`이 없는 효과는 `center center`로 돌려서, `page`·`cube`를 지나온 슬라이드의 회전축이 다음 전환에 남지 않습니다.
- 효과가 없는 그룹에 카드 효과나 `horizontalSwiper.effect`만 있으면 그룹으로 들어오는 세로 전환은 축 기본값을 쓰고 둘 다 쓰이지 않습니다. FullScroll은 마운트 때 한 번 경고합니다.
- `prefers-reduced-motion`에서는 전환 시간이 0이 되고 blur 필터도 적용되지 않습니다.
- `beforechange`·`transitionstart`·`change`의 `detail.effect`는 그 전환에 쓴 효과이고, 축 효과가 바뀌면 `fullscroll:effectchange`가 발생합니다.
- 프리셋 프레임 스냅샷(`effects-visual.spec.js`)은 `FS_VISUAL=1`일 때만 로컬 기준 이미지로 비교합니다. CI에서는 건너뜁니다.
- `[fs-flow]`의 자연 크기 변화는 `observeFlow`가 자동으로 갱신합니다. 기본값이므로 직접 `refresh()`를 호출하지 않습니다. 갱신 시 `fullscroll:layout`이 발생합니다.
- 컨트롤은 `[fs-prev]`, `[fs-next]`, `[fs-move]`, `[fs-current]`, `[fs-total]`, `[fs-progress]`를 사용하고 별도 JavaScript 연결을 만들지 않습니다.
- 1.4.0은 페이지당 루트 하나, 가로 중첩 한 단계만 지원합니다.
- 이전 라이브러리나 구버전 API를 위한 호환 계층을 추가하지 않습니다.

## 2. 적용 순서

1. 기존 Swiper 로딩 여부와 정확한 버전을 확인합니다.
2. Swiper CSS, FullScroll CSS, Swiper JS, FullScroll JS 순서로 연결합니다.
3. 전체 페이지 묶음 한 곳에 `[fs]`를 붙입니다.
4. 루트 바로 아래 페이지를 `section`으로 정리합니다. 태그를 바꿀 수 없는 예외에만 `[fs-page]`를 붙입니다.
5. 가로가 필요한 `section`에 `[fs-horizon]`을 붙이고, 직계 요소 자식만 슬라이드가 되도록 구조를 정리합니다.
6. 긴 콘텐츠는 실제 스크롤 컨테이너나 `section` 자체에 `[fs-scroll]`을 붙이고 높이가 계산되는지 확인합니다. 떠날 때 초기화할 예외에만 `[fs-scroll-reset]`을 추가합니다.
7. 지도, 캔버스, 별도 캐러셀처럼 입력권을 가져야 하는 영역에만 `[fs-ignore]`를 붙입니다.
8. 기존 이전·다음·메뉴·진행률 DOM이 있으면 대응하는 선언형 컨트롤 속성을 붙입니다.
9. `new FullScroll('[fs]', options)`는 DOM과 Swiper가 준비된 뒤 한 번만 실행합니다.
10. 콘텐츠나 컨트롤을 동적으로 바꾼 뒤 `refresh()`를 한 번 호출합니다.
11. 데스크톱 휠, 트랙패드, 키보드, 모바일 터치, 내부 스크롤, 반응형 전환을 실제 브라우저에서 확인합니다.

## 3. 권장 마크업

```html
<button fs-prev>이전</button>
<output fs-current></output> / <output fs-total></output>
<button fs-next>다음</button>

<main fs>
  <section id="visual" fs-horizon fs-anchor="visual">
    <aside fs-overlay class="visual-ui">
      <h2>프로젝트</h2>
      <button type="button" data-visual-prev>이전</button>
      <button type="button" data-visual-next>다음</button>
    </aside>
    <article>첫 장</article>
    <article>둘째 장</article>
  </section>

  <section fs-anchor="information" fs-scroll>긴 내용</section>
  <footer fs-page fs-flow="footer" fs-anchor="footer">Footer</footer>
</main>
```

```js
const pageFlow = new FullScroll('[fs]', {
  breakpoint: 720,
  dots: true
});
```

슬라이드마다 같은 고정 제목과 화살표가 반복되면 직계 `[fs-overlay]` 하나로 분리합니다. 사이트별 버튼은 `pageFlow.moveTo('visual', slideIndex)`로 연결하고 새 코어 속성을 만들지 않습니다. overlay는 route, history, 가로 점, GSAP scene에 포함되지 않습니다. overlay 자체 연출은 `fullscroll:change` 같은 공개 이벤트로 작성자가 연결합니다. 슬라이드 내부 장식이나 중첩 가로 그룹을 overlay로 바꾸지 않습니다.

## 4. 충돌 점검

- `html`, `body`, 루트 조상의 `height`, `overflow`, `transform` 규칙
- 기존 wheel·touch·keydown 이벤트의 `preventDefault()`와 전파 차단
- 기존 Swiper가 전역 `Swiper`를 덮어쓰는지, 버전이 14.x인지
- 고정 헤더·팝업·지도·폼·에디터가 `[fs-ignore]`를 필요로 하는지
- `[fs-scroll]` 요소가 실제로 `scrollHeight > clientHeight`가 되는지
- 외부 선언형 컨트롤이 다른 위젯의 같은 속성과 충돌하지 않는지
- 고정 헤더를 제외할 때 뷰포트 오프셋 변수를 중복 적용하지 않았는지
- 루트 직계 자식에 헤더, 스크립트, 페이지가 아닌 요소가 섞여 있는지
- URL 해시를 다른 탭이나 라우터가 이미 사용하는지

충돌이 있으면 사이트 구조나 초기화 옵션을 최소 범위로 수정합니다. 코어에 특정 사이트 이름, 선택자, 예외 동작을 넣지 않습니다.

## 5. 코어 수정 규칙

- 입력 해석, 경로 계산, Swiper 렌더링, 상태 표시의 책임을 섞지 않습니다.
- Swiper가 이미 제공하는 전환 기능을 다시 구현하지 않습니다. 설치된 버전의 문서와 타입을 먼저 확인합니다.
- 새 추상화는 현재 요구를 실제로 단순하게 만들 때만 추가합니다.
- obsolete API는 별칭이나 fallback으로 남기지 않고 주 버전 계약에 따라 제거합니다.
- 런타임 클래스는 Swiper 구동과 내비게이션 UI에만 사용합니다.
- 콘텐츠 상태는 `[fs-active]`처럼 현재 상태에만 표시합니다.
- GSAP은 `.swiper-wrapper`와 `.swiper-slide`가 아니라 슬라이드 내부 콘텐츠에만 적용합니다.
- GSAP scene은 `state.routes`의 정식 route만 사용하고, 각 애니메이션 배열이 `prepare`, `at.initial`, `at.enter`, `at.leave`를 선택합니다.
- 초기 current route는 `ready`에 자동 재생하거나 `manual`로 두고 사이트 준비 시점에 `scenes.playCurrent()`를 호출합니다.
- destination 진입은 그룹 설정에 따라 `transitionstart` 또는 `change`에서 시작하고, `transitioncancel`은 양쪽 상태를 복구합니다.
- GSAP timeline은 `context.revert()`로 `refresh()`, 반응형 전환, `destroy()`에서 정리합니다.
- `destroy()` 후 노드 순서는 초기화 전과 같아야 하고, FullScroll이 쓴 속성만 되돌리며 작성자가 런타임 중 바꾼 값은 유지합니다.
- 소스 수정 후 `npm run check`를 통과시키고 `dist`를 다시 생성합니다.

### 모듈 책임

- `fullscroll.js`: 전체 생명주기와 Swiper 이동 순서 조정
- `runtime.js`: Swiper DOM·인스턴스 생성과 원상복구
- `effects.js`: `[fs-effect]` 이름 검증, 축별 Swiper 효과 옵션, 슬라이드별 creative 파라미터
- `input.js`: 휠·키보드·포인터·터치 입력 상태와 리스너
- `location.js`: 해시 읽기·기록과 브라우저 위치 이벤트 직렬화
- `responsive.js`: breakpoint와 뷰포트 기준 경로 선택
- `transitions.js`: Swiper 전환 완료와 안전 타임아웃
- `flow.js`: 자연 크기 동반 뷰와 Swiper 위치 계산
- `geometry.js`: 자연 크기 관찰과 100ms 스로틀
- `config.js`: 버전, 기본 옵션, 입력 예외 선택자
- `dom.js`: DOM 탐색과 작성자 속성 복원
- `controls.js`: 선언형 컨트롤 탐색, 상태 동기화, 원상복구
- `scroll.js`: 페이지·중첩 스크롤 탐색과 경계 판정
- `routes.js`: 페이지·가로 경로, 자연 크기 규칙, 해시 변환
- `route-state.js`: 현재 경로의 단계·테마·미디어·비활성 상태
- `gestures.js`: 휠 정규화와 터치 방향 판정
- `navigation.js`: 점 내비게이션 생성과 활성 상태
- `media.js`: video·YouTube·Vimeo 상태 동기화
- `gsap.js`: 선택적 GSAP 콘텐츠 연출
- `browser.js`: IIFE 배포물의 전역 `FullScroll` 노출

새 기능을 추가할 때 이미 분리된 책임을 `fullscroll.js`에 다시 구현하지 않습니다. 공개 기능을 바꾸면 `FEATURES.md`, README, 타입 선언, 테스트를 함께 갱신합니다.

## 6. 데모와 문서 수정 규칙

데모는 기능 설명 자료이므로 디자인보다 동작의 정확성이 우선입니다.

- 공통 디자인 토큰과 컴포넌트는 `examples/demo-kit.css`에만 둡니다. 페이지마다 색을 새로 정의하지 않습니다.
- 본문 텍스트는 배경 대비 4.5:1 이상, 큰 텍스트와 UI 경계는 3:1 이상을 유지합니다.
- 밝은 화면은 `screen--light`, 앰버 화면은 `screen--amber`를 쓰고, 해당 클래스가 `--text`, `--muted`, `--rule`을 함께 뒤집게 합니다. 배경만 바꾸고 글자색을 남기지 않습니다.
- 호버는 배경과 글자색을 명시적으로 함께 바꿉니다. `background: currentColor`처럼 색이 서로를 따라가며 사라지는 규칙을 만들지 않습니다.
- 새 데모는 `examples/<name>/index.html`에 두고 `examples/index.html`의 러닝 오더, `examples/docs/index.html`의 표, README 데모 표에 함께 등록합니다.
- 데모의 `window.fullscroll*Demo` 노출 이름과 `fs-*` 속성은 기존 테스트와 문서가 참조할 수 있으므로 이유 없이 바꾸지 않습니다.
- 모바일 데모는 `examples/mobile/template.html`을 고친 뒤 `node scripts/build-mobile-demo.mjs`로 `index.html`을 다시 만듭니다. 생성된 `index.html`을 직접 고치지 않습니다.
- 문서를 바꾸면 README는 시작 가이드, FEATURES는 전체 레퍼런스, AI_GUIDE는 적용 계약, ROADMAP은 승격 기준이라는 역할을 유지합니다.
- 문서와 데모를 바꾼 뒤 `npm run check`와 실제 브라우저 확인을 다시 합니다.

## 7. 필수 검증 시나리오

| 구간 | 확인 내용 |
| --- | --- |
| 가로 → 가로 | 휠 한 제스처에 정확히 한 장만 이동 |
| 가로 끝 → 세로 | 마지막 가로 장 다음에 다음 세로 페이지로 이동 |
| 세로 → 가로 | 가로 그룹 첫 장으로 진입 |
| 역방향 | 세로에서 이전 가로 그룹의 마지막 장으로 복귀 |
| 내부 스크롤 | 중간에서는 페이지 고정, 끝에서만 다음 페이지 |
| 페이지 스크롤 | `section[fs-scroll]`의 네이티브 관성 유지, reset 예외만 초기화 |
| 중첩 스크롤 | 자식 경계에서 스크롤 가능한 부모가 있으면 페이지 이동 없음 |
| 선언형 컨트롤 | 이전·다음·직접 이동·번호·진행률과 처음·끝 상태 |
| 접근성 | 비활성 경로 `inert`, 반응형·destroy에서 원래 상태 복원 |
| 키보드 | 폼 입력 중 가로채지 않음, Home·End 포함 정상 이동 |
| 터치 | 세로·가로 제스처가 한 장만 이동하고 `[fs-scroll]`을 존중 |
| 해시 | 앵커와 `anchor/2`가 새로고침·뒤로 가기에서 일치 |
| 반응형 | breakpoint 진입 시 일반 문서, 이탈 시 현재 위치 재구성 |
| 축소 동작 | `prefers-reduced-motion`에서 즉시 이동 |
| 제거 | `destroy()` 뒤 래퍼·클래스·내비게이션이 남지 않음 |
| GSAP | 초기화 방식, ready/manual, 시작 시점, 취소 복구, 세 재진입 정책, context 정리 |
| 실패 안전 | FullScroll JS 없이도 모든 콘텐츠에 세로로 접근 가능 |

정적 검사만으로 스크롤 감각이나 경계 동작이 검증됐다고 보고하지 않습니다. 실제 브라우저에서 한 제스처당 한 이동과 내부 스크롤 경계를 확인해야 합니다.

## 8. 완료 보고

- 적용한 실제 파일과 초기화 위치
- Swiper 버전과 로딩 방식
- 사용한 FullScroll 선언과 옵션
- 자동 테스트와 빌드 결과
- 데스크톱·모바일 실제 브라우저 확인 결과
- 지원하지 않는 구조나 남은 리스크
