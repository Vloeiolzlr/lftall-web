# 작업 규칙

## 흐름 (이슈 하나마다)
1. **이슈**: `기능` 템플릿으로 만든다
2. **브랜치**: `main` 에서 만든다
   ```bash
   git switch main && git pull
   git switch -c feat/1-api-connect
   ```
3. **커밋**: `git commit` (메시지 틀이 자동으로 열림) — 파일 2~3개 단위로 자주
4. **PR**: push 후 GitHub 에서 PR — 템플릿을 채우고 `Closes #1`
5. **머지**: Squash and merge → 브랜치 삭제 → `git switch main && git pull`

커밋 틀 켜기 (처음 한 번):
```bash
git config commit.template .gitmessage.txt
```

## 이름 규칙
| 무엇 | 형식 | 예 |
|---|---|---|
| 브랜치 | `<타입>/<이슈번호>-<짧은 이름>` | `feat/1-api-connect` · `fix/9-login-redirect` |
| 커밋 | `<타입>(<범위>): <무엇을>` | `feat(auth): 로그인 화면 서버 연결` |
| PR 제목 | `<타입>(<범위>): <단계> <무엇을> (#이슈)` | `feat(auth): 7-1 서버 연결 공통 · 로그인 (#1)` |

타입: `feat` · `fix` · `refactor` · `style` · `docs` · `chore`
범위: 화면 영역 (`auth` · `player` · `posting` · `org` · `clan` · `war` · `board` · `inbox` · `notification` · `settings` · `admin` · `upload` · `common`)

## 확인
- `npm run lint` · `npm run build` 가 통과해야 PR
- 목업 모드: `.env.local` 의 `NEXT_PUBLIC_API_BASE_URL` 을 비우면 서버 없이 화면만 뜬다
- 서버 모드: `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080` + lftall-api 를 켜고 확인

## 서버 (lftall-api)
- 요청 · 응답 모양은 API.md 가 기준. 다르면 화면을 고치기 전에 먼저 묻는다
- 서버를 바꿔야 하면 lftall-api 에 이슈를 따로 만든다

## 라벨
| 라벨 | 색 | 언제 |
|---|---|---|
| 기능 | `#0E8A8A` | 새 화면 · 서버 연결 (기능 템플릿이 자동으로 붙임) |
| 버그 | `#D73A4A` | 화면이 기대와 다름 (버그 템플릿) |
| 질문 | `#D876E3` | 문서에 없는 정책 (질문 템플릿) |
| 문서 | `#0075CA` | README · 작업 규칙 |
| 리팩터링 | `#C5DEF5` | 동작은 그대로, 코드 정리 |
| 설정 | `#EDEDED` | 빌드 · 의존성 · 환경 변수 |
| 서버 연동 | `#FBCA04` | 응답 모양 · 쿠키 등 `lftall-api` 와 맞춰야 하는 것 |
| 급함 | `#B60205` | 다른 작업보다 먼저 |
| 보류 | `#FFFFFF` | 지금은 안 함 (나중에 다시) |
| 중복 | `#CFD3D7` | 같은 이슈가 이미 있음 |
