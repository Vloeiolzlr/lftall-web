# LFTALL API 명세 (프론트 기준)

> 엔드포인트 121개 · 마지막 정리 2026-10-09

> 이 문서는 `src/lib/api.ts` 에서 자동으로 뽑아 정리했습니다. **요청·응답 타입의 원본은 `src/lib/*.ts` 의 TypeScript 타입**입니다 — 필드 이름·선택 여부는 그쪽이 기준이에요.
> 백엔드 규칙 · 권한 · 알림 정책은 [BACKEND.md](./BACKEND.md) 를 함께 보세요.

## 목차

- **시작** — 공통 규약 · 인증
- **공고 · 지원 (선수 ↔ 구단)** — 공고 · 공고 · 구단 저장 (폼) · 구단 (내 공고) · 지원 · 지원자 처리 (구단)
- **선수 · 내 정보** — 선수 · 설정 · 알림 · 디스코드 연결 · 알림 · 업로드 연결 (공용 POST /api/uploads)
- **클랜** — 클랜 · 클랜 찾기 · 클랜 프로필 · 가입 신청 · 클랜 관리 · 클랜원 모집 글 · 대전 게시판 · 대전 게시판 글 수정 · 마감 · 클랜대전 · 신청함
- **공지 (사용자)** — 공지 (사용자)
- **관리자** — 관리자 · 관리자 · 클랜 심사 · 신고 · 대전 분쟁 판정 · 회원 관리 · 공고 관리 · 배너 관리 · 서비스 공지 · 관리자 계정 (SUPER 만) · 처리 기록 (SUPER 만)


---

# 시작

## 공통 규약

- 기본 주소: `NEXT_PUBLIC_API_BASE_URL` (비어 있으면 프론트는 목업으로 동작)
- 형식: JSON · UTF-8 · 날짜는 ISO 8601 (`2026-10-07`, `2026-10-07T21:00:00+09:00`)
- 인증: 로그인 응답으로 **httpOnly 쿠키** `lftall_session` · `lftall_role`(PLAYER | ORG | ADMIN) 을 내려주세요. 프론트 middleware 가 이 쿠키로 화면 접근을 나눕니다. API 마다 권한을 다시 확인해야 합니다.
- 에러: `{ "code": "ALREADY_APPLIED", "message": "사람이 읽는 문장" }` + 알맞은 HTTP 상태. 프론트는 `code` 로 분기합니다 (`ApiError`).
- 목록: `{ "content": T[], "page": 0, "size": 20, "totalElements": 0 }` (`Page<T>`)
- 관리자 API 는 관리자가 아니면 **403 대신 404** — 관리자 주소가 있다는 것도 숨깁니다.
- 표의 `{id}` 는 경로 변수, 요청 칸의 첫 인자 `token` 은 생략했습니다.

## 인증

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| POST | `/api/auth/login` | `login` | `email: string, password: string` | `AuthTokens` | 이메일 로그인 (구글·디스코드는 OAuth) |
| POST | `/api/auth/signup` | `signup` | `body: SignupBody` | `AuthTokens` |  |
| POST | `/api/auth/refresh` | `refresh` | `refreshToken: string` | `AuthTokens` |  |


---

# 공고 · 지원 (선수 ↔ 구단)

