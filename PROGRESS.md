# LFTALL 프론트 진행 상황

> 이 파일은 Claude 와 작업을 이어가기 위한 기록입니다. 조각 하나가 끝날 때마다 갱신하고 커밋하세요.
> 새 대화를 열면 첫 메시지: "PROGRESS.md 기준으로 이어서 하자. 다음은 ○○야."
> 서버 쪽 기록은 lftall-api 저장소의 `PROGRESS.md` 에 있어요.

## 스택 (확정)
- Next.js 14.2.5 (App Router) · React 18 · TypeScript 5 · Tailwind CSS 3
- 서버: lftall-api (Java 25 · Spring Boot 4.1 · PostgreSQL 18), 로컬 `http://localhost:8080`
- 기준 문서: `API.md` · `BACKEND.md` · `src/lib/*.ts` 타입

## 정해진 것 (다시 묻지 않기)
- 작업 흐름 · 이름 규칙: `CONTRIBUTING.md` (이슈 → 브랜치 → 커밋 → PR → Squash merge) · 7단계 이슈 · PR 은 이 저장소에서
- 서버 연결은 Next 프록시: `next.config.mjs` 가 `/api` · `/oauth2` 를 `NEXT_PUBLIC_API_BASE_URL` 로 넘김 → 브라우저는 같은 주소로 요청, 로그인 쿠키(`lftall_session` · `lftall_role`)도 같은 주소 — 2026-10-13 결정
- `NEXT_PUBLIC_API_BASE_URL` 이 비면 목업 모드 (`USE_MOCK`). 목업 파일은 지우지 않고, 화면마다 목업 · 서버 둘 다 되게
- 서버 화면(Server Component)은 `api.ts › request()` 가 서버 주소로 직접 부르고 `lftall_session` 쿠키를 넘김 → 서버 화면에선 토큰 대신 `""` / `null` 넘겨도 됨
- 보는 사람 판정: 서버 화면에서 `auth.me()` (401 = 비로그인) · `players.get("me")` · `orgs.me("")` 로. 서버 모드에선 화면 위 "데모 · 보는 사람" 스위치를 숨김
- 서버 시각은 UTC ISO (`2026-10-13T04:20:15Z`) → 화면 표시는 `lib/postings.ts › dayOf()` 로 내 날짜
- 업로드: `uploadFile(token, file, purpose)` — purpose 는 `AVATAR` · `HIGHLIGHT` · `ORG_LOGO` · `VERIFY_DOC` · `POSTING_IMAGE` · `RECRUIT_IMAGE` · `WAR_SHOT`
- 서버 모드 연락처는 연결된 디스코드뿐 (프로필 이메일 연락처 없음)
- 선수 목록 `GET /api/players` 는 최대 500줄을 받아 화면에서 거름 (7-2 결정)
- 공고 목록은 서버에서 거르고 50개까지 (서버 최대치), 탭 건수는 size=1 요청의 totalElements (7-3)
- 구단 등록 여부: `orgs.me("")` 의 `region` 이 `""` 이면 가입만 하고 등록 전 → `/me/org` · `/me/org/edit` 는 `/me/org/new` 로, `/me/org/new` 는 등록했으면 `/me/org` 로 (7-4)
- 구단 인증 상태: 서버 응답엔 "심사 중" 이 없음 → 수정 화면은 처음엔 인증 · 미인증만, 신청 성공 · 409 `VERIFICATION_PENDING` 이면 "심사 중" 표시 (7-4)
- 내 페이지 바로가기 주소: `/players/me` · `/orgs/me` · `/clans/me` → 화면이 진짜 id 주소로 보냄 (7-2 · 7-4 · 7-5)
- 클랜 보는 사람: 명단의 내 역할로 클랜장 · 운영진 → `leader`(+ `myRole` 로 운영진 구분), 클랜원 → `member`. 상단 "클랜 ▾" 는 `GET /api/clans/me/role` 이 MEMBER 면 "내 클랜"(`/clans/me`), 아니면 "내 클랜 관리" (7-5)
- 클랜 탈퇴: 클랜원 · 운영진만 클랜 페이지의 "클랜 탈퇴" (`DELETE /api/clans/{id}/members/me`), 클랜장은 위임 · 해체 (7-5)
- 서버에 없는 클랜 기능(팀장 바꾸기 · 한 팀에서만 빼기 · 디스코드 상태 카드 · 클랜 로고 올리기)은 목업에서만 보이고 서버 모드에선 숨김 (7-5)
- 로그인 · 가입 성공 뒤엔 `window.location.assign` 으로 페이지를 새로 엶 (router 캐시에 남은 비로그인 화면 방지) · 로그인한 채로 `/login` · `/signup` 오면 `auth.me()` 확인 후 `?next=` 또는 첫 화면으로 (7-4)
- 로그인 · 권한이 필요한 주소는 `middleware.ts` 가 먼저 막음 (목업 모드는 통과)
- 서버 응답 → 화면 문구 변환은 `lib/*.ts` 의 `toClanWar` · `toBoardGame` · `toBoardPost` 와 신청함 `inboxAt` · `whoMeta` · `targetMeta` · `inboxFacts` 에서 (api.ts 가 부름). 시각은 내 컴퓨터 시간대로 "10.09(목) 21:00" · "오늘 21:00" (7-6)
- 보내는 시각(일정 제안 · 게시판 글)은 `new Date("YYYY-MM-DDTHH:mm").toISOString()` 으로 UTC ISO (7-6)
- 클랜대전 리그는 서버 `league` (null = 배치 중 "배치 중 n/5", 평균 티어 검사 안 함). 클랜대전 화면은 클랜장 · 운영진 · 팀장만, 아니면(404) 안내 화면 (7-6)
- 대전 게시판: 로그인 전 · 구단 계정 · 주 게임 없는 선수는 `GET /api/board` 공개 목록을 읽기 전용으로 (`viewer.readOnly`), 작성자 링크는 서버 `href` 만 씀 · 롤 게시판 `LOL_BOARD` (7-6)
- 노쇼: 신고당한 팀(`noShowBy: "THEIRS"`)은 `explainUntil` 전까지 "소명하기" 한 번 (`POST /api/clan-wars/{id}/no-show/explain`) (7-6)
- 테스트 명단 채우기: lftall-api `build/roster-fill.sql` (`psql -v tag=클랜태그`, 게임 팀마다 골드 가짜 선수 5명) (7-6)
- 알림은 50개씩 (`getNotifications(token, cursor)`, cursor = 받은 마지막 알림 id) · 30초 다시 불러오기는 첫 50개만 바꾸고 "더 보기"로 받은 건 남김 (7-7)
- 설정: 로그인 방식 `EMAIL` · `GOOGLE` · `DISCORD` (`LOGIN_LABEL`), 디스코드 연결 실패는 `?discord=error&code=` → `DISCORD_ERROR` 문구 후 주소에서 지움, 실패한 해제 · 탈퇴는 서버 문구(`DISCORD_LOGIN_ACCOUNT` · `CLAN_LEADER` 409) 그대로, 탈퇴 성공하면 `clearSession()` (7-7)
- `CLAUDE_BACKEND_PROMPT.md` 는 커밋하지 않음 (내 로컬 수정)
- 확인 방법: `npm run build` · 목업 모드 · 서버 모드 (`npm run lint` 는 ESLint 설정이 아직 없음)

