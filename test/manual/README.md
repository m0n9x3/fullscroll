# 실기기 입력 샘플

`input-lab.html`은 한 화면에서 휠·키보드·터치·포인터 이벤트 수와 마지막 델타를 보여주고, `[fs]` 경로 이동을 `fullscroll:change`로 기록합니다.

## 실행

```sh
node scripts/test-server.mjs
```

`http://127.0.0.1:4173/test/manual/input-lab.html`을 엽니다. 이 서버는 루프백에만 바인딩되므로 macOS·iOS·Android 실기기에서는 저장소를 배포한 주소(예: GitHub Pages의 `/test/manual/input-lab.html`)로 접속해야 합니다.

## 기록

1. 시나리오와 입력 장치를 고르고 해당 동작을 10회 반복합니다.
2. `JSON 복사`로 측정값을 복사해 `input-samples.csv`의 같은 시나리오 행에 붙여 넣습니다.
3. `관측(이동량)`, `재현율`, 영상 링크를 채웁니다.
4. 기대와 다르면 `.github/ISSUE_TEMPLATE/device-report.yml` 형식으로 이슈를 만듭니다.

Playwright의 모바일·WebKit 프로젝트는 회귀 방지용이며 실기기 증거가 아닙니다. 판정은 이 시트에 기록된 실기기 결과만 사용합니다.