## 공고

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/postings?{필터}&page=&size=` | `list` | `filters: PostingFilters, page = 0, size = 20` | `Page<JobPosting>` | 목록 — 필터는 화면과 동일한 쿼리스트링 규약(toQueryString)을 그대로 씁니다. |
| GET | `/api/postings/{id}` | `get` | `id: string` | `JobPostingDetail` |  |
| POST | `/api/postings` | `create` | `body: Omit<PostingDto, "postingId" \| "org" \| "createdAt" \| "status">` | `PostingDto` |  |
| PATCH | `/api/postings/{id}/close` | `close` | `id: string` | `void` |  |

## 공고 · 구단 저장 (폼)

| 메서드 | 경로 | 함수 | 요청 | 응답 | 비고 |
|---|---|---|---|---|---|
| POST | `/api/uploads` | `uploadFile` | multipart `file` | `{ url }` | 공고 이미지 · 로고 · 인증 서류 · 프로필 사진 · 스크린샷 공용 |
| POST | `/api/postings` | `savePosting` | 공고 폼 값 (이미지 블록은 URL) | `{ postingId }` | ORG 만 |
| PATCH | `/api/postings/{id}` | `savePosting` | 공고 폼 값 | `{ postingId }` | 본인 구단 공고만 |
| DELETE | `/api/postings/{id}` | `deletePosting` | — | `void` | 지원 내역도 삭제 |
| PATCH | `/api/postings/{id}/close` · `/reopen` | `setPostingClosed` | — | `void` | 상세 · 수정 · 구단 관리 세 곳에서 사용 |
| POST | `/api/orgs` | `saveOrg` | 구단 폼 값 | `{ orgId }` | 성공하면 계정 role → ORG |
| PATCH | `/api/orgs/{id}` | `saveOrg` | 구단 폼 값 | `{ orgId }` | 본인 구단만 |

## 구단 (내 공고)

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/orgs/me` | `me` | — | `OrgSummary` | 로그인한 구단 정보 |
| GET | `/api/orgs/me/postings` | `myPostings` | — | `JobPosting[]` | 내가 올린 공고 전체 (마감 포함) |
| POST | `/api/postings/{postingId}/close` · `/reopen` | `setClosed` | `postingId: string, closed: boolean` | `void` | 마감 처리 / 다시 모집 |

## 지원

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| POST | `/api/postings/{id}/applications` | `applyToPosting` | `postingId: string, message: string` | `{ applicationId: string; appliedAt: string }` | { message } 서버가 지원 시점의 프로필 스냅샷을 붙이고, 구단 담당자에게 디스코드 DM(봇)·이메일을 보냅니다. 에러 code: ALREADY_APPLIED · POSTING_CLOSED · PROFILE_INCOMPLETE · NOT_PLAYER |
| GET | `/api/postings/{id}/applications/me` | `getMyApplication` | `postingId: string` | `MyApplication \| null` | 내가 이 공고에 지원했는지 (없으면 404 → null) |
| DELETE | `/api/postings/{id}/applications/me` | `cancelMyApplication` | `postingId: string` | `void` | 지원 취소. 구단 지원자 목록에서 빠집니다(보낸 DM 은 그대로). |
| GET | `/api/org/postings/{id}/applications` | `getPostingApplications` | `postingId: string` | `ApplicationItem[]` | 공고 소유 구단만. 지원 취소한 선수는 빠져 있습니다. |

## 지원자 처리 (구단)

| 메서드 | 경로 | 함수 | 요청 | 응답 | 비고 |
|---|---|---|---|---|---|
| PATCH | `/api/org/postings/{postingId}/applications/{applicationId}` | `setApplicationStatus` | `{ status: REVIEW \| HOLD \| PASS \| FAIL }` | `{ notified: { kind, at } \| null }` | 공고 소유 구단만 |
| PUT | `/api/org/postings/{postingId}/applications/{applicationId}/memo` | `saveApplicationMemo` | `{ memo }` | `void` | 구단 안에서만 보임 · 300자 · 빈 값이면 삭제 |

- `ApplicationItem` 에 `status` · `memo` · `notices: { kind: PASS | FAIL, at }[]` 추가
- **결과 알림은 결과마다 한 번만**: 지원 건마다 보낸 알림을 기록하고, 마지막으로 보낸 결과와 같은 결과로 바꾸면 다시 보내지 않음 (`notified: null`)
  - 보류 · 검토 중: 알림 없음 (선수에게 보이는 상태도 그대로)
  - 합격: 사이트 알림 + 디스코드 DM "지원 결과: 합격"
  - 불합격: 사이트 알림 "지원이 마감됐어요" — 불합격이라는 표현은 쓰지 않음
  - 결과가 뒤집히면(합격 ↔ 불합격) "결과 변경" 알림을 한 번 더
- 선수 쪽 내 지원 상태: 합격 → "합격", 불합격 → "마감됨", 그 외 → "검토 중"


---

# 선수 · 내 정보

