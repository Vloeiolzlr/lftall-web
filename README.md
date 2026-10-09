# 여기까지의 화면 = 뼈대에 얹는 파일들

전달해주신 `lfall-web` 뼈대에 경로 그대로 복사하면 됩니다. Next.js App Router + TypeScript, Tailwind 설정(`tailwind.config.ts`)과 `globals.css` 는 **수정 불필요**입니다.

```
src/app/login/page.tsx                     # /login
src/app/signup/page.tsx                    # /signup
src/app/postings/page.tsx                  # /postings (서버 컴포넌트)
src/app/postings/-id-/page.tsx             # ⚠︎ 폴더명을 [id] 로 바꿔서 넣으세요 (압축 과정에서 대괄호가 -id- 로 치환됨)
src/components/auth/AuthShell.tsx          # Header + 좌측 소개 + 우측 폼
src/components/auth/AuthForm.tsx           # 탭·역할 분기·유효성·성공 상태 ("use client")
src/components/postings/PostingsBrowser.tsx# 카테고리 탭·필터·목록·빈 결과 ("use client")
src/components/postings/PostingDetail.tsx  # 상세 본문·조건표·연락 채널·소유자 뷰 ("use client")
src/components/postings/PostingForm.tsx    # 등록·수정 공용 폼 (mode="create"|"edit")
src/components/postings/PostingEditor.tsx  # 상세 응답 → 폼 초기값 변환 래퍼
src/app/postings/[id]/edit/page.tsx        # /postings/[id]/edit (ORG 소유자)
src/app/postings/new/page.tsx              # /postings/new (ORG 권한)
src/components/ui/DatePicker.tsx           # LFTALL 커스텀 달력
src/components/ui/Toggle.tsx               # LFTALL 토글 스위치
src/app/players/-id-/page.tsx              # ⚠︎ 폴더명을 [id] 로 (/players/[id])
src/app/me/org/new/page.tsx                # /me/org/new 구단 계정 만들기 (가입 ORG 이후)
src/components/me/OrgOnboardingForm.tsx    # 구단 온보딩·정보 수정 공용 폼 (mode="create"|"edit")
src/app/me/org/edit/page.tsx               # /me/org/edit 구단 정보 수정 (ORG 소유자)
src/lib/orgs.ts                            # 리그 · 채널 종류 · 인증 경로 상수
src/app/orgs/[id]/page.tsx                 # /orgs/[id] 구단 프로필
src/components/orgs/OrgProfileView.tsx     # 구단 헤더·공고 탭·소개·연락 ("use client")
src/lib/mock-org-profile.ts                # GET /api/orgs/{id} 목업
src/app/players/page.tsx                   # /players 선수 찾기 목록
src/components/players/PlayersBrowser.tsx  # 선수·스태프 필터 + 카드 그리드 ("use client")
src/lib/mock-players.ts                    # GET /api/players 목업
src/lib/players.ts                         # 선수 필터 ↔ URL 규약 · 목업 필터링
src/lib/session.ts                         # 세션 저장 · landingPathFor · ?next= 복귀 경로 검증
src/components/players/PlayerProfileView.tsx # 선수 프로필 · 소속 이력 · 주요 성적 ("use client")
src/lib/mock-player.ts                     # 선수 목업 (USE_MOCK 경로)
src/app/me/profile/page.tsx                # /me/profile (PLAYER 권한)
src/components/me/ProfileEditor.tsx        # 프로필 편집 폼 · 완성도 ("use client")
src/components/me/ProfilePreviewModal.tsx  # 저장 전 미리보기 모달 ("use client")
src/app/me/org/page.tsx                    # /me/org (ORG 권한)
src/components/me/OrgPostingsBoard.tsx     # 내 공고 목록 · 탭 · 마감 처리 ("use client")
src/lib/mock-org.ts                        # 구단 목업 (USE_MOCK 경로)
src/lib/mock-posting-detail.ts             # 상세 목업 (USE_MOCK 경로)
src/components/JobCard.tsx                 # ⚠︎ 기존 파일 교체 (프로/아마추어 배지·인증·링크 추가)
src/components/ui/Input.tsx                # 라벨+에러 입력
src/components/ui/Select.tsx               # LFTALL 커스텀 드롭다운 (네이티브 select 대체)
src/lib/types.ts                           # ⚠︎ 기존 파일 교체 (level, createdAt, GameTitle 추가)
src/lib/postings.ts                        # 필터 축·술어·쿼리스트링·D-day 헬퍼
src/lib/mock-data.ts                       # ⚠︎ 기존 파일 교체 (12건, level 포함)
```

