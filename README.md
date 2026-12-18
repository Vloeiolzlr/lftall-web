<div align="center">

# LFT ALL — 웹 프론트엔드

**e스포츠 선수 · 구단 · 클랜을 잇는 매칭 플랫폼의 웹 화면**

[![Live](https://img.shields.io/badge/Live-lftall.com-F2683C?style=flat-square)](https://lftall.com)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-deployed-000000?style=flat-square&logo=vercel&logoColor=white)

[🌐 서비스 바로가기](https://lftall.com) · [⚙ 백엔드 저장소 (lftall-api)](https://github.com/Vloeiolzlr/lftall-api) · [💬 디스코드](https://discord.gg/XUyst2y3MB)

</div>

<br>

![LFT ALL 홈](docs/images/home.png)

## 소개

**LFT ALL** 은 오버워치 2 · 발로란트 · 리그 오브 레전드 선수가 프로필을 올리고, 구단이 선수 모집 공고를 내고, 클랜끼리 클랜대전을 잡는 무료 매칭 서비스입니다.
이 저장소는 그 서비스의 **웹 화면** 입니다. 2026년 10월부터 실제 서비스 중이며, 한국어와 영어(`/en`)를 지원합니다.

| 숫자로 보기 | |
|---|---|
| 화면 (페이지) | 76개 |
| 지원 언어 | 한국어 · 영어 |
| 지원 게임 | 오버워치 2 · 발로란트 · 리그 오브 레전드 |

## 주요 기능

| 구분 | 기능 |
|---|---|
| 👤 선수 | 프로필 만들기 (게임 · 포지션 · 티어) · 공고 지원 · 지원 현황 |
| 🏢 구단 | 구단 페이지 · 모집 공고 작성 (글 편집기 · 이미지 · 지원 질문) · 지원자 관리 · 지원자 시점 미리보기 |
| 🛡 클랜 | 클랜 만들기 · 가입 신청 · 클랜원 모집 글 |
| ⚔ 클랜대전 | 대전 신청 · 일정 변경 · 결과 입력 · 게시판 · 랭킹 |
| 🏆 대회 | 대회 정보 게시판 · 대회 공유하기 |
| 🌐 번역 | 영어 화면에서 선수 프로필 · 공고 · 구단 소개를 AI 번역으로 보기 |
| 🔔 알림 | 사이트 알림 · 공지 새 글 표시 · 알림 설정 (사이트 / 디스코드 DM / 메일) |
| 🔐 계정 | 이메일 가입 (인증 코드) · 구글 · 디스코드 로그인 · 비밀번호 찾기 · 탈퇴 |
| 🧑‍💼 관리자 | 대시보드 · 인증 심사 · 신고 · 회원 · 공고 · 배너 · 공지 · 대회 관리 · 2단계 인증 |
| 🌗 공통 | 다크 / 라이트 테마 · 모바일 화면 · 한국어 / 영어 전환 |

## 기술 스택

![LFT ALL Web 기술 스택](docs/images/stack.png)

## 서버 구조

![LFT ALL 서버 구조](docs/images/architecture.png)

## 기술 결정

- **서버 호출은 `src/lib/api.ts` 한 곳** — 화면은 fetch 를 직접 쓰지 않습니다. `NEXT_PUBLIC_API_BASE_URL` 이 비어 있으면 목업 데이터로, 값을 넣으면 실제 서버로 동작해서 서버 없이도 화면을 만들 수 있었습니다.
- **`/api` 프록시로 같은 주소 쓰기** — `next.config.mjs` 의 rewrites 로 `/api` · `/oauth2` 를 API 서버로 넘깁니다. 브라우저 입장에서 같은 도메인이라 httpOnly 로그인 쿠키가 그대로 오가고 CORS 설정이 필요 없습니다.
- **이미지는 올리기 전에 브라우저에서 줄이기** — Vercel 프록시는 4.5MB 가 넘는 요청을 막습니다. 큰 사진은 업로드 전에 브라우저에서 자동으로 줄여 보냅니다.
- **영어판은 같은 화면 + 문구 파일** — next-intl 로 `/en` 주소를 만들고, 브라우저 언어 → 국가 순서로 첫 언어를 고릅니다. 검색 로봇은 자동 이동에서 뺐습니다.
- **검색 · AI 답변 노출 (SEO · AEO)** — 공개 화면마다 메타 태그 · sitemap · JSON-LD 를 만들고, 로그인 · 관리자 · 에러 화면은 검색에서 뺍니다. AI 검색용 `llms.txt` 와 FAQ 도 둡니다.
- **화면 에러를 디스코드로** — 사용자 화면에서 에러가 나면 서버를 거쳐 운영 디스코드 채널로 알림이 옵니다 (같은 에러는 10분에 한 번).

## 화면 구조

![LFT ALL Web 화면 구조](docs/images/structure.png)

## 로컬에서 실행

필요한 것: Node.js 24

```bash
git clone https://github.com/Vloeiolzlr/lftall-web.git
cd lftall-web
npm install
cp .env.local.example .env.local
npx next dev --turbo     # http://localhost:3000
```

| 모드 | 방법 |
|---|---|
| 목업 모드 (서버 없이) | `.env.local` 의 `NEXT_PUBLIC_API_BASE_URL` 을 비워 둠 |
| 서버 모드 | [lftall-api](https://github.com/Vloeiolzlr/lftall-api) 를 켜고 `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080` |

```bash
npm run lint     # 코드 검사
npm run build    # 배포용 빌드 확인
```

## 만든 방식

이 프로젝트는 **AI 코딩 에이전트(Claude Code)** 와 함께 만들었습니다.

- **제가 한 것** — 서비스 기획 · 화면 흐름과 정책 결정 · 이슈 작성 · 코드 리뷰 · 브라우저 테스트 · PR 머지 · 도메인 · 배포 구성 · 실제 운영 (사용자 문의 · 디스코드 커뮤니티 · 검색 등록)
- **Claude Code 가 한 것** — 코드 구현

작업은 [`CONTRIBUTING.md`](CONTRIBUTING.md) 의 흐름 (이슈 → 브랜치 → 커밋 → PR → Squash merge) 을 따랐고, 진행 기록은 [`PROGRESS.md`](PROGRESS.md) 에 남아 있습니다.

## 관련 저장소

- [lftall-api](https://github.com/Vloeiolzlr/lftall-api) — 백엔드 (Java 25 · Spring Boot 4.1 · PostgreSQL 18)
- [testcontainers-rustfs](https://github.com/Vloeiolzlr/testcontainers-rustfs) — 백엔드 테스트용 RustFS 컨테이너 모듈

## 라이선스

Copyright (c) 2026 LFT ALL. All rights reserved.

이 저장소의 코드는 포트폴리오로 **보기 용도로만** 공개합니다. 저작권자의 사전 서면 허락 없이 사용 · 복사 · 수정 · 배포 · 판매할 수 없습니다. 자세한 내용은 [`LICENSE`](LICENSE) 를 보세요.

사용한 오픈소스 라이브러리는 각자의 라이선스를 따릅니다.
