import { useLocale } from "next-intl";
import type { Locale } from "./config";

// 게임 · 포지션 · 티어 · 지역 같은 "값"의 영어 이름 (L-2a, #135)
// 서버 · 필터 · 주소에는 지금처럼 한국어 값("탱커", "다이아몬드")이 오가고, 화면에 보여 줄 때만 바꿉니다.
// 값을 새로 늘리면 여기에도 한 줄 넣어 주세요 — 없으면 한국어 그대로 보여요.
const EN: Record<string, string> = {
  // 게임
  "오버워치 2": "Overwatch 2",
  발로란트: "VALORANT",
  "리그 오브 레전드": "League of Legends",
  배틀그라운드: "PUBG: BATTLEGROUNDS",
  // 포지션 — 오버워치 2
  탱커: "Tank",
  딜러: "DPS",
  힐러: "Support",
  // 포지션 — 발로란트 (게임 안 공식 역할 이름)
  타격대: "Duelist",
  척후대: "Initiator",
  감시자: "Sentinel",
  전략가: "Controller",
  // 포지션 — 리그 오브 레전드
  탑: "Top",
  정글: "Jungle",
  미드: "Mid",
  원딜: "ADC",
  서포터: "Support",
  // 티어
  아이언: "Iron",
  브론즈: "Bronze",
  실버: "Silver",
  골드: "Gold",
  플래티넘: "Platinum",
  에메랄드: "Emerald",
  다이아몬드: "Diamond",
  마스터: "Master",
  그랜드마스터: "Grandmaster",
  챔피언: "Champion",
  초월자: "Ascendant",
  불멸: "Immortal",
  레디언트: "Radiant",
  챌린저: "Challenger",
  // 스태프 직군
  감독: "Head Coach",
  코치: "Coach",
  분석가: "Analyst",
  매니저: "Manager",
  "스트리밍 · 미디어": "Streaming · Media",
  // 스태프 요구 경력
  무관: "Any",
  "1년 이상": "1+ years",
  "3년 이상": "3+ years",
  "프로팀 경험": "Pro team experience",
  무경력: "No experience",
  // 대회 글 상태 (내가 올린 글)
  "비공개 처리됨": "Hidden",
  반려: "Rejected",
  "승인 대기": "Pending review",
  "대회 취소": "Canceled",
  "공개 중": "Live",
  // 내가 공유한 대회 상태
  "확인 중": "In review",
  올라감: "Posted",
  "올리지 않음": "Not posted",
  // 대회 글 배지
  "회원 등록": "Posted by member",
  // 클랜원 모집 — 활동 · 가입 조건
  내전: "In-house matches",
  클랜대전: "Clan wars",
  스크림: "Scrims",
  대회: "Tournaments",
  친목: "Social",
  "디스코드 음성 필수": "Discord voice required",
  성인: "Adults only",
  "주 2회 이상 참여": "2+ times a week",
  // 클랜대전 종류
  매치: "Match",
  "시즌 리그": "Season league",
  // 클랜대전 방식 설명 · 결과 단위 (서버 WarRules 그대로)
  "1세트": "1 game",
  "2세트 선승": "First to 2",
  "3세트 선승": "First to 3",
  "맵 1개": "1 map",
  "맵 3개": "3 maps",
  세트: "Game",
  맵: "Map",
  "탱커 1 · 딜러 2 · 힐러 2, 교체 선수는 2명까지예요.": "1 Tank · 2 Damage · 2 Support, up to 2 substitutes.",
  "역할 상관없이 5명, 교체 선수는 2명까지예요. 역할(타격대·척후대·감시자·전략가)은 참고로만 보여요.": "Any 5 players, up to 2 substitutes. Roles (Duelist · Initiator · Sentinel · Controller) are for reference only.",
  "탑 · 정글 · 미드 · 원딜 · 서포터 1명씩, 교체 선수는 2명까지예요.": "One each of Top · Jungle · Mid · Bot · Support, up to 2 substitutes.",
  // 클랜대전 취소 사유
  "인원 부족": "Not enough players",
  "일정 겹침": "Schedule conflict",
  "서버 · 기술 문제": "Server · technical issue",
  // 구단 소속 리그
  "1부": "Tier 1",
  "2부": "Tier 2",
  // 소속 이력 역할 · 링크 종류
  선수: "Player",
  치지직: "CHZZK",
  웹사이트: "Website",
  // 지역
  한국: "Korea",
  아시아: "Asia",
  북미: "North America",
  유럽: "Europe",
  // 랭크 서버 (#174, lftall-api #187) — players.ts › RANK_SERVER_NAME
  "한국 서버": "Korea server",
  "아시아태평양 서버": "Asia Pacific server",
  "기타 서버": "Other server",
  // 고용 형태
  정규: "Full-time",
  계약: "Contract",
  트라이아웃: "Tryout",
  기타: "Other",
  // 공고 레벨 · 상태
  전체: "All",
  프로: "Pro",
  아마추어: "Amateur",
  마감: "Closed",
  상시모집: "Always open",
  "상시 모집": "Always open",
  "모집 중": "Open",
  // 지원에 필요한 프로필 항목 (공고 상세 "프로필을 먼저 완성해 주세요")
  게임: "Game",
  레벨: "Level",
  지역: "Region",
  포지션: "Position",
  "현재 티어": "Current tier",
  "스태프 직무": "Staff role",
  "스태프 역할": "Staff role on profile",
  "선수 역할": "Player role on profile",
  프로필: "Profile",
  // 목록 정렬
  "마감 임박순": "Closing soon",
  최신순: "Newest",
  인기순: "Popular",
  // 공지 종류
  점검: "Maintenance",
  업데이트: "Update",
  "정책 변경": "Policy",
  이벤트: "Event",
  // 클랜 리그
  "배치 중": "Placement",
  상관없음: "Any",
  // 대전 게시판 경기 방식 줄
  "레이팅 반영": "Rated",
  "상대 구함": "Find opponent",
  "선수 · 대전 경험 없음": "Player · no clan wars",
  // 클랜 ASIA 서버 묶음
  "JP · OCE · 동남아": "JP · OCE · SEA",
  // 신고 사유
  "연락처 외부 유도": "Moving contact off-site",
  "허위 정보": "False information",
  "사칭 의심": "Possible impersonation",
  "욕설·비하": "Abuse · insults",
  "스팸·광고": "Spam · ads",
  "허위 경력": "False career",
  "구단 사칭": "Impersonating a team",
  "허위 구단 정보": "False team info",
  "실체 없는 구단": "Team doesn't exist",
  "허위 모집": "Fake recruiting",
  "클랜 사칭": "Impersonating a clan",
  "부적절한 이미지": "Inappropriate image",
};

