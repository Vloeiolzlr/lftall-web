import { GameTitle } from "./types";

// 홈 배너 — 운영자가 이미지를 교체하는 자리입니다.
// 서버 모드: GET /api/banners?slot=hero|band|list (관리자 › 배너 관리에서 노출 중인 것) — api.ts › getBanners().
// 아래 HERO_SLIDES · BAND_BANNERS · LIST_BANNER 는 목업 모드와, 서버에 노출 중인 배너가 하나도 없을 때 쓰는 기본 배너예요.
// src 가 비어 있으면 자리 표시가 보입니다.
/**
 * src = 다크 모드 이미지, srcLight = 라이트 모드 이미지 (없으면 src 를 둘 다에), newTab = 새 창으로 열기
 * mobileSrc · mobileSrcLight = 640px 미만에서 쓰는 3:1 이미지 (띠 · 목록 배너만, 7-15-6). 없으면 PC 이미지를 잘리지 않게 줄여서
 */
export type Banner = { src?: string; srcLight?: string; mobileSrc?: string; mobileSrcLight?: string; alt: string; href?: string; newTab?: boolean; placeholder: string };

/** GET /api/banners 한 건 (lftall-api #49 PublicBanner · #78 mobileImageUrl, "" = 없음) */
export type PublicBanner = { bannerId: string; imageUrl: string; mobileImageUrl: string; alt: string; href: string; newTab: boolean };
export const toBanner = (b: PublicBanner): Banner => ({
  src: b.imageUrl,
  mobileSrc: b.mobileImageUrl || undefined,
  alt: b.alt,
  href: b.href || undefined,
  newTab: b.newTab,
  placeholder: b.alt,
});

// 이미지: public/banners/ (4:3 1200×900 · 띠 1800×270 · 모바일 3:1 900×300 `-m` · `-m-light`)
export const HERO_SLIDES: Banner[] = [
  { src: "/banners/hero-1.png", srcLight: "/banners/hero-1-light.png", alt: "LFTALL — 팀을 찾는 선수와 선수를 찾는 팀이 만나는 곳", placeholder: "슬라이드 1 — LFTALL 소개" },
  { src: "/banners/hero-2.png", srcLight: "/banners/hero-2-light.png", alt: "선수 — 프로필 하나가 곧 이력서", href: "/me/profile", placeholder: "슬라이드 2 — 선수" },
  { src: "/banners/hero-3.png", srcLight: "/banners/hero-3-light.png", alt: "구단 — 게임·포지션·티어로 딱 맞는 선수를", href: "/postings/new", placeholder: "슬라이드 3 — 구단" },
  { src: "/banners/hero-4.png", srcLight: "/banners/hero-4-light.png", alt: "클랜 — 클랜대전으로 실력을 겨뤄요", href: "/clans", placeholder: "슬라이드 4 — 클랜" },
];

export const BAND_BANNERS: Banner[] = [
  {
    src: "/banners/band-sponsor.png",
    srcLight: "/banners/band-sponsor-light.png",
    mobileSrc: "/banners/band-sponsor-m.png",
    mobileSrcLight: "/banners/band-sponsor-m-light.png",
    alt: "스폰서 모집 — lftallcontact@gmail.com",
    placeholder: "띠 배너 — 스폰서 모집",
  },
];

// 공고 목록 중간 배너 — LIST_BANNER_AFTER 번째 공고 뒤. 결과가 그보다 적으면 맨 끝에 붙습니다.
export const LIST_BANNER: Banner = {
  src: "/banners/list-sponsor.png",
  srcLight: "/banners/list-sponsor-light.png",
  mobileSrc: "/banners/list-sponsor-m.png",
  mobileSrcLight: "/banners/list-sponsor-m-light.png",
  alt: "스폰서 모집 — lftallcontact@gmail.com",
 
  placeholder: "목록 배너 — 스폰서 모집 (1200×200, 6:1)",
};
export const LIST_BANNER_AFTER = 5;

export type BannerSlot = "hero" | "band" | "list";
/** 슬롯별 기본 배너 — 목업 모드 · 서버에 노출 중인 배너가 없을 때 */
export const DEFAULT_BANNERS: Record<BannerSlot, Banner[]> = { hero: HERO_SLIDES, band: BAND_BANNERS, list: [LIST_BANNER] };

// 게임별 카드. 로고 PNG 에 흰 배경이 있어 카드 상단은 라이트·다크 공통 흰 바탕입니다.
// logoInset: 로고 비율이 제각각이라 여백으로 시각 크기를 맞춥니다.
// comingSoon: 로고만 노출하고 포지션·링크는 막습니다. 오픈 시 game 을 지정하고 comingSoon 을 지우세요.
export type GameTile = {
  name: string;
  abbr: string;
  logo: string;
  logoInset: string;
  game?: GameTitle;
  comingSoon?: boolean;
};

export const GAME_TILES: GameTile[] = [
  { name: "리그 오브 레전드", abbr: "LoL", logo: "/games/lol.png", logoInset: "18% 20%", game: "리그 오브 레전드" },
  { name: "발로란트", abbr: "VAL", logo: "/games/valorant.svg", logoInset: "10% 16%", game: "발로란트" },
  { name: "오버워치 2", abbr: "OW2", logo: "/games/ow2.png", logoInset: "14% 22%", game: "오버워치 2" },
  { name: "배틀그라운드", abbr: "PUBG", logo: "/games/pubg.png", logoInset: "2% 6%", comingSoon: true },
];

// 히어로 하단 게임 칩 순서 (LoL → 발로란트 → 오버워치 2)
export const HERO_GAMES: GameTitle[] = ["리그 오브 레전드", "발로란트", "오버워치 2"];

// accent 글로우 — Tailwind 클래스로 표현할 수 없어 style 로 넣습니다.
export const glow = (a: string, b: string) => ({
  background: `radial-gradient(${a}, color-mix(in srgb, var(--accent-fill) 22%, transparent), transparent 70%), radial-gradient(${b}, color-mix(in srgb, var(--accent-fill) 14%, transparent), transparent 70%)`,
});

export const ACCENT_CTA_SHADOW =
  "0 0 0 1px var(--accent-fill), 0 8px 28px color-mix(in srgb, var(--accent-fill) 35%, transparent)";
