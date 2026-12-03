# 변경 기록

FullScroll의 소비자 체감 변경을 정리합니다. 최신 버전이 위에 오고, 버전 번호는 [Semantic Versioning](https://semver.org/lang/ko/)을 따릅니다. 마이너 릴리스는 기존 마크업과 API를 깨지 않습니다.

- 항목 구분: **Added** 새 기능, **Changed** 동작·기본값 변경, **Fixed** 버그 수정, **Docs** 문서·데모, **Build** 빌드·테스트, **Migration** 업그레이드 시 할 일.
- 1.3.0 이하 버전은 저장소에 태그가 없어 커밋과 [ROADMAP](ROADMAP.md)의 완료 단계를 기준으로 묶었고, 날짜를 남기지 않습니다.
- 내려받는 배포 파일은 [Releases](https://github.com/m0n9x3/fullscroll/releases)에 첨부됩니다.

## [1.5.0] - 2026-12-03

### Added

- 슬라이드별 `[fs-effect]`: 루트·`[fs-horizon]`·개별 세로 페이지·개별 가로 슬라이드에 효과를 지정합니다. 전환은 목적지 슬라이드의 효과로 시작하고, 슬라이드별 효과가 있는 축은 Swiper creative 엔진으로 마운트해 이동 직전에 파라미터만 교체합니다. 축을 다시 만들지 않습니다.
- `setEffect(anchor 또는 페이지 인덱스, effect)`: 런타임에 페이지 효과를 바꿉니다. `null`이면 효과를 지웁니다. 전환 중에는 `false`를 반환하고, 축 설정이 달라지면 현재 위치를 유지한 채 런타임을 다시 만듭니다.
- `effects` 옵션: creative 축에서 프리셋의 `prev`·`next` 값(`translate`, `rotate`, `scale`, `opacity`)을 덮습니다. 모르는 효과 이름이나 키는 조용히 무시하지 않고 던집니다.
- 순수 creative 프리셋 8종: `cover`, `flip`, `page`, `carousel`, `dolly`, `cartwheel`, `pop`, `cube`. 기존 7종과 합쳐 15종입니다.
- `fullscroll:effectchange`: 축에 적용된 효과가 바뀔 때 발생합니다.
- 효과를 쓸 수 없는 위치(`[fs-overlay]`의 `[fs-effect]`), 그룹 효과가 없을 때의 카드 효과, flow 축과 슬라이드별 효과의 혼용을 경고합니다.

### Changed

- 전환 효과 결정 순서: 들어가는 슬라이드 › 그룹 › 루트·`effect` 옵션 › 축 기본값. 그룹으로 들어오는 세로 전환은 그룹 효과만 쓰고 카드 효과와 `horizontalSwiper.effect`는 쓰지 않습니다.
- `origin`이 없는 효과는 `center center`로 정규화해 `page`·`cube`의 회전축이 다음 전환에 남지 않습니다.
- `beforechange`·`transitionstart`·`change`의 `detail.effect`가 그 전환에 쓴 효과를 담습니다.

### Docs

- `AI_GUIDE.md`에 최소 완성본, 프레임워크 연동, 자주 틀리는 적용, 경고·증상 진단을 추가했습니다.
- 문서·데모의 버전 표기를 1.5.0으로 맞추고 데모 편수를 실제 17편과 일치시켰습니다.
- `FEATURES.md`의 `anchor/2` 설명을 두 번째 슬라이드로 바로잡았습니다. URL 번호는 1부터, API 인덱스는 0부터입니다.
- `examples/effects-axes-demo`를 추가했습니다.

### Build

- 빌드 입력을 LF로 정규화해 체크아웃 줄바꿈과 OS에 따라 `dist`가 달라지지 않습니다.
- `check-build`가 배포물 크기 한도와 데모의 `node_modules` 참조를 검사합니다.
- 슬라이드별 효과 브라우저 테스트와 프리셋 프레임 스냅샷(`FS_VISUAL=1`)을 추가했습니다.

## [1.4.0] - 2026-12-02

### Added

- `observeFlow` 옵션(기본 `true`): `[fs-flow]` 요소의 자연 크기 변화를 `ResizeObserver`로 감지해 Swiper 그리드와 현재 route 위치를 자동으로 다시 계산합니다. 이미지·웹폰트·동적 콘텐츠 때문에 페이지 높이가 바뀌어도 수동 `refresh()` 없이 잘리지 않습니다. 갱신은 100ms 스로틀로 합쳐지고 최대 10회/초입니다.
- `fullscroll:layout` 이벤트: 자동 기하 갱신 시 `{ reason, current }`를 전달합니다. route는 바뀌지 않습니다.
- `observeFlow: false`로 자동 갱신을 끄면 기존처럼 `refresh()`를 직접 호출합니다.

### Docs

- README·FEATURES·AI_GUIDE에 `observeFlow`와 `layout` 이벤트 계약을 추가했습니다.

## [1.3.0]

### Added

- YouTube `[fs-video]` 지원 강화: iframe `src`에 `enablejsapi=1`과 페이지 `origin`을 자동으로 보정하고, 재로드가 끝날 때까지 재생·일시정지 명령을 보관한 뒤 전송합니다. teardown·`disable()`·반응형 전환 시 원래 `src`로 복원합니다.
- CommonJS 소비 지원: `require('@fullscroll/core')`와 `require('@fullscroll/core/gsap')`가 동작하며, `exports`의 `require` 조건이 실제 CJS 파일을 가리킵니다.
- `labels` 옵션: 점 내비게이션과 슬라이드의 `aria-label` 문구를 `{index}`, `{total}` 템플릿으로 지정할 수 있습니다.

### Changed

- **기본 내비게이션 문구가 영어로 바뀌었습니다.** 이전에는 한국어가 하드코딩되어 있었습니다. 한국어 사이트는 `labels`로 문구를 지정해야 합니다.
- 루트의 `touch-action`이 `none`에서 `pinch-zoom`으로 바뀌어 두 손가락 확대를 허용합니다. 한 손가락 이동은 계속 FullScroll이 처리하고, 멀티터치가 한 손가락 스와이프로 끝나지 않습니다.
- 점 내비게이션은 보이는 점 크기(10px)를 유지하면서 24px 탭 타겟을 가집니다. 점 크기를 줄이면 `--fs-dot-gap`도 함께 조정해야 합니다.
- 휠·키보드·터치·히스토리·컨트롤로 시작한 이동이 실패하면 unhandled rejection 대신 `console.warn`과 `false`로 끝납니다. `next()`, `prev()`, `moveTo()` 같은 공개 API는 계속 reject합니다.
- `destroy()`가 FullScroll이 쓴 속성만 되돌립니다. 런타임 중 작성자가 바꾼 `role`, `aria-*`, `disabled`, `<progress>`의 `max`·`value`, 작성자 클래스와 인라인 스타일은 그대로 남습니다.
- 키보드 이동은 `[fs]` 루트 밖에서 시작한 이벤트를 무시합니다. 루트 밖 모달·드로어의 키 입력을 가로채지 않습니다.

### Fixed

- `[fs-flow="footer"]`와 함께 쓸 때 세로 `[fs-flow]` 페이지가 화면 높이를 채워 다음 페이지를 가리던 문제를 고쳤습니다. 자연 높이 규칙이 footer stage 구조에서도 적용됩니다.
- `destroy()`가 작성자가 런타임 중 바꾼 `role`·`aria-*`·`disabled`를 덮어쓰던 문제를 고쳤습니다.
- 입력에서 시작한 이동 실패가 콘솔에 unhandled rejection으로 남던 문제를 고쳤습니다.
- 느린 `resize`가 진행 중인 이동을 중간에 정착시켜 런타임 인덱스와 Swiper 위치가 어긋나던 문제를 고쳤습니다.
- 멀티터치 중 첫 손가락이 떨어질 때 페이지가 넘어가던 문제를 고쳤습니다.
- YouTube `[fs-video]`가 `postMessage` 명령을 무시하던 문제를 고쳤습니다. `enablejsapi`가 없는 기존 마크업도 자동 보정됩니다.

### Migration

- 기본 레이블이 영어이므로, 한국어 UI를 유지하려면 `labels`에 `navigation`, `page`, `horizonNavigation`, `horizonPage`를 지정합니다.
- 이동 실패를 직접 처리하던 코드는 그대로 동작합니다. 공개 API는 계속 reject하고, 입력 경로만 경고로 바뀌었습니다.
- `destroy()` 뒤 DOM을 다시 확인하세요. 작성자 속성이 이제 유지되므로, 이전 동작(속성 제거)에 의존한 정리 코드가 있다면 직접 제거해야 합니다.

## [1.0.0]

### Added

- 첫 공개 릴리스. FullScroll 루트·페이지, `[fs-horizon]` 가로 그룹, `[fs-flow]`, 선언형 컨트롤, 효과, GSAP 어댑터, 반응형 전환을 포함합니다.