## 선수

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/players/{id}` | `get` | `id: string` | `PlayerProfile` |  |
| PATCH | `/api/players/{id}` | `update` | `id: string, body: Partial<PlayerProfile>` | `PlayerProfile` | 본인 프로필 수정 (PLAYER 토큰) |
| PATCH | `/api/players/{id}/offers` | `setOpenToOffers` | `id: string, openToOffers: boolean` | `void` | 영입 제안 받기 on/off |
| GET | `/api/players/{id}/matches` | `matches` | `id: string` | `JobPosting[]` | 이 선수 조건에 맞는 공고 |

## 설정 · 알림 · 디스코드 연결

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/me/settings` | `getMySettings` | `role: Exclude<UserRole, "ADMIN">` | `AccountSettings` |  |
| PATCH | `/api/me/settings/alerts` | `updateAlert` | `alertId: string, channel: AlertChannel, on: boolean` | `void` | { alertId, channel, on } — 스위치 하나 바뀔 때마다 바로 저장합니다 |
| DELETE | `/api/me/discord` | `disconnectDiscord` | — | `void` | 연결 해제. 서버는 DM 알림을 모두 끄고 공개 프로필의 디스코드 연락처를 숨깁니다 |
| DELETE | `/api/me` | `deleteAccount` | — | `void` | 회원 탈퇴 |

## 알림

| 메서드 | 경로 | 함수 | 요청 | 응답 | 비고 |
|---|---|---|---|---|---|
| GET | `/api/notifications?cursor=` | `getNotifications` | — | `AppNotification[]` | 최신순 · 90일 보관 |
| POST | `/api/notifications/{id}/read` | `markNotificationRead` | — | `void` | |
| POST | `/api/notifications/read-all` | `markAllNotificationsRead` | — | `void` | |

- `AppNotification`: `{ id, kind: APPLY | RESULT | WAR | POSTING | NOTICE | REPORT, at, title, body?, href, cta, dm, unread }`
- 알림 하나 = 사이트 알림 1건. 같은 이벤트로 디스코드 DM · 이메일을 보냈다면 `dm: true` (문구는 같게)
- 사이트 알림은 설정과 상관없이 항상 쌓이고, DM · 이메일만 `/me/settings` 의 종류별 스위치를 따름
- 만드는 곳: 신청함(받은 신청 · 수락 · 마감) · 클랜대전(확정 · 결과 입력 요청 · 확정 · 분쟁 판정) · 지원(새 지원자 · 합격 · 마감) · 공지 · 신고 처리 결과
- `href` 는 사이트 안 경로 (예: `/inbox?id=r1`, `/me/org/postings/p1/applicants`)

## 업로드 연결 (공용 `POST /api/uploads`)

- 내 프로필: `avatarUrl`(5MB) · `highlightThumbUrl`(10MB) → `saveMyProfile` = `PATCH /api/players/{playerId}` 로 프로필 전체와 함께
- 구단 등록 · 수정: `logoUrl`(5MB) · `verifyFileUrl`(PDF · PNG · JPG · WEBP, 10MB) → `saveOrg` 에 함께. 인증 자료는 관리자 심사용 — 공개 프로필 응답에 넣지 않음
- 공고 마감 · 다시 모집 실패는 화면에 알림만 띄우고 상태는 그대로 (재시도 가능)


---

# 클랜

## 클랜

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/clans/discord/verify` | `verifyClanDiscord` | `mock: keyof typeof MOCK_DISCORD = "pass"` | `DiscordServerCheck` | 봇 초대(OAuth) 콜백 후 서버 정보·조건 확인. 목업에서는 결과 키(pass \| fewMembers \| notAdmin)로 고릅니다. |
| POST | `/api/clans` | `createClan` | `/** divisions: 게임 팀 1개 이상 — 팀장은 만든 사람(클랜장) */ body: { name: string; tag: string; divisions: { game: string; server: ClanServer }[]; intro: string; discordServerId: string }` | `{ clanId: string }` | 심사 대기(PENDING)로 생성. 서버도 태그 형식·중복과 디스코드 조건을 다시 확인합니다 |

## 클랜 찾기

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/clans?game=&server=&league=&recruiting=&q=&sort=` | `getClanList` | — | `ListClan[]` | 인증 클랜만. 지금은 전체를 받아 화면에서 거릅니다 |

