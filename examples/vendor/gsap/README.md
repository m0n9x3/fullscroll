# Vendored GSAP build

`gsap.min.js`는 `node_modules/gsap/dist/gsap.min.js`를 그대로 복사한 UMD 빌드입니다.

GitHub Pages는 저장소에 없는 `node_modules`를 제공하지 않으므로, `gsap-demo`가 게시된 사이트에서도 GSAP을 불러올 수 있도록 함께 둡니다. GSAP은 FullScroll 배포 번들에 포함되지 않는 선택 의존성이며, 데모에서만 사용합니다.

- 버전: 3.15.0
- 갱신: `npm install` 후 이 파일을 다시 복사하고 위 버전을 고칩니다.
- 라이선스: [GSAP Standard License](https://gsap.com/community/standard-license/), [GreenSock](https://gsap.com/)
