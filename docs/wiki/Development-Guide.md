# 개발 가이드

## 브랜치와 커밋

`main`에는 직접 푸시하지 않고 PR로 변경을 반영합니다.

- 기능: `feature/<짧은-설명>`
- 버그 수정: `fix/<짧은-설명>`
- 문서: `docs/<짧은-설명>`
- 유지보수: `chore/<짧은-설명>`

커밋은 Conventional Commits 형식을 사용합니다.

```text
<type>(<scope>): <imperative summary>
```

허용되는 타입은 `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`입니다.

## Pull Request

1. 관련 이슈를 PR 본문에 `Closes #이슈번호`로 연결합니다.
2. 변경 유형과 검증 결과를 PR 템플릿에 작성합니다.
3. 테스트와 빌드를 실행합니다.
4. 리뷰 피드백은 `[MUST]` 또는 `[SHOULD]` 태그로 구조화합니다.
5. CI 통과와 리뷰 완료 후 병합합니다.

## 검증 명령

```bash
cd react-practice
npm run test:coverage
npm run test:e2e
npm run lint
npm test -- --watchAll=false --runInBand
npm run build
```

`test:coverage`는 `App.js`, dashboard metric calculations, repository input logic에 대해 statements, branches,
functions, lines 각각 80%를 최소 기준으로 적용합니다. `Dashboard tests` 워크플로는
브랜치 push에서 unit/coverage 및 Playwright 검증을 실행하고, E2E 실패 시 스크린샷과
trace를 GitHub Actions artifact로 보관합니다.

새 동작이나 버그 수정은 테스트를 먼저 작성해 실패를 확인하고(Red), 최소 구현으로
통과시킨 뒤(Green), 테스트를 유지한 채 구조를 정리합니다(Refactor). 기존 동작을
바꾸거나 정리할 때도 회귀 테스트를 추가하고 coverage 기준을 확인합니다.

## API 구조

대시보드는 브라우저에서 GitHub REST API를 호출합니다.

- `/repos/{owner}/{repo}`
- `/repos/{owner}/{repo}/pulls`
- `/repos/{owner}/{repo}/issues`
- `/repos/{owner}/{repo}/commits`
- `/repos/{owner}/{repo}/deployments`

최근 30일 데이터를 기준으로 lead time, issue cycle time, deployment frequency와 활동량을 계산합니다.

## 관련 문서

- [시작하기](Getting-Started.md)
- [문제 해결](Troubleshooting.md)