## 클랜 프로필 · 가입 신청

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/clans/{id}` | `getClanProfile` | `id: string` | `ClanProfile \| null` | 보는 사람에 따라 discordInvite · requests · myRequestPending 이 달라집니다 |
| POST | `/api/clans/{id}/join-requests` | `sendClanJoinRequest` | `id: string, body: { game: string; position: string; tier: string; message: string }` | `void` | { game, position, tier, message } — 게임마다 클랜 1곳, 팀마다 대기 신청 1개 |
| DELETE | `/api/clans/{id}/join-requests/me` | `cancelClanJoinRequest` | `id: string` | `void` |  |
| POST | `/api/clans/{id}/join-requests/{requestId}/approve` | `decideClanJoinRequest` | `id: string, requestId: string, approve: boolean` | `void` | \| decline — 클랜장·운영진. 승인하면 디스코드 초대 DM |
| POST | `/api/me/discord` | `linkDiscord` | — | `{ handle: string }` | 디스코드 계정 연결 — OAuth(identify, guilds.join) 콜백 후 서버가 저장. 목업은 1.1초 뒤 연결됨 |

## 클랜 관리

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/clans/me/manage` | `getMyManagedClan` | — | `{ clan: ClanProfile; requests: ManageJoinRequest[]; myRole: "leader" \| "staff"; myPlayerId: string } \| null` | 내가 클랜장·운영진인 클랜. 아니면 null |
| PATCH | `/api/clans/{id}` | `updateClanSettings` | `id: string, body: Partial<ClanSettings>` | `void` | 모집 설정은 운영진도, 이름·태그·소개·정기 활동은 클랜장만. 이름·태그는 월 1회 |
| PATCH | `/api/clans/{id}/members/{playerId}` | `setClanMemberRole` | `id: string, playerId: string, role: Exclude<ClanRole, "LEADER">` | `void` | { role } — 클랜장만 |
| DELETE | `/api/clans/{id}/members/{playerId}` | `kickClanMember` | `id: string, playerId: string` | `void` | 디스코드 클랜원 역할도 회수 |
| POST | `/api/clans/{id}/transfer` | `transferClanLeader` | `id: string, playerId: string` | `void` | { playerId } — 나는 운영진이 됩니다 |
| DELETE | `/api/clans/{id}` | `disbandClan` | `id: string` | `void` | 클랜장만 · 되돌릴 수 없음 |

## 클랜원 모집 글

| 메서드 | 경로 | 함수 | 요청 | 응답 | 비고 |
|---|---|---|---|---|---|
| GET | `/api/clans/me/brief` | `getRecruitClan` | — | `RecruitClanBrief` | 글쓰기 머리말 · 우리 클랜 게임 |
| POST | `/api/clans/{clanId}/recruits` | `saveRecruit` | `RecruitFormValues & { status, closesAt }` | `{ recruitId }` | 클랜장 · 운영진. 클랜 전체 단위 (게임 팀 아님) |
| PATCH | `/api/clans/{clanId}/recruits/{recruitId}` | `saveRecruit` | 같은 형태 | `{ recruitId }` | |
| POST | `/api/clans/{clanId}/recruits/{recruitId}/close` | `closeRecruit` | — | `void` | 먼저 마감 |
| DELETE | `/api/clans/{clanId}/recruits/{recruitId}` | `deleteRecruit` | — | `void` | |
| GET | `/api/recruits/{id}` | `getRecruit` | — | `RecruitDetail \| null` | owner · joinCount · myRequestPending 은 보는 사람에 따라 |
| POST | `/api/recruits/{id}/join` | `sendRecruitJoin` | `{ interestGames, message }` | `void` | 신청함(가입)으로 · 신청자 디스코드 공개 |
| DELETE | `/api/recruits/{id}/join` | `cancelRecruitJoin` | — | `void` | 승인 전 취소 |
| GET | `/api/clans/me/role` | `getMyClanRole` | — | `{ role: LEADER \| STAFF \| MEMBER \| null }` | 모집 글 쓰기 버튼 표시 · 서버도 POST/PATCH 에서 클랜장·운영진만 허용 |