## 넣기 전 한 가지
`-id-` 로 된 폴더 두 개는 **`[id]` 로 이름을 바꿔서** 복사하세요 — `src/app/postings/[id]/`, `src/app/players/[id]/`. 동적 라우트 대괄호가 전송 과정에서 치환된 것뿐이고, 파일 내용은 그대로 쓰면 됩니다.

## 설계 메모
- **디자인 토큰**: 색·라운드·섀도·이징 모두 기존 유틸(`bg-surface`, `text-dim`, `border-hair`, `rounded-control|card|badge`, `shadow-card`, `ease-lfall`)만 사용했습니다.
- **타입 스케일**: 뼈대 기본(본문 14px)이 풀블리드에서 작게 읽혀 한 단계 올렸습니다 — 본문·라벨 15px, 태그 13px, 공고 제목 17px, 폼 제목 26px, 페이지 제목 32px, 히어로 44px. 전역 통일을 원하면 공용 `ui/Button`(`text-sm`), `ui/Badge`(`text-xs`)도 같은 비율로 올리세요.
- **프로/아마추어**: `JobPosting.level: "PRO" | "AMATEUR"`. 목록 상단 탭으로 필터하고, 카드 첫 배지로 표시합니다.
- **건수 일관성**: `matchesExcept(f, skip)` 로 "자기 축만 제외한" 조건을 세기 때문에, 탭 배지 숫자와 클릭 결과가 항상 같습니다.
- **프로필의 역할**: `PlayerProfile.roles: ("PLAYER" | "STAFF")[]` (기본 `["PLAYER"]`) — 선수로 뛰다 코치를 맡는 커리어가 흔해 중복 선택입니다. STAFF 가 포함되면 `staffPosition`/`staffCareer`/`staffNote` 를 쓰고, 상세 표에서 티어 줄 대신 경력 줄이 나옵니다. `TeamHistoryEntry.role` 로 팀별 역할(선수/코치…)도 기록합니다.
- **선수 / 스태프 축**: `JobPosting.kind: "PLAYER" | "STAFF"` (없으면 PLAYER). 스태프는 감독·코치·분석가·매니저·스트리밍(`STAFF_POSITIONS`)을 `position` 에 담고, 티어로 평가되지 않으므로 `requiredTier` 자리에 **요구 경력**(`CAREERS`)을 넣습니다. 목록 필터는 `?kind=PLAYER|STAFF` 로 항상 한쪽만 조회합니다.
- **포지션 의존성**: 게임 타이틀마다 포지션 세트가 다릅니다(`POSITIONS`). 게임 미선택 상태에서 포지션 드롭다운을 누르면 열리지 않고 danger 경고가 뜹니다.
- **정렬**: 마감 임박순 고정(`byDeadline`), 마감일 없는 상시모집은 뒤로.

