import createNextIntlPlugin from "next-intl/plugin";

// 화면 언어 (L-1 영어 버전, #133) — src/i18n/request.ts 를 찾아 씁니다
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */

// 서버 주소 (예: http://localhost:8080). 비어 있으면 목업 모드라 넘길 곳이 없어요.
const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const nextConfig = {
  reactStrictMode: true,
  // 다른 화면으로 갔다 돌아올 때 30초 동안 예전 화면을 다시 쓰던 캐시를 끕니다 (Next 14.2 기본값 30초).
  // 공고 · 프로필을 고친 뒤 새로고침 없이 바로 바뀐 내용이 보입니다. 뒤로 가기는 그대로 빠릅니다.
  experimental: {
    staleTimes: { dynamic: 0 },
    // 서버를 한국 시간으로 맞추는 src/instrumentation.ts 를 켭니다 (#208, Next 14 는 이 옵션이 필요)
    instrumentationHook: true,
  },
  // 화면(3000)으로 온 /api · /oauth2 요청을 서버로 넘깁니다.
  // 브라우저 입장에서는 같은 주소라 로그인 쿠키가 그대로 오가고, CORS 설정도 필요 없어요.
  // 검색에 안 걸리게 할 화면 (8-7 SEO, #54) — 로그인 · 가입 · 내 정보 · 글쓰기 · 수정 · 대전 · 게시판 · 관리자
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      "/login", "/signup", "/forgot", "/reset",
      "/me/:path*", "/inbox/:path*", "/notifications/:path*",
      "/postings/new", "/postings/:id/edit",
      "/clans/recruit/new", "/clans/recruit/:id/edit",
      "/clans/war/:path*", "/clans/board/:path*",
      "/admin/:path*",
    ]
      // 영어 주소(/en/...)도 같은 화면은 검색에서 빼요 (L-1 #133). 관리자는 영어판이 없어요
      .flatMap((source) => (source.startsWith("/admin") ? [source] : [source, `/en${source}`]))
      .map((source) => ({ source, headers: noindex }));
  },
  async rewrites() {
    if (!API) return [];
    return [
      { source: "/api/:path*", destination: `${API}/api/:path*` },
      { source: "/oauth2/:path*", destination: `${API}/oauth2/:path*` },
    ];
  },
};

export default withNextIntl(nextConfig);