## 완료
- [x] 이슈 · PR 템플릿, 작업 규칙 (#1 · PR #2)
- [x] 7-1 서버 연결 공통 · 로그인 (#3 · PR #4)
- [x] 7-2 선수 프로필 서버 연결 (#5 · PR #6) — 서버에 `GET /api/players` 추가 (lftall-api #59 · PR #60)
- [x] 7-3 공고 · 지원 서버 연결 (#7 · PR #8) — 서버 변경 없음, 404 화면 다크모드 · 구단 관리 ⋯ 메뉴 버그 고침, "복제해서 새 공고" 만듦 (`/postings/new?from=<id>`)
- [x] 7-4 구단 등록 · 수정 · 인증 · 공개 프로필 서버 연결 (#9 · PR #10) — 서버에 `GET /api/orgs/{id}/postings` 추가 (lftall-api #61), 로그인 엔터 제출 · 로그인 뒤 화면 새로 열기 · 로그인 상태에서 `/login` 막기
- [x] 7-5 클랜 등록 · 목록 · 가입 · 관리 · 모집 글 서버 연결 (#11 · PR #12) — 진짜 봇 초대 · 확인, 팀별 모집 설정을 관리 화면에 추가, 서버에 클랜 탈퇴 추가 (lftall-api #63)
- [x] 7-6 클랜대전 · 대전 게시판 · 신청함 서버 연결 (#13) — 서버에 노쇼 소명 칸 · 게시판 작성자 `href` 추가 (lftall-api #65), 신청함 상세 깨짐 고침
- [x] 7-7 알림 · 설정 서버 연결 (#15) — 서버 변경 없음, 알림 "이전 알림 더 보기", 설정 화면 에러 · 디스코드 연결 결과 · 이메일 로그인 표시

## 진행 중
- (없음)

## 다음
- 7-8 관리자 (2~3개로 나눔): `/admin/login`(비밀번호 → QR · 코드), 인증 심사 서류 `ext: "WEBP"`, 초대 수락 `/admin/invite`, 클랜 심사 · 신고 · 분쟁 · 회원 · 공고 · 배너 · 공지 · 처리 기록 · 대시보드 (시각 ISO 표시, 6-8 할 일 목록: 프로젝트 파일 `issue-51/frontend-todo.md`)

## 막힌 것 · 물어볼 것
- (없음)

## 마지막 작업
- 날짜: 2026-10-14
- 한 일: 7-7 설정 화면(401 로그인 · 관리자 404 안내, 디스코드 연결 결과 안내, 해제 · 탈퇴 실패 서버 문구, 탈퇴 뒤 로그인 정보 지움, 로그인 방식 "이메일"), 알림 목록 "이전 알림 더 보기"(cursor) 서버 연결
- 남은 것: 알림 필터(안 읽음 · 종류)는 받아 둔 알림 안에서만 셈 · 게시판 "신청함" 상태는 새로고침하면 사라짐 (서버가 내 신청 여부를 안 줌 → 다시 신청하면 409 문구) · 클랜대전 결과 확정 뒤 레이팅은 화면 계산값 (새로고침하면 서버 값) · 용병을 클랜대전 출전 명단에 넣기는 나중 · 7-5 남은 것 그대로 (팀장 바꾸기 · 한 팀에서만 빼기 · 디스코드 상태 · 로고 · 클랜 심사 SQL 승인) · 구단 폼 여러 종목 · 공고 목록 "더 보기" · 배포 때 도메인 · OAuth 운영 주소 · 프록시 뒤 클라이언트 IP 헤더