/** 값 → 지금 언어 이름. "그랜드마스터 4" 처럼 뒤에 단계 숫자가 붙은 티어도 바꿔요 */
export function labelOf(value: string | null | undefined, locale: Locale): string {
  if (!value) return value ?? "";
  if (locale === "ko") return value;
  const exact = EN[value];
  if (exact) return exact;
  const m = value.match(/^(.+) (\d)$/);
  if (m && EN[m[1]]) return `${EN[m[1]]} ${m[2]}`;
  // 경력 "3년" · "경력 3년" · "3년 이상" → "3 yrs" · "3+ yrs"
  const y = value.match(/^(?:경력 )?(\d+)년( 이상)?$/);
  if (y) return `${y[1]}${y[2] ? "+" : ""} ${y[1] === "1" && !y[2] ? "yr" : "yrs"}`;
  // 경기 방식 "5판 3선승" → "Bo5" · "단판" → "Bo1"
  const bo = value.match(/^(\d+)판 \d+선승$/);
  if (bo) return `Bo${bo[1]}`;
  if (value === "단판") return "Bo1";
  // 대전 게시판 "마스터 리그 3위" · "마스터 리그 · 배치 중" · "선수 · 대전 경험 12전"
  const rk = value.match(/^(.+) 리그 (\d+)위$/);
  if (rk) return `${EN[rk[1]] ?? rk[1]} League #${rk[2]}`;
  const pl = value.match(/^(.+) 리그 · 배치 중$/);
  if (pl) return `${EN[pl[1]] ?? pl[1]} League · Placement`;
  const wx = value.match(/^선수 · 대전 경험 (\d+)전$/);
  if (wx) return `Player · ${wx[1]} clan war${wx[1] === "1" ? "" : "s"}`;
  // 모집 마감 고르기 "7일 뒤" → "In 7 days"
  const dl = value.match(/^(\d+)일 뒤$/);
  if (dl) return `In ${dl[1]} days`;
  // 클랜대전 전적 "18승 7패" → "18W 7L"
  const wl = value.match(/^(\d+)승 (\d+)패$/);
  if (wl) return `${wl[1]}W ${wl[2]}L`;
  // 클랜 리그 "마스터 리그" → "Master League"
  const lg = value.match(/^(.+) 리그$/);
  if (lg) return `${EN[lg[1]] ?? lg[1]} League`;
  // 창단 "2019년" → "2019"
  const yr = value.match(/^(\d{4})년$/);
  if (yr) return yr[1];
  // 소속 이력 기간 "2025.03 – 현재" → "2025.03 – Present"
  if (value.endsWith("현재")) return value.replace(/현재$/, "Present");
  return value;
}

/** 화면에서 쓰는 모양 — const L = useLabel(); L("탱커") → 영어 화면이면 "Tank".
 *  서버 화면 · 클라이언트 화면 둘 다 써요 (async 서버 화면은 getLocale() + labelOf) */
export function useLabel() {
  const locale = useLocale() as Locale;
  return (value: string | null | undefined) => labelOf(value, locale);
}
