import { NextRequest, NextResponse } from "next/server";
import { EN_PUBLIC, LOCALE_COOKIE, LOCALE_HEADER, isLocale, localePath, splitLocale, type Locale } from "@/i18n/config";

// 1) 화면 언어 (L-1 영어 버전, #133)
//    /en/postings → 같은 화면(/postings)으로 넘기면서 "영어"를 헤더로 알려 줍니다. 한국어 주소는 그대로.
//    EN_PUBLIC 이 켜지면 첫 방문 때 브라우저 언어(없으면 접속 나라)로 한 번 골라 주고, 고른 언어는 쿠키에 기억합니다.
// 2) 로그인 · 권한이 필요한 주소를 서버에서 먼저 막습니다.
//    목업 모드(NEXT_PUBLIC_API_BASE_URL 비어 있음)에서는 화면 확인을 위해 통과시킵니다.
//
// 백엔드가 로그인 응답과 함께 쿠키를 내려줘야 합니다:
//   lftall_session  — 세션(httpOnly)
//   lftall_role     — PLAYER | ORG | ADMIN (httpOnly, 서버가 서명 · 검증)
// 쿠키는 화면 분기용일 뿐이고, 실제 권한 확인은 각 API 가 다시 합니다.

const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;

/** 프록시 비밀 키 (8-6). 서버 .env.prod 의 WEB_PROXY_KEY 와 같은 값. Vercel 환경 변수에만 두고 NEXT_PUBLIC_ 을 붙이지 않습니다 */
const PROXY_KEY = process.env.WEB_PROXY_KEY;

/** 관리자 로그인 · 초대 수락 — 로그인 전에 여는 화면이라 관리자 확인을 건너뜁니다 */
const ADMIN_PUBLIC = ["/admin/login", "/admin/invite"];
/** 로그인해야 들어갈 수 있는 주소 — 아니면 /login?next= 로 */
const NEED_LOGIN = ["/inbox", "/notifications", "/me", "/postings/new", "/clans/war", "/clans/recruit/new"];
/** 모집 글 수정 — /clans/recruit/{id}/edit */
const isRecruitEdit = (p: string) => /^\/clans\/recruit\/[^/]+\/edit\/?$/.test(p);

/** 검색 · 미리보기 봇 — 언어 자동 이동에서 뺍니다 (구글 봇은 미국에서 와서 한국어 화면이 검색에서 빠질 수 있어요) */
const BOT = /bot|crawl|spider|slurp|yeti|daum|bingpreview|facebookexternalhit|embedly|preview|lighthouse/i;

/** /api 요청은 Vercel 을 거쳐 서버로 가서 서버에는 Vercel IP 가 보입니다.
 *  사용자 IP 와 비밀 키를 헤더로 붙여서, 서버가 로그인 · 관리자 처리 기록에 실제 IP 를 남기게 합니다 (8-6).
 *  브라우저가 보낸 같은 이름의 헤더는 먼저 지웁니다. */
function withClientIp(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.delete("x-lftall-proxy-key");
  headers.delete("x-lftall-client-ip");
  const ip = req.ip ?? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (PROXY_KEY && ip) {
    headers.set("x-lftall-proxy-key", PROXY_KEY);
    headers.set("x-lftall-client-ip", ip);
  }
  return NextResponse.next({ request: { headers } });
}

/** 처음 온 사람의 언어 — 브라우저 언어 1순위가 한국어면 한국어, 다른 언어면 영어. 브라우저 언어가 없으면 접속 나라 */
function guessLocale(req: NextRequest): Locale {
  const first = req.headers
    .get("accept-language")
    ?.split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: tag.toLowerCase(), q: q ? Number(q) : 1 };
    })
    .filter((l) => l.tag && l.tag !== "*" && l.q > 0)
    .sort((a, b) => b.q - a.q)[0]?.tag;
  if (first) return first.startsWith("ko") ? "ko" : "en";
  const country = req.geo?.country;
  return !country || country === "KR" ? "ko" : "en";
}

/** 화면에 언어를 알려 주며 통과 — 영어는 /en 을 뗀 같은 화면으로 넘깁니다 */
function render(req: NextRequest, locale: Locale, path: string) {
  const headers = new Headers(req.headers);
  headers.set(LOCALE_HEADER, locale); // 브라우저가 보낸 같은 이름 헤더는 덮어씁니다
  if (locale === "ko") return NextResponse.next({ request: { headers } });
  const url = req.nextUrl.clone();
  url.pathname = path;
  const res = NextResponse.rewrite(url, { request: { headers } });
  // 공개 전(L-2 전)에는 영어 화면을 검색에 내보내지 않아요
  if (!EN_PUBLIC) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) return MOCK ? NextResponse.next() : withClientIp(req);

  const { locale, path } = splitLocale(pathname);
  // 관리자 · 서버 주소에는 영어판이 없어요
  if (locale !== "ko" && /^\/(admin|api|oauth2)(\/|$)/.test(path)) return NextResponse.rewrite(new URL("/404", req.url));

  // 언어 자동 선택 — 공개 후, 사람이 화면을 열 때만
  if (EN_PUBLIC && req.method === "GET" && !BOT.test(req.headers.get("user-agent") ?? "") && !path.startsWith("/admin")) {
    const saved = req.cookies.get(LOCALE_COOKIE)?.value;
    const want = isLocale(saved) ? saved : guessLocale(req);
    if (want !== locale) {
      const res = NextResponse.redirect(new URL(localePath(path, want) + search, req.url));
      if (!isLocale(saved)) res.cookies.set(LOCALE_COOKIE, want, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
      return res;
    }
    if (!isLocale(saved)) {
      const res = render(req, locale, path);
      res.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
      return res;
    }
  }

  if (!MOCK) {
    const session = req.cookies.get("lftall_session")?.value;
    const role = req.cookies.get("lftall_role")?.value;

    // 관리자: 관리자가 아니면 주소가 없는 것처럼 404
    if (path === "/admin" || path.startsWith("/admin/")) {
      if (ADMIN_PUBLIC.includes(path.replace(/\/$/, ""))) return render(req, "ko", path);
      if (!session || role !== "ADMIN") return NextResponse.rewrite(new URL("/404", req.url));
      return render(req, "ko", path);
    }

    if (!session && (isRecruitEdit(path) || NEED_LOGIN.some((p) => path === p || path.startsWith(p + "/")))) {
      const url = new URL(localePath("/login", locale), req.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
  }
  return render(req, locale, path);
}

export const config = {
  // 모든 화면 주소 — Next 내부 파일(_next)과 점이 들어간 파일(이미지 · sitemap.xml · robots.txt · llms.txt)은 빼요
  matcher: ["/((?!_next/|.*\\..*).*)"],
};
