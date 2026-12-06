"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { useEffect, useRef, useState } from "react";
import { applicantSummary } from "@/lib/applications";
import { getNoticeUnread, orgs, seeNotices, USE_MOCK } from "@/lib/api";
import { mockPostings } from "@/lib/mock-data";
import { logout as endSession, readSession, SessionUser } from "@/lib/session";
import { isNewNotice, mockPublicNotices } from "@/lib/notices";
import { applicantsOf, MyPosting } from "@/components/me/OrgPostingsBoard";

type Item = { href: string; label: string; badge?: string };

// 새 공지 수 — 3일 안에 올라온 공지 중 이 계정이 공지사항을 열어 보기 전인 것 (서버: GET /api/notices/unread)
// 새 지원 건수 — 24시간 안에 지원이 들어온 내 공고 수 (서버: GET /api/orgs/me/postings 의 hasNewApplicants)
const mockNoticeCount = () => mockPublicNotices.filter((n) => isNewNotice(n)).length;

function mockApplicantCount() {
  return mockPostings.filter((p) => p.org.orgId === "o1" && applicantSummary(p.postingId).hasNew).length;
}

/** 동그라미 안: 프로필 사진 · 구단 로고가 있으면 사진, 없으면 글자 (8-6) */
function Face({ user }: { user: SessionUser }) {
  if (!user.avatarUrl) return <>{user.initial}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />;
}

export function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pathname = usePlainPathname();
  const t = useTranslations("userMenu");
  const locale = useLocale() as Locale;
  const isOrg = user.role === "ORG";
  const isHost = user.role === "HOST";
  const [fresh, setFresh] = useState(() => (USE_MOCK && isOrg ? mockApplicantCount() : 0));
  const [notices, setNotices] = useState(() => (USE_MOCK ? mockNoticeCount() : 0));
  const noticeBadge = notices ? t("newPosts", { n: notices }) : undefined;

  // 서버 모드: 새 공지 · 새 지원은 화면을 옮길 때마다 다시 받아요 (실패하면 배지 없음)
  // 공지사항(/notices · /notices/{id})을 열면 서버에 본 것으로 기록하고 0 — 다른 기기에서도 빠짐
  useEffect(() => {
    if (USE_MOCK) return;
    let live = true;
    const token = readSession()?.accessToken ?? null;
    (pathname.startsWith("/notices") ? seeNotices(token).then(() => 0) : getNoticeUnread(token))
      .then((n) => live && setNotices(n))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname]);
  useEffect(() => {
    if (USE_MOCK || !isOrg) return;
    let live = true;
    (orgs.myPostings(readSession()?.accessToken ?? "") as Promise<MyPosting[]>)
      .then((list) => live && setFresh(list.filter((p) => applicantsOf(p).hasNew).length))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isOrg, pathname]);

  // 페이지가 바뀌면 닫기
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // 바깥 클릭 · Esc 로 닫기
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

  const items: Item[] = isOrg
    ? [
        { href: "/me/org", label: t("orgManage"), badge: fresh ? t("newApplicants", { n: fresh }) : undefined },
        { href: "/postings/new", label: t("newPosting") },
        { href: "/me/org/edit", label: t("orgEdit") },
        { href: "/me/tournaments", label: t("myTournaments") },
        { href: "/notices", label: t("notices"), badge: noticeBadge },
        { href: "/me/settings", label: t("settings") },
      ]
    : isHost
    ? [
        // 주최자 (#142) — 선수 프로필 · 구단 없이 대회 글만 (#122)
        { href: "/tournaments/new", label: t("newTournament") },
        { href: "/me/tournaments", label: t("myTournaments") },
        { href: "/notices", label: t("notices"), badge: noticeBadge },
        { href: "/me/settings", label: t("settings") },
      ]
    : [
        { href: "/me/profile", label: t("myProfile") },
        // /players/me 로 가면 그 화면이 내 진짜 주소(/players/{playerId})로 보냅니다
        { href: "/players/me", label: t("publicProfile") },
        { href: "/me/tournaments", label: t("myTournaments") },
        { href: "/notices", label: t("notices"), badge: noticeBadge },
        { href: "/me/settings", label: t("settings") },
      ];

  const logout = async () => {
    setOpen(false);
    await endSession();
    // 새로 불러오기: 화면이 기억해 둔 로그인 상태의 페이지(라우터 캐시)를 버리고, middleware 도 다시 검사하게
    window.location.assign(localePath("/", locale));
  };

  return (
    // 1024px 미만에서는 static — 펼친 메뉴가 헤더 오른쪽 끝에 맞춰 붙어 화면 밖으로 안 나가요
    <div ref={wrap} className="relative max-lg:static">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("aria", { name: user.name })}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-10 items-center gap-2 rounded-full border py-0 pl-1 pr-1 sm:pr-2.5 transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
          open ? "border-accent-fill bg-accent-soft" : "border-hair"
        }`}
      >
        <span className="relative flex h-8 w-8 flex-none items-center justify-center rounded-full bg-accent-soft text-[13px] font-extrabold text-accent">
          <Face user={user} />
          {(fresh > 0 || notices > 0) && (
            <span aria-label={t("newDot")} className="absolute -right-px -top-px h-2.5 w-2.5 rounded-full bg-accent-fill shadow-[0_0_0_2px_var(--bg)]" />
          )}
        </span>
        {/* 640px 미만은 동그라미만 — 이름 · ▾ 는 숨김 */}
        <span className="hidden max-w-[140px] truncate text-[15px] font-semibold text-ink sm:block">{user.name}</span>
        <span aria-hidden className={`hidden text-[13px] text-dim sm:inline transition-transform duration-200 ease-lfall ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-[280px] max-w-[calc(100vw-32px)] origin-top-right max-lg:right-4 max-lg:top-[calc(100%+4px)] rounded-card border border-hair bg-bg p-1.5 shadow-[0_16px_40px_rgba(16,16,16,.16)]"
          style={{ animation: "lf-menu .18s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          <div className="mb-1.5 flex items-center gap-2.5 border-b border-hair px-2.5 pb-3 pt-2.5">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-accent-soft text-[15px] font-extrabold text-accent">
              <Face user={user} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[15px] font-bold text-ink">{user.name}</span>
                <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-px text-[13px] font-bold text-accent">
                  {isOrg ? t("roleOrg") : isHost ? t("roleHost") : t("rolePlayer")}
                </span>
              </div>
              {user.email && <div className="tabular mt-0.5 truncate text-[13px] text-dim">{user.email}</div>}
            </div>
          </div>

          {items.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              role="menuitem"
              className="flex h-10 items-center gap-2.5 rounded-control px-2.5 text-[15px] font-semibold text-ink transition-colors duration-200 ease-lfall hover:bg-surface-2"
            >
              <span className="flex-1">{m.label}</span>
              {m.badge && (
                <span className="tabular rounded-full bg-accent-fill px-[7px] py-px text-[13px] font-bold text-accent-fill-ink">{m.badge}</span>
              )}
            </Link>
          ))}

          <div className="mx-1 my-1.5 h-px bg-[var(--border)]" />
          <button
            type="button"
            role="menuitem"
            onClick={logout}
            className="flex h-10 w-full items-center rounded-control px-2.5 text-[15px] font-semibold text-dim transition-colors duration-200 ease-lfall hover:bg-danger-soft hover:text-danger"
          >
            {t("logout")}
          </button>
        </div>
      )}
    </div>
  );
}