## 로컬 구동 시 주의 (이 커밋에서 고친 것)
- **폰트**: 뼈대의 `font-sans` 는 `Pretendard` 만 가리키는데 CDN 의 variable dynamic subset 은 패밀리명이 `Pretendard Variable` 이라 폴백됩니다. `tailwind.config.ts` 의 `sans` 에 두 이름을 모두 넣었고(⚠︎ 교체 대상), `globals.css` 에 시안과 동일한 폰트 스무딩을 추가했습니다. `src/app/layout.tsx` 에서 Pretendard(dynamic subset) + IBM Plex Mono 를 CDN 으로 로드하도록 했습니다. 오프라인 환경이면 `next/font/local` 로 교체하세요.
- **테마 전환 지연**: 컴포넌트마다 걸린 `transition-colors` 가 `.dark` 토글에도 반응해 색이 계단식으로 바뀝니다. ① `globals.css` 에 `.theme-switching` 가드(전환 순간 트랜지션 전면 차단) ② `ThemeToggle` 이 토글 시 한 프레임 동안 그 클래스를 부착 ③ 각 컴포넌트의 트랜지션을 `border-color`/`background-color` 로 좁혔습니다.
- **첫 페인트 깜빡임**: `ThemeScript` 를 `<head>` 에 넣어 하이드레이션 전에 `.dark` 를 적용합니다.
- 교체 대상 파일이 늘었습니다(⚠︎): `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ThemeToggle.tsx`, 신규 `src/components/ThemeScript.tsx`.

## 백엔드 연동 계약 (조립 지점)

화면은 `src/lib/api.ts` **하나만** 알고, 그 밖에서는 fetch 를 쓰지 않습니다. 서버가 없을 때는 `NEXT_PUBLIC_API_BASE_URL` 을 비워두면 목업으로 돌고, 값을 넣는 순간 실제 API 로 전환됩니다(`.env.local.example` 참고).

| 화면 | 호출 | 비고 |
| --- | --- | --- |
| `/login` | `POST /api/auth/login` | 응답 `{ accessToken, refreshToken?, role }` |
| `/signup` | `POST /api/auth/signup` | body 는 `SignupBody` (role + PLAYER/ORG 추가 필드 + `agreedToTerms`) |
| `/postings` | `GET /api/postings?…&page&size` | 응답 `{ content, page, size, totalElements }` |
| `/postings/[id]` | `GET /api/postings/{id}` | 응답 `JobPostingDetail` (목록 필드 + `sections`, `views`, `org` 확장, `otherPostings?`) · 404 는 Next `notFound()` |
| `/postings/new` | `POST /api/postings` | ORG 권한, Bearer 토큰 · 상세 설명은 `sections[]` (kind: text/list/image) |
| (필요) 이미지 | `POST /api/uploads` | 이미지 블록용. multipart 업로드 → `{ url }` 반환 형태를 전제로 TODO 를 남겨뒀습니다 |
| `/players/[id]` | `GET /api/players/{id}` | 응답 `PlayerProfile` (`teamHistory`, `awards`, `links`, `openToOffers`, `views`) · 404 는 `notFound()` |
| `/players/[id]` 사이드 | `GET /api/players/{id}/matches` | 조건에 맞는 공고. 실패해도 프로필은 렌더됩니다 |
| `/me/profile` | `GET /api/players/me` · `PATCH /api/players/{id}` | PLAYER 권한 · `teamHistory`/`awards`/`links` 배열을 통째로 보냅니다 |
| (예정) 제안 받기 | `PATCH /api/players/{id}/offers` | PLAYER 권한 · `{ openToOffers }` |
| `/me/org` | `GET /api/orgs/me` · `GET /api/orgs/me/postings` | ORG 권한 · 공고에 `views` 포함, 마감 공고도 함께 |
| 마감 · 재개 | `PATCH /api/postings/{id}/close` · `/reopen` | ORG 권한 |

규약 3가지만 맞으면 그대로 붙습니다.

1. **필터 = URL 쿼리스트링**: `/postings` 는 `?level=PRO&game=OW2&position=탱커&region=서울&type=정규,계약&status=all&q=…` 를 단일 소스로 씁니다(`filtersFromSearchParams` ↔ `toQueryString`). 서버 파라미터 이름을 이대로 받으면 변환 코드가 필요 없습니다. `game` 은 `OW2 | VAL | LOL` 코드(`GAME_CODE`).
2. **에러 바디**: `{ code, message, fields? }`. `fields` 를 주면 폼이 필드별 오류로 그대로 표시합니다(`ApiError.fields`).
3. **DTO 흡수 지점**: 필드명이 다르면 `PostingDto` 와 `toJobPosting()` 만 고칩니다 — 화면 컴포넌트는 손대지 않습니다.

