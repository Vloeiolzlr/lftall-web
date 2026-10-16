// 배너 관리 — 슬롯 정의 · 데이터 형태 · 목업
// 실서비스: GET /api/admin/banners → { hero: Banner[], band: Banner[], list: Banner[] } (배열 순서 = 노출 순서)
// 사용자 화면(홈·공고 목록)은 GET /api/banners?slot= 로 "노출 중"만 받습니다.
// start · end 는 한국 날짜 "YYYY-MM-DD", updated 는 ISO UTC (lftall-api #49)
// mobileImageUrl = 640px 미만용 3:1 이미지, "" = 없음 — 띠 · 목록만, 히어로에 넣으면 서버가 400 (lftall-api #78)

export type BannerSlotId = "hero" | "band" | "list";

export interface BannerSlot {
  id: BannerSlotId;
  label: string;
  ratio: string; // CSS aspect-ratio
  size: string;
  limit: number;
  note: string;
  /** 목록 썸네일 안 비율 틀 크기 */
  thumb: [number, number];
  /** 모바일 이미지 권장 크기 — 있으면 모바일 이미지 칸을 보여 줌 (띠 · 목록, 3:1) */
  mobileSize?: string;
}

export const BANNER_SLOTS: BannerSlot[] = [
  { id: "hero", label: "홈 히어로", ratio: "4 / 3", size: "1200×900 권장", limit: 6, note: "홈 첫 화면 오른쪽 슬라이드 · 5초마다 넘어감", thumb: [40, 30] },
  { id: "band", label: "홈 띠 배너", ratio: "20 / 3", size: "1800×270 권장", limit: 5, note: "히어로 아래 가로 띠 · 6초마다 넘어감", thumb: [56, 10], mobileSize: "900×300 권장" },
  { id: "list", label: "공고 목록", ratio: "20 / 3", size: "1800×270 권장", limit: 3, note: "공고 목록 5번째 줄 아래 · 새로고침마다 하나씩", thumb: [56, 10], mobileSize: "900×300 권장" },
];

export interface AdminBanner {
  bannerId: string;
  name: string;
  imageUrl: string; // 비어 있으면 저장 불가
  mobileImageUrl: string; // "" = 없음 (띠 · 목록만, 640px 미만에서 사용)
  alt: string;
  href: string; // "" | "https://…" | "/…"
  newTab: boolean;
  start: string; // YYYY-MM-DD, "" = 즉시
  end: string; // YYYY-MM-DD, "" = 계속
  on: boolean;
  /** 마지막 저장 시각 (ISO UTC). 저장 전 새 배너는 "" */
  updated: string;
  isNew?: boolean;
}

export type BannerMap = Record<BannerSlotId, AdminBanner[]>;
export type BannerState = "노출 중" | "예약" | "종료" | "꺼짐";

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const dot = (iso: string) => iso.replaceAll("-", ".");

export function bannerState(b: AdminBanner, today = todayIso()): BannerState {
  if (!b.on) return "꺼짐";
  if (b.start && b.start > today) return "예약";
  if (b.end && b.end < today) return "종료";
  return "노출 중";
}

export const bannerPeriod = (b: AdminBanner) => `${b.start ? dot(b.start) : "즉시"} → ${b.end ? dot(b.end) : "계속"}`;

export function scheduleNote(b: AdminBanner) {
  const st = bannerState(b);
  if (st === "꺼짐") return "노출이 꺼져 있어 화면에 나오지 않습니다.";
  if (st === "예약") return `${dot(b.start)}부터 노출됩니다.`;
  if (st === "종료") return `${dot(b.end)}에 노출이 끝났습니다. 종료일을 늘리거나 삭제하세요.`;
  return b.end ? `지금 노출 중 · ${dot(b.end)} 까지 노출되고 다음 날 0시에 내려갑니다.` : "지금 노출 중 · 종료일 없이 계속 노출됩니다.";
}

export const hrefValid = (h: string) => !h.trim() || /^https:\/\//.test(h.trim()) || h.trim().startsWith("/");

const B = (bannerId: string, name: string, imageUrl: string, alt: string, href: string, newTab: boolean, start: string, end: string, on: boolean, updated: string): AdminBanner => ({
  bannerId, name, imageUrl, mobileImageUrl: "", alt, href, newTab, start, end, on, updated,
});

export const mockBanners: BannerMap = {
  hero: [
    B("b1", "OWCS 시즌 3 키비주얼", "/banners/owcs_s3_kv.jpg", "OWCS Korea 2026 시즌 3 개막 — 10월 20일", "https://owcs.kr", true, "2026-10-04", "2026-10-20", true, "2026-10-04T07:02:00Z"),
    B("b2", "T1 트라이아웃 모집", "/banners/t1_tryout.jpg", "T1 오버워치 로스터 트라이아웃 지원 받는 중", "/postings/p1", false, "2026-09-28", "2026-10-20", true, "2026-09-28T01:15:00Z"),
    B("b3", "발로란트 아마추어 컵", "/banners/valo_cup.png", "LFTALL 발로란트 아마추어 컵 참가 팀 모집", "/postings?game=발로란트", false, "2026-10-10", "2026-10-31", true, "2026-10-03T09:40:00Z"),
    B("b4", "서비스 오픈 안내", "/banners/lftall_open.jpg", "LFTALL 정식 오픈", "", false, "2026-09-01", "2026-09-30", true, "2026-09-01T00:00:00Z"),
  ],
  band: [
    B("b5", "프로필 완성 캠페인", "/banners/profile_band.jpg", "프로필을 완성하고 구단 제안을 받아 보세요", "/me/profile", false, "2026-10-01", "", true, "2026-10-01T00:30:00Z"),
    B("b6", "파트너 — 게이밍 기어", "/banners/gear_band.jpg", "파트너 게이밍 기어 10% 할인", "https://example.com", true, "2026-10-01", "2026-10-15", false, "2026-10-02T02:12:00Z"),
  ],
  list: [B("b7", "구단 인증 안내", "/banners/verify_band.jpg", "인증 구단이 되면 공고에 배지가 붙어요", "/me/org/edit", false, "2026-09-20", "", true, "2026-09-20T05:00:00Z")],
};
