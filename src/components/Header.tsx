"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { Logo } from "./Logo";
import { UserMenu } from "./UserMenu";
import { NotificationBell } from "./notifications/NotificationBell";
import { readSession, useSessionUser } from "@/lib/session";
import { getInboxCount, getMyClanRole, USE_MOCK } from "@/lib/api";
import { setCount, useCount } from "@/lib/counts";

// 메뉴 이름은 번역 파일(messages/*.json 의 "header")에서 가져옵니다 (L-1 영어 버전, #133)
type T = ReturnType<typeof useTranslations<"header">>;

const baseNav = (t: T) => [
  { href: "/postings", label: t("postings") },
  { href: "/players", label: t("players") },
  { href: "/orgs", label: t("orgs") },
  // 대회 게시판 (#122)
  { href: "/tournaments", label: t("tournaments") },
];

type MenuItem = { href: string; label: string; sub?: string; exact?: boolean; badge?: number; login?: boolean; also?: string[]; group?: string };

// 클랜 쪽 화면은 "클랜 ▾" 하나로 묶습니다 — 신청함도 여기 (대전 · 용병 · 가입 신청이 모이는 곳)
// 그냥 클랜원은 관리 화면 대신 "내 클랜"(클랜 페이지 · 탈퇴) — 클랜장 · 운영진 · 클랜 없음은 "내 클랜 관리"
const clanMenu = (t: T, pending: number, member: boolean): MenuItem[] => [
  { href: "/clans", label: t("clanBrowse"), sub: t("clanBrowseSub"), exact: true, also: ["/clans/ranking", "/clans/recruit"], group: t("groupBrowse") },
  { href: "/clans/board", group: t("groupMine"), label: t("clanBoard"), sub: t("clanBoardSub") },
  { href: "/clans/war", label: t("clanWar"), sub: t("clanWarSub") },
  { href: "/inbox", label: t("inbox"), sub: t("inboxSub"), badge: pending, login: true },
  member
    ? { href: "/clans/me", label: t("myClan"), sub: t("myClanSub"), login: true }
    : { href: "/me/clan", label: t("manageClan"), sub: t("manageClanSub"), login: true },
];
// 구단으로 로그인하면 "구단 ▾" 이 생깁니다
const orgMenu = (t: T): MenuItem[] => [
  { href: "/me/org", label: t("orgManage"), sub: t("orgManageSub"), exact: true },
  { href: "/postings/new", label: t("orgNewPosting"), sub: t("orgNewPostingSub") },
  { href: "/me/org/edit", label: t("orgEdit"), sub: t("orgEditSub") },
  // /orgs/me 는 화면(orgs/[id]/page.tsx)이 내 구단 주소로 보내 줍니다 (목업은 o1)
  { href: "/orgs/me", label: t("orgView"), sub: t("orgViewSub") },
];
const isOn = (pathname: string, href: string, exact?: boolean, also: string[] = []) =>
  pathname === href || (!exact && pathname.startsWith(`${href}/`)) || also.some((a) => pathname === a || pathname.startsWith(`${a}/`));

// 묶음 제목 + 메뉴 줄 — 넓은 화면의 ▾ 메뉴와 좁은 화면의 접는 메뉴가 같이 씁니다
function MenuList({ items, pathname }: { items: MenuItem[]; pathname: string }) {
  return (
    <>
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
              {m.sub && <span className="text-[13px] text-dim">{m.sub}</span>}
            </Link>
          </div>
        );
      })}
    </>
  );
}