아직 서버가 정해줘야 하는 것

- **파셋 카운트**: 프로/아마추어 탭 숫자는 목업에선 전체를 세지만, 서버 필터링 모드에서는 현재 결과 기준입니다. `GET /api/postings/facets?…` 처럼 축별 건수를 주면 그 값으로 교체하겠습니다(`PostingsBrowser` 의 TODO).
- **토큰 보관**: 지금은 `src/lib/session.ts`(localStorage). httpOnly 쿠키로 갈 경우 이 파일만 교체하면 됩니다. 로그인 후 이동 경로도 `landingPathFor()` 한 곳에 있습니다.
- **페이지네이션**: 목록은 `page/size` 를 전제로 만들었고 UI 는 아직 1페이지 고정입니다.

## 남은 연동 지점
- `AuthForm.submit()`: `POST /api/auth/signup`(role 포함) / `POST /api/auth/login` → JWT 저장 → 역할별 이동(PLAYER → `/postings`, ORG → `/me/org`).
- 소셜 로그인(구글·디스코드): 기획서 P2/Phase 3. 지금은 `disabled` 표시만.
- `/postings`: 화면 하단에 표기되는 `GET /api/postings?...` 쿼리스트링이 그대로 서버 필터 파라미터입니다. `toQueryString()` 을 그대로 쓰면 됩니다.
- 상세의 **소유자 판정**: 지금은 데모 스위치입니다. 세션의 `role === "ORG"` && `org.orgId` 일치로 판정되면 `<PostingDetail isOwner />` 로 넘기고 데모 블록(주석 표시)을 삭제하세요.
- 상세의 마감 버튼: `PATCH /api/postings/{id}/close` 연결 지점에 TODO 가 있습니다.
- `/me/profile` 은 `GET /api/players/me` 를 전제로 했습니다(세션 기반). 서버가 id 를 요구하면 세션의 playerId 를 넣어 호출하세요.
- 프로필 편집의 **미리보기는 모달**입니다 — 저장하지 않은 편집 상태를 유지한 채 구단 시점 화면을 보여줍니다. 공개 프로필 페이지로 나가는 링크는 저장 성공 카드 안에만 있습니다.

## 비로그인 게이팅

공고 상세와 선수 프로필은 비로그인도 열람할 수 있지만 **연락처는 가립니다**.
블러 처리가 아니라 **서버 응답에서 필드를 제외**해야 합니다(개발자도구로도 보이지 않도록).

| 응답 | 비로그인 | 로그인 |
|---|---|---|
| `GET /api/postings/{id}` | `org.discord`, `org.email` 제외(또는 null) | 포함 |
| `GET /api/players/{id}` | `discord` 제외(또는 null) | 포함 — 구단·선수 구분 없이 로그인만 보면 됩니다 |
| `GET /api/orgs/{id}` | `discord`, `email` 제외(또는 null) | 포함 |

프론트는 해당 필드가 없으면 잠금 카드를 렌더하고 `/login?next=<현재경로>` 로 보냅니다.
현재 시안·목업에서는 상단 "데모 · 보는 사람" 스위처의 **비로그인** 항목으로 확인할 수 있습니다.

## 폰트 (Pretendard)

폰트는 CDN 대신 프로젝트 안 파일로 내려줍니다. 처음 한 번 파일을 넣어 주세요.

1. https://github.com/orioncactus/pretendard/releases 에서 최신 `Pretendard-*.zip` 을 받습니다.
2. 압축을 풀어 `web/variable/woff2/PretendardVariable.woff2` 를 `src/app/fonts/PretendardVariable.woff2` 로 복사합니다.
3. `npm run dev` 를 다시 시작합니다.

확인: 개발자 도구 → Network → Font 에서 `PretendardVariable…woff2` 한 개만 받아지고, 문서 `<head>` 에 `rel="preload"` 가 있으면 됩니다.
