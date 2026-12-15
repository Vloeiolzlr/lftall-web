import { JobPosting, OrgProfile } from "./types";

// GET /api/orgs/{id} 목업
export const mockOrgProfile: OrgProfile = {
  orgId: "o1",
  name: "T1 Overwatch",
  verified: true,
  level: "PRO",
  gameTitle: "오버워치 2",
  region: "KR",
  founded: "2019년",
  league: "TIER1",
  rosterSize: 8,
  staffSize: 4,
  discord: "t1-ow-scout#4417",
  email: "scout.ow@t1.gg",
  intro:
    "OWCS Korea에서 활동하는 오버워치 2 프로 로스터입니다. 2군과 아카데미를 함께 운영하며, 오픈 디비전 상위 성적자를 상시 검토합니다.",
  sections: [
    {
      heading: "팀 운영 방식",
      body: "주 5일 스크림(19:00~23:00)과 주 1회 리뷰 세션을 진행합니다. 숙소는 서울 강남 팀하우스이며, 지방 거주 선수는 3개월 적응 기간 동안 원격 참여가 가능합니다.",
    },
    {
      heading: "이런 선수를 찾습니다",
      items: [
        "OWCS 또는 오픈 디비전 본선 경험",
        "메타 변화에 맞춰 주 영웅을 바꿀 수 있는 유연함",
        "팀 콜에 즉시 반응하는 커뮤니케이션",
      ],
    },
    {
      heading: "전형 절차",
      items: ["서류 검토 (3일 내 회신)", "1:1 스크림 테스트", "코칭스태프 면담", "2주 트라이아웃"],
    },
  ],
  // 영어 화면(/en/orgs/o1)에서 보일 AI 번역본 목업 (#194). 구단 이름 · 링크는 번역하지 않아요
  translation: {
    lang: "en",
    machine: true,
    fields: {
      intro: "A professional Overwatch 2 roster competing in OWCS Korea. We also run a second team and an academy, and we review top Open Division players at all times.",
      "sections.0.heading": "How the team runs",
      "sections.0.body": "We scrim 5 days a week (19:00–23:00) and hold a review session once a week. The team house is in Gangnam, Seoul, and players living outside Seoul can join remotely for a 3-month adjustment period.",
      "sections.1.heading": "Who we're looking for",
      "sections.1.items.0": "Playoff experience in OWCS or the Open Division",
      "sections.1.items.1": "Flexibility to switch main heroes as the meta changes",
      "sections.1.items.2": "Communication that responds instantly to team calls",
      "sections.2.heading": "Selection process",
      "sections.2.items.0": "Application review (reply within 3 days)",
      "sections.2.items.1": "1:1 scrim test",
      "sections.2.items.2": "Interview with the coaching staff",
      "sections.2.items.3": "2-week tryout",
    },
  },
  links: [
    { kind: "X", label: "@T1_Overwatch" },
    { kind: "YouTube", label: "T1 Overwatch 공식" },
    { kind: "웹사이트", label: "t1.gg/overwatch" },
  ],
};

const org = { orgId: "o1", name: "T1 Overwatch", verified: true };

// GET /api/orgs/{id}/postings 목업
export const mockOrgPostings: JobPosting[] = [
  { postingId: "p1", org, title: "오버워치 2 로스터 메인탱커 영입", gameTitle: "오버워치 2", position: "탱커", requiredTier: "그랜드마스터", employmentType: "정규", level: "PRO", region: "한국", deadline: "2026-09-14", description: "", status: "OPEN", createdAt: "2026-09-05", translation: { lang: "en", machine: true, fields: { title: "Overwatch 2 roster main tank recruitment" } } },
  { postingId: "p2", org, title: "OWCS 2군 힐러 트라이아웃", gameTitle: "오버워치 2", position: "힐러", requiredTier: "마스터 이상", employmentType: "트라이아웃", level: "PRO", region: "한국", deadline: "2026-09-26", description: "", status: "OPEN", createdAt: "2026-09-10" },
  { postingId: "p14", org, title: "코칭스태프(전략 분석) 채용", gameTitle: "오버워치 2", position: "분석가", requiredTier: "경력 3년 이상", employmentType: "계약", level: "PRO", region: "한국", description: "", status: "OPEN", createdAt: "2026-09-12" },
  { postingId: "p21", org, title: "아카데미 오프탱 모집 (2026 상반기)", gameTitle: "오버워치 2", position: "탱커", requiredTier: "플래티넘 이상", employmentType: "트라이아웃", level: "AMATEUR", region: "한국", deadline: "2026-06-30", description: "", status: "CLOSED", createdAt: "2026-05-20" },
];