// 좁은 화면(1024px 미만): 메뉴를 ☰ 버튼 하나로 접고, 누르면 헤더 바로 아래로 펼칩니다
function MobileMenu({ groups, pathname, dot }: { groups: { label?: string; items: MenuItem[] }[]; pathname: string; dot?: boolean }) {
  const t = useTranslations("header");
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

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
    <div ref={wrap} className="lg:hidden">
      <button
        type="button"
        aria-label={open ? t("menuClose") : t("menuOpen")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`relative inline-flex h-9 w-9 flex-none items-center justify-center rounded-control border text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
          open ? "border-accent-fill bg-accent-soft" : "border-hair"
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        {/* 받은 신청이 있으면 점 — 넓은 화면의 "클랜 ▾" 점과 같은 뜻 */}
        {dot && !open && <span aria-label={t("newRequest")} className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-accent-fill shadow-[0_0_0_2px_var(--bg)]" />}
      </button>
      {/* 헤더(sticky)를 기준으로 화면 폭 전체에 펼칩니다 — 길면 메뉴 안에서만 스크롤 */}
      {open && (
        <div
          role="menu"
          className="absolute inset-x-0 top-full z-30 max-h-[calc(100dvh-64px)] overflow-y-auto border-b border-hair bg-bg shadow-[0_16px_40px_rgba(16,16,16,.16)]"
          style={{ animation: "lf-menu .18s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          <div className="mx-auto w-full max-w-[1280px] px-4 py-2 sm:px-6">
            {groups.map((g, i) => (
              <div key={g.label ?? "base"} className={i > 0 ? "mt-1 border-t border-hair pt-1" : ""}>
                {g.label && <div className="px-2.5 pb-1 pt-2 text-[15px] font-extrabold text-ink">{g.label}</div>}
                <MenuList items={g.items} pathname={pathname} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DropMenu({ label, items, pathname, dot }: { label: string; items: MenuItem[]; pathname: string; dot?: boolean }) {
  const t = useTranslations("header");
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
        {dot && <span aria-label={t("newRequest")} className="h-[7px] w-[7px] rounded-full bg-accent-fill" />}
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
          <MenuList items={items} pathname={pathname} />
        </div>
      )}
    </div>
  );
}

export function Header() {
  const t = useTranslations("header");
  // 메뉴 "지금 여기" 비교는 /en 을 뗀 주소로, 로그인 후 돌아올 주소(next)는 /en 을 붙인 그대로
  const pathname = usePlainPathname();
  const fullPath = usePathname() ?? "/";
  const { user, ready } = useSessionUser();
  // 로그인 후 지금 보던 화면으로 돌아오게 — 로그인·가입 화면 자체와 홈(/)은 넘기지 않습니다
  // (홈에서 로그인하면 역할별 첫 화면으로: 구단 → 구단 관리, 주최자 → 대회 등, #127)
  const next =
    pathname === "/" || pathname.startsWith("/login") || pathname.startsWith("/signup") ? "" : `?next=${encodeURIComponent(fullPath)}`;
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
  const clanItems = clanMenu(t, n, clanRole === "MEMBER").filter((m) => !m.login || user);
  // 좁은 화면의 접는 메뉴 — 기본 메뉴 · 구단 · 클랜 순서 (넓은 화면과 같은 항목)
  const BASE_NAV = baseNav(t);
  const ORG_MENU = orgMenu(t);
  const mobileGroups = [{ items: BASE_NAV }, ...(isOrg ? [{ label: t("org"), items: ORG_MENU }] : []), { label: t("clan"), items: clanItems }];

  return (
    <header className="sticky top-0 z-10 border-b border-hair bg-bg">
      {/* 본문과 같은 1280px 폭 안에 로고·메뉴를 둡니다 */}
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:gap-4 lg:py-4">
        {/* data-site-logo: 홈 인트로가 끝날 때 로고가 날아와 앉는 자리 */}
        <Link href="/" data-site-logo className="flex items-center no-underline" aria-label={t("home")}>
          <Logo size={20} />
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3 lg:gap-5">
          {/* 넓은 화면(1024px 이상)에서만 메뉴를 펼쳐 둡니다 — 좁으면 맨 오른쪽 ☰ 메뉴로 */}
          <div className="hidden items-center gap-5 lg:flex">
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
            {isOrg && <DropMenu label={t("org")} items={ORG_MENU} pathname={pathname} />}
            <DropMenu label={t("clan")} items={clanItems} pathname={pathname} dot={n > 0} />
          </div>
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
              rel="nofollow" // 검색 봇이 /login?next=… 주소를 모으지 않게 (#172)
              className="inline-flex h-9 items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-semibold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            >
              {t("login")}
            </Link>
          )}
          <MobileMenu groups={mobileGroups} pathname={pathname} dot={n > 0} />
        </nav>
      </div>
    </header>
  );
}
