"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { Logo } from "./Logo";
import { UserMenu } from "./UserMenu";
import { NotificationBell } from "./notifications/NotificationBell";
import { readSession, useSessionUser } from "@/lib/session";
import { getInboxCount, getMyClanRole, USE_MOCK } from "@/lib/api";
import { setCount, useCount } from "@/lib/counts";

const BASE_NAV = [
  { href: "/postings", label: "공고" },
  { href: "/players", label: "선수 찾기" },
  { href: "/orgs", label: "구단 찾기" },
];

type MenuItem = { href: string; label: string; sub: string; exact?: boolean; badge?: number; login?: boolean; also?: string[]; group?: string };

// 클랜 쪽 화면은 "클랜 ▾" 하나로 묶습니다 — 신청함도 여기 (대전 · 용병 · 가입 신청이 모이는 곳)
// 그냥 클랜원은 관리 화면 대신 "내 클랜"(클랜 페이지 · 탈퇴) — 클랜장 · 운영진 · 클랜 없음은 "내 클랜 관리"
const clanMenu = (pending: number, member: boolean): MenuItem[] => [
  { href: "/clans", label: "클랜 둘러보기", sub: "찾기 · 랭킹 · 클랜원 모집", exact: true, also: ["/clans/ranking", "/clans/recruit"], group: "둘러보기" },
  { href: "/clans/board", group: "내 활동", label: "대전 게시판", sub: "대전 · 승강전 신청 · 용병 구하기" },
  { href: "/clans/war", label: "클랜대전", sub: "잡힌 경기 · 결과 입력 · 레이팅" },
  { href: "/inbox", label: "신청함", sub: "받은 · 보낸 신청 수락 · 거절", badge: pending, login: true },
  member
    ? { href: "/clans/me", label: "내 클랜", sub: "클랜 정보 · 탈퇴", login: true }
    : { href: "/me/clan", label: "내 클랜 관리", sub: "클랜장 · 운영진", login: true },
];
// 구단으로 로그인하면 "구단 ▾" 이 생깁니다
const ORG_MENU: MenuItem[] = [
  { href: "/me/org", label: "구단 관리", sub: "내 공고 · 지원자", exact: true },
  { href: "/postings/new", label: "공고 등록", sub: "선수 · 스태프 모집" },
  { href: "/me/org/edit", label: "구단 정보 수정", sub: "소개 · 로고 · 인증" },
  // /orgs/me 는 화면(orgs/[id]/page.tsx)이 내 구단 주소로 보내 줍니다 (목업은 o1)
  { href: "/orgs/me", label: "구단 페이지 보기", sub: "다른 사람에게 보이는 화면" },
];
const isOn = (pathname: string, href: string, exact?: boolean, also: string[] = []) =>
  pathname === href || (!exact && pathname.startsWith(`${href}/`)) || also.some((a) => pathname === a || pathname.startsWith(`${a}/`));

