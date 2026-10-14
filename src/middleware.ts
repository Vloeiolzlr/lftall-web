import { NextRequest, NextResponse } from "next/server";

// 로그인 · 권한이 필요한 주소를 서버에서 먼저 막습니다.
// 목업 모드(NEXT_PUBLIC_API_BASE_URL 비어 있음)에서는 화면 확인을 위해 통과시킵니다.
//
// 백엔드가 로그인 응답과 함께 쿠키를 내려줘야 합니다:
//   lftall_session  — 세션(httpOnly)
//   lftall_role     — PLAYER | ORG | ADMIN (httpOnly, 서버가 서명 · 검증)
// 쿠키는 화면 분기용일 뿐이고, 실제 권한 확인은 각 API 가 다시 합니다.

const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;

/** 관리자 로그인 · 초대 수락 — 로그인 전에 여는 화면이라 관리자 확인을 건너뜁니다 */
const ADMIN_PUBLIC = ["/admin/login", "/admin/invite"];
/** 로그인해야 들어갈 수 있는 주소 — 아니면 /login?next= 로 */
const NEED_LOGIN = ["/inbox", "/notifications", "/me", "/postings/new", "/clans/war", "/clans/recruit/new"];
/** 모집 글 수정 — /clans/recruit/{id}/edit */
const isRecruitEdit = (p: string) => /^\/clans\/recruit\/[^/]+\/edit\/?$/.test(p);

export function middleware(req: NextRequest) {
  if (MOCK) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  const session = req.cookies.get("lftall_session")?.value;
  const role = req.cookies.get("lftall_role")?.value;

  // 관리자: 관리자가 아니면 주소가 없는 것처럼 404
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (ADMIN_PUBLIC.includes(pathname.replace(/\/$/, ""))) return NextResponse.next();
    if (!session || role !== "ADMIN") return NextResponse.rewrite(new URL("/404", req.url));
    return NextResponse.next();
  }

  if (!session && (isRecruitEdit(pathname) || NEED_LOGIN.some((p) => pathname === p || pathname.startsWith(p + "/")))) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/inbox/:path*", "/notifications", "/me/:path*", "/postings/new", "/clans/war/:path*", "/clans/recruit/new", "/clans/recruit/:id/edit"],
};
