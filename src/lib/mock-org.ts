import { JobPosting } from "./types";
import { OrgSummary } from "./api";

// GET /api/orgs/me · /api/orgs/me/postings 목업
export const mockOrg: OrgSummary = {
  orgId: "o1",
  name: "T1 Overwatch",
  region: "한국",
  gameTitles: ["오버워치 2"],
  verified: true,
  verification: "VERIFIED",
};

const org = { orgId: "o1", name: "T1 Overwatch", verified: true };

export const mockMyPostings: (JobPosting & { views: number })[] = [
  { postingId: "p1", org, title: "오버워치 2 로스터 메인탱커 영입", gameTitle: "오버워치 2", position: "탱커", requiredTier: "그랜드마스터", employmentType: "정규", level: "PRO", region: "한국", description: "", status: "OPEN", deadline: "2026-09-12", createdAt: "2026-09-05", views: 1284 },
  { postingId: "p2", org, title: "OWCS 2군 힐러 트라이아웃", gameTitle: "오버워치 2", position: "힐러", requiredTier: "마스터 이상", employmentType: "트라이아웃", level: "PRO", region: "한국", description: "", status: "OPEN", deadline: "2026-09-18", createdAt: "2026-09-01", views: 642 },
  { postingId: "p13", org, title: "2군 플렉스 딜러 상시 모집", gameTitle: "오버워치 2", position: "딜러", requiredTier: "다이아몬드 이상", employmentType: "계약", level: "AMATEUR", region: "한국", description: "", status: "OPEN", createdAt: "2026-08-30", views: 318 },
  { postingId: "p14", org, title: "코칭스태프(전략 분석) 채용", gameTitle: "오버워치 2", position: "코치", employmentType: "정규", level: "PRO", region: "한국", description: "", status: "OPEN", deadline: "2026-09-25", createdAt: "2026-09-07", views: 205 },
  { postingId: "p15", org, title: "2025 시즌 서브 탱커 영입", gameTitle: "오버워치 2", position: "탱커", employmentType: "계약", level: "PRO", region: "한국", description: "", status: "CLOSED", deadline: "2026-07-31", createdAt: "2026-06-20", views: 1502 },
];