- 홍보 이미지는 비율 자유. `imageUrl` + 원본 `imageWidth` · `imageHeight` 를 저장하고 상세에 원본 비율 그대로. 목록에는 이미지 없음
- `extraGames`: 클랜대전 없이 같이 즐기는 게임 (자유 입력, 최대 5개, 레이팅 · 리그와 무관)
- `conditions`: `voice`(디스코드 음성 필수) · `adult`(성인) · `twice`(주 2회 이상)
- `closesAt` 이 지나면 서버가 자동 마감 (상시 모집은 null)



- 신고 종류에 `모집`(클랜원 모집 글) 추가 — 사유: 허위 모집 · 클랜 사칭 · 연락처 외부 유도 · 부적절한 이미지 · 욕설·비하 · 기타. 숨김(HIDE) 하면 모집 목록 · 클랜 페이지에서 빠짐
- 모집 글 가입 신청(`POST /api/recruits/{id}/join`)은 신청함에 `kind: JOIN` + `recruitId` 로 들어옴

## 대전 게시판

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/board?game=&server=` | `getBoardPosts` | — | `BoardPost[]` | 경기 시간이 지나지 않은 글만 |
| GET | `/api/board/games` | `getBoardGames` | `mockAs: "leader" \| "player" = "leader"` | `BoardGameData[]` | 클랜 팀이 있는 게임마다 게시판 설정 · 글 · 보는 사람(그 게임 팀 명단) 선수는 프로필에 등록한 게임만 |
| GET | `/api/board/me` | `getBoardViewer` | `mockAs: "leader" \| "player" = "leader"` | `BoardViewer` | 보는 사람: 클랜장·운영진이면 클랜(명단 포함), 선수면 포지션별 티어 |
| POST | `/api/board` | `createBoardPost` | `body: BoardPost & { startsAt: string }` | `{ id: string }` | { kind, title, positions, startsAt, format, body, roster?(상대 구함 ≥5 · 용병 구함 ≥1), minTier? } 용병 지원 글의 티어는 서버가 프로필의 포지션별 티어를 붙입니다 |
| POST | `/api/board/{id}/apply` | `applyBoardPost` | `id: string, body: { position?: BoardPosition; message: string }` | `void` | { position?, message } — 작성자 사이트 알림 + 디스코드 봇 DM (신청자 디스코드 항상 포함) 디스코드 미연결·DM 꺼짐이면 사이트 알림 + 이메일. 수락되면 양쪽 디스코드 공개 |
| DELETE | `/api/board/{id}/apply` | `cancelBoardApply` | `id: string` | `void` | 수락 전 신청 취소 |

## 대전 게시판 글 수정 · 마감

| 메서드 | 경로 | 함수 | 요청 | 응답 | 비고 |
|---|---|---|---|---|---|
| PATCH | `/api/board/{id}` | `updateBoardPost` | `BoardPost & { startsAt }` | `void` | 작성자만 · 종류(kind) 변경 불가 · 신청자에게 수정 알림 |
| POST | `/api/board/{id}/close` | `closeBoardPost` | — | `void` | 받은 신청은 CLOSED(마감됨) |

## 클랜대전

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/clan-wars/me` | `getClanWar` | — | `ClanWarData` | 우리 클랜 레이팅·리그 순위 + 진행 중 대전 + 상대 후보 + 기록 + 클랜원 명단 |
| POST | `/api/clan-wars` | `sendClanWarChallenge` | `body: { opponentTag: string; proposedAt: string; format: string; message: string }` | `{ id: string }` | { opponentTag, proposedAt, format, message } — 상대에게 사이트 알림 + 디스코드 DM |
| POST | `/api/clan-wars/{id}/accept` | `acceptClanWar` | `id: string` | `void` | /decline · DELETE /api/clan-wars/{id} (보낸 신청 취소) |
| POST | `/api/clan-wars/{id}/decline` | `declineClanWar` | `id: string` | `void` |  |
| DELETE | `/api/clan-wars/{id}` | `cancelClanWar` | `id: string` | `void` |  |
| PUT | `/api/clan-wars/{id}/lineup` | `saveClanWarLineup` | `id: string, members: string[]` | `void` | { members } — 탱1 딜2 힐2 + 교체 2 · 평균 티어가 리그보다 2단계 이상 높으면 서버도 거절 |
| POST | `/api/clan-wars/{id}/report` | `reportClanWar` | `id: string, score: string` | `void` | { score } — 우리 기준 세트 스코어. 상대 입력과 같으면 확정(레이팅 반영), 다르면 DISPUTE |

