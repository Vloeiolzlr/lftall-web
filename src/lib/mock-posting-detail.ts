import { JobPostingDetail } from "./types";

// GET /api/postings/{id} 목업. USE_MOCK 일 때 상세 페이지가 이 값을 씁니다.
export const mockPostingDetail: JobPostingDetail = {
  postingId: "p1",
  title: "오버워치 2 로스터 메인탱커 영입",
  gameTitle: "오버워치 2",
  position: "탱커",
  requiredTier: "그랜드마스터",
  employmentType: "정규",
  level: "PRO",
  region: "한국",
  description: "1군 로스터 메인탱커를 영입합니다.",
  status: "OPEN",
  deadline: "2026-09-12",
  createdAt: "2026-09-05",
  views: 1284,
  org: {
    orgId: "o1",
    name: "T1 Overwatch",
    gameTitles: ["오버워치 2"],
    region: "한국",
    verified: true,
    founded: "2018년 창단",
    roster: "1군 7명 · 2군 6명",
    titles: "OWCS Korea 2회 우승",
    discord: "t1-ow-scout#4417",
    email: "scout.ow@t1.gg",
  },
  sections: [
    {
      heading: "이런 선수를 찾습니다",
      items: [
        "OWCS Korea 또는 동급 대회 본선 경험이 있는 메인탱커",
        "라인전 판단과 궁극기 사이클 관리에 강점이 있는 선수",
        "숙소 생활 및 주 5일 스크림 스케줄이 가능한 선수",
      ],
    },
    {
      heading: "합류 후 하는 일",
      items: [
        "1군 로스터 메인탱커로 정규 시즌·플레이오프 출전",
        "코칭스태프와 주간 리뷰 세션 참여, 밴픽 전략 논의",
        "구단 콘텐츠 촬영 월 2회 내외 참여",
      ],
    },
    {
      heading: "전형 절차",
      body: "서류(프로필 링크) → 스크림 테스트 2회 → 코치 면담 → 최종 계약. 서류 검토는 접수 후 3일 내에 회신하며, 전형 일정은 지원자와 협의해 조정합니다.",
    },
    {
      heading: "처우",
      body: "연봉은 경력·직전 시즌 성적을 반영해 협의하며, 숙소·식사·연습 장비 일체를 구단이 제공합니다. 계약 기간은 기본 1년(연장 옵션 포함)입니다.",
    },
  ],
  // 영어 화면(/en/postings/p1)에서 보일 AI 번역본 목업 (#194). 질문 · 구단 이름은 번역하지 않아요
  translateEn: true,
  translation: {
    lang: "en",
    machine: true,
    fields: {
      title: "Overwatch 2 roster main tank recruitment",
      description: "We are recruiting a main tank for our first-team roster.",
      "sections.0.heading": "Who we're looking for",
      "sections.0.items.0": "Main tank with playoff experience in OWCS Korea or an equivalent tournament",
      "sections.0.items.1": "Strong at lane-phase decisions and ultimate cycle management",
      "sections.0.items.2": "Able to live in the team house and keep a 5-day-a-week scrim schedule",
      "sections.1.heading": "What you'll do",
      "sections.1.items.0": "Play regular season and playoffs as the first-team main tank",
      "sections.1.items.1": "Join weekly review sessions with the coaching staff and discuss draft strategy",
      "sections.1.items.2": "Take part in team content shoots about twice a month",
      "sections.2.heading": "Selection process",
      "sections.2.body": "Application (profile link) → 2 scrim tests → coach interview → final contract. We reply within 3 days of receiving your application, and the schedule is adjusted with each applicant.",
      "sections.3.heading": "Compensation",
      "sections.3.body": "Salary is negotiated based on experience and last season's results. The team provides housing, meals and all practice equipment. The contract is 1 year by default (with an extension option).",
    },
  },
  // 지원서 질문 — 목업 모드에서 지원 창을 열면 이 질문들이 보여요
  questions: [
    { id: "name", type: "SHORT", title: "본명", required: true },
    { id: "birth", type: "DATE", title: "생년월일", required: true },
    { id: "battletag", type: "SHORT", title: "배틀태그", help: "예: Sora#31245", required: true },
    { id: "tier", type: "FILE", title: "티어 캡처 (현재 · 시즌 최고)", maxFiles: 2, required: true },
    { id: "scrim", type: "CHOICE", title: "주 5일 스크림 가능", options: ["가능", "주 3~4일", "어려움"], allowOther: true, required: true },
    { id: "heroes", type: "MULTI", title: "자신 있는 영웅", options: ["라인하르트", "시그마", "윈스턴", "D.Va", "자리야"], required: false },
    { id: "replay", type: "LONG", title: "리플레이 코드", help: "최근 경쟁전 3판", required: false },
  ],
  otherPostings: [
    { postingId: "p2", title: "OWCS 2군 힐러 트라이아웃", position: "힐러", employmentType: "트라이아웃", deadline: "2026-09-18", status: "OPEN" },
    { postingId: "p13", title: "2군 플렉스 딜러 상시 모집", position: "딜러", employmentType: "계약", status: "OPEN" },
    { postingId: "p14", title: "코칭스태프(전략 분석) 채용", position: "코치", employmentType: "정규", deadline: "2026-09-25", status: "OPEN" },
  ],
};