function DropMenu({ label, items, pathname, dot }: { label: string; items: MenuItem[]; pathname: string; dot?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const active = items.some((m) => isOn(pathname, m.href, m.exact, m.also)) && !pathname.startsWith("/me/clan/new");

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`relative inline-flex items-center gap-1 text-[15px] transition-colors duration-200 ease-lfall ${active ? "font-semibold text-accent" : "font-medium text-dim hover:text-ink"}`}
      >
        {label}
        {dot && <span aria-label="새 신청" className="h-[7px] w-[7px] rounded-full bg-accent-fill" />}
        <span aria-hidden className={`text-[13px] transition-transform duration-200 ease-lfall ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute -left-3 top-[calc(100%+14px)] z-30 w-[256px] origin-top-left rounded-card border border-hair bg-bg p-1.5 shadow-[0_16px_40px_rgba(16,16,16,.16)]"
          style={{ animation: "lf-menu .18s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          {items.map((m, i) => {
            const on = isOn(pathname, m.href, m.exact, m.also);
            const head = m.group && m.group !== items[i - 1]?.group;
            return (
              <div key={m.href}>
                {head && (
                  <>
                    {i > 0 && <div className="mx-1 my-1.5 h-px bg-[var(--border)]" />}
                    <div className="px-2.5 pb-1 pt-1.5 text-[13px] font-bold text-dim">{m.group}</div>
                  </>
                )}
              <Link
                href={m.href}
                role="menuitem"
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 rounded-control px-2.5 py-[9px] transition-colors duration-200 ease-lfall hover:bg-surface-2 ${on ? "bg-accent-soft" : ""}`}
              >
                <span className={`text-[15px] font-bold ${on ? "text-accent" : "text-ink"}`}>{m.label}</span>
                <span className="row-span-2">
                  {!!m.badge && (
                    <span className="tabular min-w-5 rounded-full bg-accent-fill px-1.5 py-px text-center text-[13px] font-extrabold text-accent-fill-ink">{m.badge}</span>
                  )}
                </span>
                <span className="text-[13px] text-dim">{m.sub}</span>
              </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const pathname = usePathname() ?? "/";
  const { user, ready } = useSessionUser();
  // 로그인 후 지금 보던 화면으로 돌아오게 — 로그인·가입 화면 자체는 넘기지 않습니다
  const next = pathname.startsWith("/login") || pathname.startsWith("/signup") ? "" : `?next=${encodeURIComponent(pathname)}`;
  // 답을 기다리는 받은 신청 수 — 신청함에서 처리하면 바로 줄어요
  const pending = useCount("inbox");
  const n = user ? pending : 0;
  // 서버 모드: 로그인 상태에서 화면을 옮길 때마다 받은 신청 수를 다시 받아요 (실패하면 그대로)
  const loggedIn = !!user;
  useEffect(() => {
    if (USE_MOCK || !loggedIn) return;
    let live = true;
    getInboxCount(readSession()?.accessToken ?? null)
      .then((c) => live && setCount("inbox", c))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [loggedIn, pathname]);
  const isOrg = user?.role === "ORG";
  // 내 클랜 역할 — 로그인한 선수만 묻습니다 (목업은 LEADER)
  const [clanRole, setClanRole] = useState<"LEADER" | "STAFF" | "MEMBER" | null>(null);
  const isPlayer = user?.role === "PLAYER";
  useEffect(() => {
    if (!isPlayer) return setClanRole(null);
    let live = true;
    getMyClanRole(readSession()?.accessToken ?? null).then((r) => live && setClanRole(r));
    return () => {
      live = false;
    };
  }, [isPlayer]);
  const clanItems = clanMenu(n, clanRole === "MEMBER").filter((m) => !m.login || user);

  return (
    <header className="sticky top-0 z-10 border-b border-hair bg-bg">
      {/* 본문과 같은 1280px 폭 안에 로고·메뉴를 둡니다 */}
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-6 py-4">
        {/* data-site-logo: 홈 인트로가 끝날 때 로고가 날아와 앉는 자리 */}
        <Link href="/" data-site-logo className="flex items-center no-underline" aria-label="LFTALL 홈">
          <Logo size={20} />
        </Link>

        <nav className="flex items-center gap-5">
          {BASE_NAV.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className={`text-[15px] transition-colors duration-200 ease-lfall ${
                isOn(pathname, m.href) && !pathname.startsWith("/postings/new") ? "font-semibold text-accent" : "font-medium text-dim hover:text-ink"
              }`}
            >
              {m.label}
            </Link>
          ))}
          {isOrg && <DropMenu label="구단" items={ORG_MENU} pathname={pathname} />}
          <DropMenu label="클랜" items={clanItems} pathname={pathname} dot={n > 0} />
          {/* 알림 — 로그인했을 때만 */}
          {user && <NotificationBell />}
          <ThemeToggle />
          {/* 세션 확인 전에는 자리만 잡아 깜빡임을 줄입니다 */}
          {!ready ? (
            <span aria-hidden className="block h-10 w-[84px]" />
          ) : user ? (
            <UserMenu user={user} />
          ) : (
            <Link
              href={`/login${next}`}
              className="inline-flex h-9 items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-semibold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            >
              로그인
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
