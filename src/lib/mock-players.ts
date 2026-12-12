import { PlayerSummary } from "./types";

// GET /api/players 목업. 실제 데이터 연동 후 교체하세요.
export const mockPlayers: PlayerSummary[] = [
  { playerId: "pl-204", nickname: "Haewol", kind: "PLAYER", level: "PRO", gameTitle: "오버워치 2", position: "탱커", tier: "그랜드마스터", region: "한국", career: "3년", picks: "라인하르트 · 시그마 · 자리야", openToOffers: true },
  { playerId: "pl-118", nickname: "Sunbi", kind: "PLAYER", level: "PRO", gameTitle: "오버워치 2", position: "힐러", tier: "마스터", region: "한국", career: "2년", picks: "아나 · 키리코 · 바티스트", openToOffers: true },
  { playerId: "pl-233", nickname: "Ondal", kind: "PLAYER", level: "AMATEUR", gameTitle: "오버워치 2", position: "딜러", tier: "다이아몬드", region: "한국", career: "1년", picks: "트레이서 · 소전 · 애쉬", openToOffers: false },
  { playerId: "pl-341", nickname: "Miroo", kind: "PLAYER", level: "PRO", gameTitle: "발로란트", position: "타격대", tier: "불멸", rankPoints: 245, rankServer: "AP", region: "한국", career: "2년", picks: "제트 · 레이나 · 요루", openToOffers: true },
  { playerId: "pl-352", nickname: "Cheon", kind: "PLAYER", level: "AMATEUR", gameTitle: "발로란트", position: "감시자", subPositions: "전략가 · 척후대", tier: "초월자", region: "한국", career: "1년", picks: "킬조이 · 사이퍼 · 체임버", openToOffers: true },
  { playerId: "pl-360", nickname: "Naru", kind: "PLAYER", level: "AMATEUR", gameTitle: "발로란트", position: "전략가", tier: "다이아몬드", region: "한국", career: "무경력", openToOffers: false },
  { playerId: "pl-412", nickname: "Baram", kind: "PLAYER", level: "PRO", gameTitle: "리그 오브 레전드", position: "정글", tier: "챌린저", rankPoints: 1320, rankServer: "KR", region: "한국", career: "4년", picks: "비에고 · 자르반 4세 · 세주아니", openToOffers: true },
  { playerId: "pl-428", nickname: "Yeoul", kind: "PLAYER", level: "AMATEUR", gameTitle: "리그 오브 레전드", position: "미드", subPositions: "탑", tier: "마스터", rankServer: "OTHER", region: "한국", career: "1년", picks: "아리 · 아지르 · 오리아나", openToOffers: true },
  { playerId: "pl-436", nickname: "Solmae", kind: "PLAYER", level: "AMATEUR", gameTitle: "리그 오브 레전드", position: "서포터", tier: "다이아몬드", region: "한국", career: "2년", picks: "쓰레쉬 · 레오나 · 노틸러스", openToOffers: false },
  // 운영자가 대신 등록한 선수 (lftall-api #126) — 목록엔 배지 없음, 상세는 admin-managed.ts › mockManagedPlayers
  { playerId: "pl-601", nickname: "Saebyeok", kind: "PLAYER", level: "AMATEUR", gameTitle: "발로란트", position: "척후대", tier: "레디언트", rankPoints: 812, rankServer: "KR", region: "한국", career: "1년", picks: "소바 · 페이드 · 게코", openToOffers: true, managed: true },
  { playerId: "st-021", nickname: "Gyeoul", kind: "STAFF", level: "PRO", gameTitle: "오버워치 2", position: "분석가", tier: "경력 3년", region: "한국", career: "3년", picks: "OWCS 밴픽 · 상대 조합 분석", openToOffers: true },
  { playerId: "st-034", nickname: "Doha", kind: "STAFF", level: "PRO", gameTitle: "발로란트", position: "코치", tier: "경력 5년", region: "한국", career: "5년", picks: "맵 컨트롤 · 신인 육성", openToOffers: true },
  { playerId: "st-047", nickname: "Han", kind: "STAFF", level: "AMATEUR", gameTitle: "리그 오브 레전드", position: "매니저", tier: "경력 1년", region: "한국", career: "1년", picks: "일정 · 숙소 · 대회 접수 운영", openToOffers: false },
  // 해외 — 지역 필터(아시아 · 북미 · 유럽) 확인용
  { playerId: "pl-501", nickname: "Yukimura", kind: "PLAYER", level: "PRO", gameTitle: "오버워치 2", position: "힐러", tier: "마스터", region: "아시아", career: "2년", picks: "아나 · 키리코 · 바티스트", openToOffers: true },
  { playerId: "pl-502", nickname: "Kaito", kind: "PLAYER", level: "PRO", gameTitle: "발로란트", position: "타격대", tier: "불멸", region: "아시아", career: "2년", picks: "제트 · 레이나 · 요루", openToOffers: true },
  { playerId: "pl-511", nickname: "Ryder", kind: "PLAYER", level: "AMATEUR", gameTitle: "오버워치 2", position: "딜러", tier: "다이아몬드", region: "북미", career: "1년", picks: "트레이서 · 소전 · 애쉬", openToOffers: false },
  { playerId: "pl-512", nickname: "JuneLee", kind: "PLAYER", level: "AMATEUR", gameTitle: "리그 오브 레전드", position: "미드", tier: "마스터", region: "북미", career: "1년", picks: "아리 · 아지르 · 오리아나", openToOffers: true },
  { playerId: "pl-521", nickname: "Lindqvist", kind: "PLAYER", level: "PRO", gameTitle: "오버워치 2", position: "탱커", tier: "그랜드마스터", region: "유럽", career: "3년", picks: "라인하르트 · 시그마 · 자리야", openToOffers: true },
  { playerId: "pl-522", nickname: "Mathis", kind: "PLAYER", level: "AMATEUR", gameTitle: "발로란트", position: "감시자", tier: "초월자", region: "유럽", career: "1년", picks: "킬조이 · 사이퍼 · 체임버", openToOffers: true },
];