### 클랜대전 · 일정 변경 · 취소 · 노쇼

| 메서드 | 경로 | 함수 | 요청 | 응답 | 비고 |
|---|---|---|---|---|---|
| POST | `/api/clan-wars/{id}/reschedule` | `proposeClanWarTime` | `{ at, message }` | `void` | 받은 신청이면 역제안(상태 OUTGOING), 잡힌 경기면 변경 요청(`req`) · 내일 ~ 14일 뒤 |
| POST | `/api/clan-wars/{id}/cancel-request` | `requestClanWarCancel` | `{ reason }` | `void` | 상대 동의 필요 · 경기 2시간 전부터 불가 |
| POST | `/api/clan-wars/{id}/request/answer` | `answerClanWarRequest` | `{ accept }` | `void` | 상대가 보낸 변경 · 취소 요청에 답 |
| DELETE | `/api/clan-wars/{id}/request` | `withdrawClanWarRequest` | — | `void` | 내 요청 철회 |
| POST | `/api/clan-wars/{id}/no-show` | `reportClanWarNoShow` | `{ text, screenshots }` | `void` | 스크린샷 1장 이상 · 상태 DISPUTE(`noShow: true`) |

- `reportClanWar` 에 `screenshots: string[]`(최대 5장, `uploadFile` 로 먼저 올린 주소) 추가
- `ClanWarMatch.req = { type: RESCHEDULE | CANCEL, by: MINE | THEIRS, when?, note? }` — 한 경기에 요청은 하나. 24시간 안에 답이 없으면 만료(원래 일정)
- 취소에 동의하면 경기 삭제 · 레이팅 · 기록에 남지 않음
- 노쇼: 상대에게 소명 요청 알림 → 24시간 안에 소명 없으면 몰수승(`forfeitScore`: 단판 1:0 · 3판 2:0 · 5판 3:0), 소명하면 분쟁 판정

## 신청함

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/inbox` | `getInbox` | — | `InboxItem[]` | 받은 · 보낸 신청. discord 는 볼 수 있을 때만 (받은 신청: 항상 · 보낸 신청: 상대가 수락한 뒤) |
| POST | `/api/inbox/{id}/accept` | `acceptInboxItem` | `id: string` | `void` | 내 디스코드를 신청자에게 공개 + 사이트 알림 · 디스코드 DM |
| POST | `/api/inbox/{id}/decline` | `declineInboxItem` | `id: string` | `void` | 신청자에게는 '마감됨'으로만 보여요 |
| DELETE | `/api/inbox/{id}` | `cancelInboxItem` | `id: string` | `void` | 보낸 신청 취소 · 내 디스코드 다시 가림 |


---

# 공지 (사용자)

## 공지 (사용자)

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/notices` | `getPublicNotices` | — | `Notice[]` | 게시 중인 공지만 (예약·임시저장·종료 제외). 서버 컴포넌트에서 호출 |
| GET | `/api/notices/{id}` | `getPublicNotice` | `id: string` | `Notice \| null` | 없거나 내려간 공지면 null |
| GET | `/api/notices/pinned` | `getPinnedNotice` | — | `Notice \| null` | 상단 띠 공지 (하나, 없으면 null) |


---

# 관리자

