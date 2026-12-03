# FullScroll 로드맵

1.5.0을 실사용 기준점으로 유지합니다. 일정 약속이 아니라 실제 프로젝트에서 반복 확인된 필요와 회귀 테스트가 있을 때만 범위를 넓힙니다.

## 완료

### 1.0.0 · 핵심 경로

- 세로·가로 Swiper 자동 구성
- 휠·키보드·터치의 한 제스처 한 경로 이동
- 앵커, 히스토리, 반응형, 내부 스크롤, 원본 DOM 복원

### 1.1.0 · 퍼블리셔 컨트롤

- `[fs-prev]`, `[fs-next]`, `[fs-move]`
- `[fs-current]`, `[fs-total]`, `[fs-progress]`
- 처음·끝·반응형 상태와 접근성 속성 동기화
- `refresh()` 재탐색과 `destroy()` 원상복구

### 1.2.0 · 긴 페이지와 내부 스크롤

- 페이지 자체 `[fs-scroll]`
- 중첩 `overflow-y` 영역과 부모 스크롤 경계
- 기본 위치 유지와 `[fs-scroll-reset]`
- 모바일 관성 스크롤과 고정 UI용 뷰포트 오프셋

### 1.3.0 · 자연 크기와 연출

- `[fs-flow]` 세로 자연 높이와 가로 자연 너비
- `[fs-flow="prev,next"]` 경로별 동반 슬라이드
- `[fs-flow="footer"]`, `[fs-horizon-only]`, `[fs-horizon-first]`
- `slide`, `fade`, `blur`, `creative`, `depth`, `layers`, `zoom`
- `[fs-theme]`, `[fs-step]`, `[fs-video]`
- 선택적 `@fullscroll/core/gsap`과 세 재진입 정책

### 1.4.0 · 통합 테스트 기준점

- 1.3.0 동작을 유지하면서 통합 테스트와 배포 검사를 보강
- GSAP scene 취소 복구, context 정리, reduced-motion 보정
- 실제 Swiper 패키지 통합 테스트와 단일 파일 모바일 데모
- 문서·데모를 기능 단위로 재구성

### 1.5.0 · 연출 확장

- 슬라이드별·그룹별 `[fs-effect]`와 전환마다 목적지 효과로 교체하는 creative transporter
- `setEffect()` 런타임 효과 변경과 `effects` 프리셋 오버라이드
- `cover`, `flip`, `page`, `carousel`, `dolly`, `cartwheel`, `pop`, `cube`를 더한 15종 프리셋
- `fullscroll:effectchange`, 효과 적용 위치 경고, `examples/effects-axes-demo`
- 빌드 입력 LF 정규화와 배포물·데모 검사 강화

## 1.5.x · 현장 안정화

- Windows 마우스 휠, macOS 트랙패드, 모바일 브라우저의 실기기 샘플 확대
- 복잡한 중첩 스크롤, textarea, iframe 경계 사례 수집
- 오류 메시지와 접근성 회귀 테스트 보강
- 배포 파일 크기 한도는 실제 증가 근거가 있을 때만 조정

## 다음 후보 · 이동 잠금

- `lock()`과 `unlock()`으로 사용자 입력 일괄 잠금
- 루트 `[fs-locked]` 상태
- 비동기 폼, 인트로 모션, 영상 완료 후 안전한 해제
- 중복 잠금을 막는 이유별 잠금 토큰 검토

## 다음 후보 · 반복 수요가 생길 때만

- 가로 그룹별 제한된 Swiper 시각 옵션
- 페이지 진입·이탈 미디어 헬퍼
- 명시적 MutationObserver 모드
- DOM 구조 진단 화면
- 공식 CDN 배포와 복사형 스타터 템플릿

## 의도적으로 보류

- fullPage.js API·마크업 호환 계층
- 구버전 FullScroll 별칭과 마이그레이션 코드
- 무한 루프와 처음·끝 자동 연결
- FullScroll 번들 안에 Swiper 포함
- 이미 생성된 외부 Swiper 인스턴스 소유권 공유
- 두 단계 이상 방향 중첩

## 승격 기준

1. 서로 다른 실제 프로젝트 두 곳 이상에서 같은 문제가 반복됩니다.
2. HTML 선언과 기본 초기화가 더 복잡해지지 않습니다.
3. 입력 방식별 동작과 `destroy()` 복원 자동 테스트가 있습니다.
4. JavaScript 실패 시 일반 문서로 읽을 수 있습니다.
5. Swiper 기능으로 해결할 수 있는지 문서와 타입을 먼저 확인했습니다.
