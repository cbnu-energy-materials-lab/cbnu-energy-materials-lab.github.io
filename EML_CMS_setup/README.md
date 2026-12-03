# EML 연구실 홈페이지

GitHub Pages에서 운영하고 Pages CMS에서 내용을 수정하는 연구실 홈페이지입니다. 처음 적용하는 방법은 [SETUP_KO.txt](SETUP_KO.txt)를 참고하세요.

- 홈페이지: https://cbnu-energy-materials-lab.github.io/
- 내용 편집: https://app.pagescms.org/
- 저장소: https://github.com/cbnu-energy-materials-lab/cbnu-energy-materials-lab.github.io

## 평소 수정하는 방법

Pages CMS에 GitHub로 로그인하고 이 저장소의 `main` 브랜치를 선택합니다. **멤버 관리**, **교수 소개**, **연구 분야**, **논문 관리**, **홈페이지 · 연락처** 중 바꿀 메뉴를 열어 수정한 뒤 **Save**를 누릅니다. GitHub Pages의 발행 소스가 `main`의 루트로 설정되어 있으면 기존 배포 절차를 거쳐 홈페이지에 반영됩니다. 반영에는 최대 10분이 걸릴 수 있습니다.

| 바꿀 내용 | 저장되는 파일 |
| --- | --- |
| 연구실 소개와 연락처 | `data/site.json` |
| 교수 소개 | `data/professor.json` |
| 멤버 이름·과정·사진·이메일·연구 분야 | `data/members.json` |
| 연구 소개와 그림 | `data/research.json` |
| 논문 목록 | `data/publications.json` |
| 사진과 그림 | `assets/images/` |

일상적인 내용 수정은 CMS 입력창에서 할 수 있습니다. 화면 배치, 색상, 애니메이션 등 디자인 변경은 `index.html`, `assets/site.css`, `assets/site.js`를 수정합니다.

## 구성

`.pages.yml`은 CMS 편집 항목을 정의하고, `.nojekyll`은 파일을 그대로 발행하도록 합니다. 브라우저가 `data/`의 JSON을 읽어 내용을 표시하므로 Python 실행이나 별도 빌드 명령은 필요하지 않습니다. 관리자 로그인은 Pages CMS에서 처리합니다.

## 공식 안내

- [Pages CMS 시작하기](https://pagescms.org/docs/quick-start/)
- [Pages CMS 저장과 발행](https://pagescms.org/docs/how-it-works/)
- [GitHub Pages 발행 소스 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [GitHub Pages 반영 시간](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