## 관리자

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/me` | `getAdminMe` | — | `AdminMe` | 관리자 등급(SUPER · OPERATOR). 관리자가 아니면 서버가 404 |
| GET | `/api/admin/dashboard` | `getAdminDashboard` | — | `AdminDashboard` | 대기 건수 · 지표 · 일별 추이(30일) · 대기열 상위 · 최근 처리 기록 |
| GET | `/api/admin/verifications` | `getVerifications` | — | `VerifyRequest[]` | 대기·반려·승인 전체 (서버에서 status 로 나눠 받아도 됩니다) |
| POST | `/api/admin/verifications/{id}/approve` | `approveVerification` | `id: string, memo: string` | `void` | 구단에 인증 배지 부여 + 알림 + 처리 기록 |
| POST | `/api/admin/verifications/{id}/reject` | `rejectVerification` | `id: string, body: { reasons: string[]; message: string; allowResubmit: boolean }` | `void` | 사유·안내문은 구단에 그대로 전달, allowResubmit 이면 재제출 허용 |

## 관리자 · 클랜 심사

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/clans` | `getAdminClanApplications` | — | `ClanApplication[]` | 디스코드 자동 확인을 통과한 신청 (대기 · 반려 · 승인) |
| POST | `/api/admin/clans/{id}/approve` | `approveClan` | `id: string, memo: string` | `void` | 인증 클랜 · 레이팅 1,000 · 2부로 시작, 클랜장에게 이메일·DM |
| POST | `/api/admin/clans/{id}/reject` | `rejectClan` | `id: string, body: { reasons: string[]; message: string; allowResubmit: boolean }` | `void` | allowResubmit=false 면 같은 디스코드 서버로 재신청 불가 |

## 신고

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/reports/mine?kind=&targetId=` | `getMyReportStatus` | `kind: ReportKind, targetId: string` | `boolean` | → { reported } — 내가 이 대상을 이미 신고했는지 |
| POST | `/api/reports` | `submitReport` | `body: { kind: ReportKind; targetId: string; reason: string; text: string }` | `void` | 사용자 신고. 같은 대상 중복 신고는 서버가 409 |
| GET | `/api/admin/reports` | `getReports` | — | `ReportCase[]` | 대상별로 묶인 신고 (미처리 · 처리 완료) |
| POST | `/api/admin/reports/{id}/resolve` | `resolveReport` | `id: string, body: { action: "HIDE" \| "WARN" \| "SUSPEND"; suspendDays?: SuspendDays; ownerMessage: string; memo: string }` | `void` | 숨김 · 경고 · 정지. 영구 정지는 서버도 SUPER 만 허용 |
| POST | `/api/admin/reports/{id}/dismiss` | `dismissReport` | `id: string, memo: string` | `void` | 기각. 신고자에게 결과 안내 |

## 대전 분쟁 판정

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/clan-war-disputes` | `getClanWarDisputes` | — | `ClanWarDispute[]` | 결과 불일치 · 노쇼 신고 (판정 대기 · 완료) |
| POST | `/api/admin/clan-war-disputes/{id}/decide` | `decideClanWarDispute` | `id: string, body: { outcome: DisputeOutcome; score?: string; reason: string }` | `void` | { outcome: A\|B\|VOID, score?, reason } A·B: 레이팅 반영 · VOID: 무효(재경기) 또는 노쇼 기각 · 양쪽 알림 + 처리 기록 |

## 회원 관리

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/members` | `getMembers` | — | `Member[]` | 목업은 전체를 내려주고 화면에서 거릅니다. 서버 검색은 ?q=&role=&status= |
| POST | `/api/admin/members/{id}/suspend` | `suspendMember` | `id: string, body: { days: SuspendLen; reason: string; message: string; memo: string }` | `void` | 영구(PERM)는 서버도 SUPER 만 허용 |
| POST | `/api/admin/members/{id}/warn` | `warnMember` | `id: string, body: { reason: string; message: string; memo: string }` | `void` | 누적 3회면 서버가 자동 7일 정지 |
| POST | `/api/admin/members/{id}/unsuspend` | `unsuspendMember` | `id: string, memo: string` | `void` |  |
| POST | `/api/admin/members/{id}/withdraw` | `withdrawMember` | `id: string, memo: string` | `void` | SUPER 만. 탈퇴 대기 → 30일 뒤 개인정보 삭제 |

## 공고 관리

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/postings` | `getAdminPostings` | — | `AdminPosting[]` | 숨김·마감 포함 전체. openReports 는 미처리 신고 수 |
| POST | `/api/admin/postings/{id}/hide` | `hideAdminPosting` | `id: string, body: { reason: string; message: string; memo: string; resolveReports: boolean }` | `void` | resolveReports 면 연결된 미처리 신고도 HIDE 로 함께 종료 |
| POST | `/api/admin/postings/{id}/unhide` | `unhideAdminPosting` | `id: string, memo: string` | `void` | 숨기기 전 상태로 복귀 |
| POST | `/api/admin/postings/{id}/close` | `closeAdminPosting` | `id: string, body: { message: string; memo: string }` | `void` | 강제 마감 |
| DELETE | `/api/admin/postings/{id}` | `deleteAdminPosting` | `id: string, memo: string` | `void` | SUPER 만. 지원 내역까지 삭제, 처리 기록에는 제목·사유만 |

