# oss_based_programming
Assignments and practice codes for oss-based programming class, 2026-2.

[![CI](https://github.com/watertowel21/oss_based_programming/actions/workflows/deploy-dashboard.yml/badge.svg)](https://github.com/watertowel21/oss_based_programming/actions/workflows/deploy-dashboard.yml)
[![Build](https://github.com/watertowel21/oss_based_programming/actions/workflows/metrics.yml/badge.svg)](https://github.com/watertowel21/oss_based_programming/actions/workflows/metrics.yml)
[![Latest commit](https://img.shields.io/github/last-commit/watertowel21/oss_based_programming)](https://github.com/watertowel21/oss_based_programming/commits/main)
[![License](https://img.shields.io/github/license/watertowel21/oss_based_programming)](LICENSE)
[![Live dashboard](https://img.shields.io/badge/GitHub%20Pages-live-2ea44f)](https://watertowel21.github.io/oss_based_programming/)
[![Pages health](https://github.com/watertowel21/oss_based_programming/actions/workflows/pages-health-check.yml/badge.svg)](https://github.com/watertowel21/oss_based_programming/actions/workflows/pages-health-check.yml)
기본정보 (Basic Info)
프로젝트명: 큐 기반 호가 매칭 프로그램
개요: 가상의 주식 매수/매도 주문을 우선순위 큐로 관리하고 체결시키는 시뮬레이터
동기: 자료구조의 핵심개념을 실제 금융시장의 호가 매칭 원리에 직접 구현하며 학습하기 위함
예상 결과물: 주문 체결 로그가 출력되는 C++ 프로그램 및 체결 결과 분석 대시보드

기술 스택(Tech stack)
Frontend: Python
Backend: C++
Database: Local CSV File
Deployment: Github

주요 기능(Key Feature)

핵심기능1: 가격과 시간 우선순위에 따른 매수, 매도, 호가창 자료구조 구현
핵심기능2: 매수, 매도 조건 충족 시 주문을 체결하고 잔여 수량을 업데이트 하는 매칭 기능
핵심기능3: Python으로 생성한 수만 건의 가상주문을 C++엔진에서 읽어들여 처리 후 결과 반환

마일스톤(Milestones)
W 1-4: 우선순위 큐 개념 학습, C++ 헤더/소스코드 분할 컴파일 환경 세팅, 가상 주문 세팅
W 5-8: 핵심기능 구현(C++기반 힙 자료구조 직접 구현 및 매칭 알고리즘 작성)
W 9-12: 파이썬 연동(C++ 체결 처리 결과를 파이썬에서 읽어들여 체결률 및 가격변동 시각화)
W 13-16: 프로그램 테스트, 코드 리팩토링, 발표준비

## DORA metrics (구현 방법)

본 리포지토리의 DORA 메트릭 수집 워크플로우(`metrics.yml`)는 다음과 같은 원리로 구현되었습니다.

* **실행 조건(Trigger):** Pull Request가 열리거나 닫힐 때, 그리고 새로운 배포(Deployment) 이벤트가 발생할 때 자동으로 실행되도록 설정했습니다. (수동 실행도 지원합니다.)
* **데이터 수집 및 계산:** GitHub API를 활용하여 최근 30일간의 데이터를 불러옵니다. 이를 바탕으로 DORA의 4가지 핵심 지표를 계산합니다.
  1. 변경 리드 타임 (Lead time for changes)
  2. 배포 빈도 (Deployment frequency)
  3. 평균 복구 시간 (Mean time to recovery)
  4. 변경 실패율 (Change failure rate)
* **결과 저장:** 계산된 최종 지표 결과는 워크플로우 실행 완료 후 `dora-metrics.json` 형태의 Artifact 파일로 업로드되어 확인할 수 있습니다.

## 실행 성공 로그 스크린샷

<img width="1428" height="1436" alt="스크린샷 2026-09-20 165033" src="https://github.com/user-attachments/assets/3f307718-52ad-4f9b-a99f-f65618b1d10d" />

## 과제 3: 개선 계획

데이터 기반 개선 계획은 [`IMPROVEMENT.md`](IMPROVEMENT.md)에 정리되어 있습니다. 문서에는 현재 기준선, 병목 지점 분석, SMART 목표, 실행 로드맵, 예상 성과 및 제출 링크가 포함되어 있습니다.

## Pulseboard 대시보드

`react-practice`에는 GitHub API 기반의 소프트웨어 delivery 대시보드가 구현되어 있습니다. 저장소 메타데이터, Pull Request, Issue, Commit, Deployment 정보를 수집하여 변경 리드 타임, 이슈 처리 주기, 배포 빈도, 미해결 이슈 수 및 최근 활동량을 보여줍니다. **데이터 새로고침** 버튼으로 데이터를 다시 불러올 수 있으며, 최근 30일을 기준으로 지표를 계산합니다.

## Feature Flags 및 A/B 테스트

필수 기능 플래그/A/B 테스트와 함께 선택 과제인 Canary 롤아웃 및 헬스체크 기반 자동 롤백도 구현했습니다.

- 최소 3개 기능 플래그: `delivery-insights`, `activity-export`, `compact-metrics`
- 빌드 환경(`REACT_APP_FEATURE_ENV`), 사용자 allow-list 및 rollout 비율(`REACT_APP_FEATURE_FLAGS`) 기준 설정. 기본 대상은 브라우저에 저장되는 익명 ID이며, 로컬 테스트에서는 GitHub 사용자 이름을 입력할 수 있습니다.
- 각 플래그의 환경/사용자 타깃 규칙 밖에서는 대시보드 내 임시 토글을 사용해도 활성화되지 않도록 제한
- `delivery-summary-layout` A/B 실험: 사용자 이름 해시로 `control`/`treatment` 두 variant에 일관되게 배정하고, 노출 및 상호작용 이벤트 기록
- 실험 이벤트는 브라우저 local storage에 저장하며 UI에서 JSON으로 내려받을 수 있습니다. 서버로 전송하지 않습니다.
- Canary rollout은 안정적인 브라우저 ID/사용자 이름 해시를 사용해 1% → 10% → 50% → 100% 단계로 중첩된 cohort를 활성화합니다.
- 수동 [`feature-flag-canary.yml`](.github/workflows/feature-flag-canary.yml) 배포는 라이브 HTML, JavaScript 번들, 설정 manifest를 검사하고, 실패 시 마지막 성공 설정으로 자동 복구합니다. `simulate_health_check_failure` 입력으로 롤백 경로를 시험할 수 있습니다.

기능 플래그 [구현 코드](react-practice/src/featureFlags.js), [실험 로그 설명](docs/feature-flags/experiment-log.md), [예시 환경 설정](react-practice/.env.example), [전체 기능 비활성화 롤백 설정](react-practice/.env.rollback.example)을 확인할 수 있습니다. 요약 문서는 [Feature Flags 문서](docs/feature-flags/README.md)입니다.

로컬 실행 시 `react-practice/.env.example`을 `.env.local`로 복사해 사용합니다. 운영 플래그 설정은 저장소의 **Settings → Secrets and variables → Actions → Variables**에서 `REACT_APP_FEATURE_FLAGS` 변수로 지정합니다. 첫 Pages 배포에서는 이 값이 초기 설정이 됩니다. 이후 일반 배포는 마지막 배포의 활성화 상태와 Canary 비율을 보존하면서 변수에서 환경/사용자 타깃 규칙을 반영합니다. 모든 플래그를 끄려면 `.env.rollback.example`의 JSON을 변수에 설정하고 Pages workflow를 다시 실행하세요. 정적 웹사이트 특성상 설정 변경은 다시 빌드·배포해야 적용됩니다. `REACT_APP_*` 값은 브라우저 번들에서 공개되므로 비밀 정보나 인증 토큰을 넣지 마세요. 사용자 이름은 인증 신원이 아니라 타깃 규칙을 시험하기 위한 입력입니다.

## 패키지 및 컨테이너 배포

대시보드 패키지는 GitHub Packages의 npm registry에 `@watertowel21/oss-based-programming-dashboard` 이름으로 배포합니다. 현재 패키지 버전은 `0.1.1`입니다. `v0.1.1` 형식의 버전 태그를 푸시하면 `.github/workflows/publish-npm-package.yml`이 태그와 `package.json` 버전을 확인한 뒤 패키지를 게시합니다. 인증은 workflow의 `GITHUB_TOKEN`을 사용하며 별도 비밀키를 코드에 저장하지 않습니다. 패키지 설치에는 `read:packages` 권한만 가진 GitHub token을 사용합니다.

```bash
echo "@watertowel21:registry=https://npm.pkg.github.com" >> ~/.npmrc
echo '//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}' >> ~/.npmrc
npm view @watertowel21/oss-based-programming-dashboard
```

새 버전은 `react-practice/package.json`의 버전과 일치하는 태그로 게시합니다. 예를 들어 patch release는 `v0.1.2` 태그를 사용합니다.

Docker 이미지 workflow는 PR에서 이미지를 빌드하고 `/healthz` endpoint를 확인하며, `main` 변경에서는 이미지를 `ghcr.io/watertowel21/oss_based_programming-dashboard`로 게시한 뒤 runner에서 컨테이너를 실행해 같은 health check를 통과해야 합니다.

```bash
cd react-practice
docker build -t oss-dashboard:local .
docker run --rm -p 8080:80 oss-dashboard:local
# 다른 터미널에서 http://localhost:8080/healthz 응답이 "ok"인지 확인
```

### GitHub Pages 자동 배포와 PR 미리보기

프론트엔드는 [GitHub Pages 라이브 대시보드](https://watertowel21.github.io/oss_based_programming/)에서 제공합니다. `.github/workflows/deploy-dashboard.yml`은 `main`의 변경을 Node.js 18/20 lint·test 후 빌드하여 `gh-pages` 브랜치에 배포하고, 배포 직후 HTML과 실제 JavaScript 번들에 HTTP health check를 실행합니다. Pages는 저장소 설정에서 `gh-pages` 브랜치의 `/` 경로를 게시하도록 구성해야 합니다. 이 브랜치는 Actions가 관리하므로 직접 수정하지 않습니다.

같은 저장소에서 생성된 PR에는 `https://watertowel21.github.io/oss_based_programming/pr-preview/pr-<번호>/` 형태의 별도 미리보기 링크가 자동 댓글로 남습니다. 새 커밋이 올라오면 미리보기를 갱신하고 PR이 닫히면 삭제합니다. Fork에서 온 PR은 읽기 전용 토큰으로 빌드·검증만 수행하고, 안전을 위해 Pages 쓰기 권한이 필요한 미리보기 배포는 생략합니다. `.github/workflows/pages-health-check.yml`은 15분마다 라이브 페이지와 JS 번들을 점검하며 Actions에서 수동 실행도 가능합니다.

배포 전략은 GitHub Pages를 프론트엔드 서비스로, GHCR을 컨테이너 이미지 레지스트리로 사용합니다. `.github/workflows/docker-image.yml`은 PR에서 이미지를 빌드해 컨테이너 health check를 수행하고, `main` 및 버전 태그에서는 이미지를 게시한 뒤 실행 검증합니다. 정적 프론트엔드에는 별도 상시 컨테이너 서버를 두지 않아 운영 구성과 비용을 줄입니다.

Dependabot은 매주 월요일(한국 시간)에 npm 및 Docker 기반 이미지를 확인합니다. minor/patch와 major 업데이트를 별도 그룹으로 관리하며, Dependabot PR은 dashboard CI 성공 후 minor/patch에 한해 자동 병합합니다. 매주 `npm audit` 결과를 Actions artifact와 summary에 저장하고, 취약점이 있으면 저장소 이슈를 생성하거나 기존 열린 보안 이슈에 최신 결과를 덧붙입니다. PR의 보안 점검 결과는 이슈를 자동 생성하지 않고 보고서 artifact로 남깁니다.

### 로컬에서 실행하기

```bash
cd react-practice
npm install
npm start
```

`http://localhost:3000`을 열고 `owner/name` 형식으로 공개 저장소를 입력합니다.

인증 없이도 요청할 수 있지만 GitHub 공개 API의 요청 한도는 낮습니다. 로컬 개발 시 저장소 메타데이터, 이슈, Pull Request, 콘텐츠 및 배포 정보를 읽을 수 있는 권한만 가진 fine-grained GitHub 토큰을 생성한 후, 토큰을 커밋하지 않고 다음과 같이 설정합니다.

```powershell
$env:REACT_APP_GITHUB_TOKEN="github_pat_..."
$env:REACT_APP_GITHUB_REPOSITORY="owner/name"
npm start
```

`REACT_APP_GITHUB_TOKEN`은 선택 사항입니다. CRA는 환경 변수를 브라우저 번들에 포함하므로 읽기 전용 토큰만 사용해야 하며, 운영 환경의 비밀키를 입력해서는 안 됩니다. 대시보드는 `api.github.com` 이외의 곳으로 데이터를 전송하지 않습니다.

## Wiki 문서

필수 Wiki 문서는 저장소의 [`docs/wiki/`](docs/wiki/)에 관리하고 서로 연결했습니다.

- [시작하기](docs/wiki/Getting-Started.md)
- [개발 가이드](docs/wiki/Development-Guide.md)
- [문제 해결](docs/wiki/Troubleshooting.md)

## 오픈소스 기본 문서

- [MIT License](LICENSE)
- [라이선스 비교](LICENSE_COMPARISON.md)
- [기여 가이드](CONTRIBUTING.md)
- [행동 강령](CODE_OF_CONDUCT.md)

## 선택 과제 문서

- [Inner Source 로드맵](INNER_SOURCE_ROADMAP.md)
- [ADR 0001: GitHub REST API 선택](docs/adr/0001-github-rest-api-for-delivery-metrics.md)

### API 및 지표 산정 방식

프론트엔드는 GitHub REST API를 사용하여 저장소 메타데이터, Pull Request, Issue, Commit 및 Deployment 정보를 가져옵니다. 변경 리드 타임은 Pull Request 생성부터 병합까지의 평균 시간이며, 이슈 처리 주기는 이슈 생성부터 종료까지의 평균 시간입니다. 배포 빈도는 최근 30일 동안의 하루 평균 배포 횟수로 계산합니다. 이 클라이언트는 각 리소스에서 최신 100개 항목까지 사용하며, 화면에서 로딩 중, API 오류 및 데이터 없음 상태를 명확하게 표시합니다.

### 검증 방법

```bash
cd react-practice
npm run lint
npm test -- --watchAll=false
npm run build
```

### CI/CD 워크플로우

`.github/workflows/deploy-dashboard.yml`은 다음 순서로 실행됩니다.

1. 재사용 가능한 workflow가 Node.js 18과 20 조합으로 의존성을 설치하고 lint/test를 실행합니다.
2. 검증에 성공하면 production 또는 PR preview 경로에 맞춰 dashboard를 빌드합니다.
3. Pull Request 빌드는 Actions artifact로 넘겨 별도 `gh-pages` 경로에 배포하고 미리보기 댓글을 남깁니다.
4. `main`에 dashboard 관련 변경이 push되면 `gh-pages` 루트에 production 사이트를 배포하고 live health check를 수행합니다.

테스트 단계에는 GitHub가 제공하는 `${{ secrets.GITHUB_TOKEN }}`을 환경 변수로 주입하지만, 애플리케이션 코드나 로그에 토큰을 출력하지 않습니다. 저장소의 민감한 값은 GitHub Secrets에만 저장해야 합니다.

CI 최적화 전후 측정 방법과 비교 기준은 [`CI_OPTIMIZATION_REPORT.md`](CI_OPTIMIZATION_REPORT.md)에 정리되어 있습니다.
