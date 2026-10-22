import type { OrgListItem } from "./api";

// GET /api/orgs 목업 — 인증 · 미인증, 프로 · 아마추어, 여러 게임이 섞이게
export const mockOrgList: OrgListItem[] = [
  { orgId: "o1", name: "T1 Overwatch", region: "한국", gameTitles: ["오버워치 2"], verified: true, level: "PRO", openPostings: 4 },
  { orgId: "o2", name: "Gen.G Esports", region: "한국", gameTitles: ["발로란트", "리그 오브 레전드"], verified: true, level: "PRO", openPostings: 3 },
  { orgId: "o3", name: "Crazy Raccoon", region: "아시아", gameTitles: ["오버워치 2", "발로란트"], verified: true, level: "PRO", openPostings: 2 },
  { orgId: "o4", name: "한양대 e스포츠", region: "한국", gameTitles: ["리그 오브 레전드"], verified: false, level: "AMATEUR", openPostings: 2 },
  { orgId: "o5", name: "Team Falcons", region: "아시아", gameTitles: ["오버워치 2"], verified: true, level: "PRO", openPostings: 1 },
  { orgId: "o6", name: "블루윙즈 게이밍", region: "한국", gameTitles: ["발로란트"], verified: false, level: "AMATEUR", openPostings: 1 },
  { orgId: "o7", name: "NA Rising", region: "북미", gameTitles: ["오버워치 2"], verified: false, level: "AMATEUR", openPostings: 0 },
  { orgId: "mo1", name: "Nova Esports", region: "한국", gameTitles: ["발로란트"], verified: false, level: "AMATEUR", openPostings: 1, managed: true },
  { orgId: "o8", name: "Nordic Wolves", region: "유럽", gameTitles: ["리그 오브 레전드", "발로란트"], verified: false, level: "PRO", openPostings: 0 },
];