## 배너 관리

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/banners` | `getAdminBanners` | — | `BannerMap` | 슬롯별 전체 (꺼짐·예약·종료 포함), 배열 순서 = 노출 순서 |
| PUT | `/api/admin/banners/{slot}` | `saveBannerSlot` | `slot: BannerSlotId, items: AdminBanner[]` | `void` | 순서 포함 슬롯 전체 저장 (추가·수정·삭제·순서 변경 모두 이 한 번) |
| POST | `/api/admin/uploads` | `uploadBannerImage` | `file: File` | `string` | (multipart) → { url } — 목업은 브라우저 미리보기 URL |

## 서비스 공지

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/notices` | `getAdminNotices` | — | `AdminNotice[]` | 게시 중 · 예약 · 임시저장 · 종료 전체 |
| PUT | `/api/admin/notices/{id}` | `saveNoticeDraft` | `n: AdminNotice` | `{ noticeId: string }` | (새 공지는 POST /api/admin/notices) — 임시저장 |
| POST | `/api/admin/notices/{id}/publish` | `publishNotice` | `n: AdminNotice, sendNow: boolean` | `{ noticeId: string }` | start 가 미래면 예약. sendNow 면 알림을 큐에 넣고(예약이면 시작 시각에) 다시 보낼 수 없게 잠급니다 |
| POST | `/api/admin/notices/{id}/end` | `endNotice` | `id: string` | `void` | 게시 내리기 (상단 띠도 해제) |
| DELETE | `/api/admin/notices/{id}` | `deleteNotice` | `id: string` | `void` | 임시저장 · 종료만 |

## 관리자 계정 (SUPER 만)

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/admins` | `getAdminAccounts` | — | `AdminAccount[]` |  |
| POST | `/api/admin/admins/invite` | `inviteAdmin` | `body: { name: string; email: string; level: AdminLevel }` | `{ adminId: string }` | 72시간 유효 링크 메일 발송 |
| POST | `/api/admin/admins/{id}/invite/resend` | `resendAdminInvite` | `id: string` | `void` |  |
| DELETE | `/api/admin/admins/{id}/invite` | `cancelAdminInvite` | `id: string` | `void` |  |
| PATCH | `/api/admin/admins/{id}` | `changeAdminLevel` | `id: string, level: AdminLevel` | `void` | { level } — 서버도 본인 변경 · 마지막 SUPER 강등을 막습니다 |
| POST | `/api/admin/admins/{id}/enable` | `setAdminActive` | `id: string, active: boolean` | `void` | \| disable — 비활성화하면 세션 즉시 폐기 |
| POST | `/api/admin/admins/{id}/reset-2fa` | `resetAdminTwoFactor` | `id: string` | `void` |  |

## 처리 기록 (SUPER 만)

| 메서드 | 경로 | 프론트 함수 | 요청 | 응답 | 메모 |
|---|---|---|---|---|---|
| GET | `/api/admin/audit` | `getAuditLog` | — | `AuditEntry[]` | 목업은 전체를 내려주고 화면에서 거릅니다 |
| GET | `/api/admin/audit/export?range=&kind=&actor=&q=` | `exportAuditCsv` | `filters: { range: AuditRange; kind: AuditKind; actor: string; q: string }, rows: AuditEntry[]` | `void` | → CSV 파일. 서버는 내보낸 사실도 기록에 남깁니다 |
