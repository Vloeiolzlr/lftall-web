// 화면 언어 설정 (L-1 영어 버전, #133)
// 한국어는 지금 주소 그대로(/postings), 영어는 /en 을 앞에 붙입니다(/en/postings).
// 화면 파일은 한 벌이고, middleware 가 /en/... 을 같은 화면으로 넘기면서 언어를 헤더로 알려 줍니다.

export const LOCALES = ["ko", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ko";

/** middleware → 화면으로 언어를 넘기는 요청 헤더 (브라우저가 보낸 같은 이름 헤더는 middleware 가 지웁니다) */
export const LOCALE_HEADER = "x-lftall-locale";
/** 사용자가 고른 언어를 기억하는 쿠키 */
export const LOCALE_COOKIE = "lftall_locale";

/** 영어 화면을 밖에 내보낼지 — 공개 화면 번역(L-2)이 끝나서 true (L-2b #137).
 *  false 동안: 언어 버튼 · 첫 방문 자동 이동 없음, /en 은 검색 제외(noindex), hreflang · sitemap 에 안 넣음.
 *  /en 주소를 직접 치면 열리기는 해요 (확인용). */
export const EN_PUBLIC = true;

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** "/en/postings" → { locale: "en", path: "/postings" } · "/postings" → { locale: "ko", path: "/postings" } */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const m = pathname.match(/^\/(en)(\/.*)?$/);
  if (m) return { locale: m[1] as Locale, path: m[2] || "/" };
  return { locale: DEFAULT_LOCALE, path: pathname };
}

/** 언어에 맞는 주소 — ("/postings", "en") → "/en/postings" · 한국어는 그대로. 바깥 주소 · #앵커는 건드리지 않아요 */
export function localePath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === "/en" || path.startsWith("/en/") || path.startsWith("/en?")) return path;
  // 관리자 · 서버로 넘기는 주소는 언어를 붙이지 않아요
  if (/^\/(admin|api|oauth2)(\/|\?|$)/.test(path)) return path;
  return path === "/" ? "/en" : `/en${path}`;
}
