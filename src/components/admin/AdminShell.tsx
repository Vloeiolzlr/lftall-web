"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminLevel, AdminMe, ADMIN_NAV, findAdminItem } from "@/lib/admin";
import { EntityAvatar } from "@/components/EntityAvatar";
import { CountKey, useCount } from "@/lib/counts";

/** 사이드바 건수 — 처리 화면이 알린 값을 바로 씁니다 (연동 안 된 메뉴는 정의값) */
const LIVE: Record<string, CountKey> = { verify: "admin:verify", clans: "admin:clans", disputes: "admin:disputes", reports: "admin:reports" };
function NavCount({ slug, fallback, urgent }: { slug: string; fallback?: number; urgent?: boolean }) {
  const live = useCount(LIVE[slug] ?? "admin:verify");
  const n = LIVE[slug] ? live : fallback ?? 0;
  if (!n) return null;
  return (
    <span className={`tabular min-w-[22px] rounded-full px-[7px] py-px text-center text-[13px] font-bold ${urgent ? "bg-danger text-white" : "bg-surface-2 text-dim"}`}>{n}</span>
  );
}

const AdminCtx = createContext<{ me: AdminMe; isSuper: boolean }>({
  me: { adminId: "", name: "", level: "OPERATOR" },
  isSuper: false,
});
export const useAdmin = () => useContext(AdminCtx);

const hrefOf = (slug: string) => (slug ? `/admin/${slug}` : "/admin");

export function AdminShell({ me: initialMe, children }: { me: AdminMe; children: ReactNode }) {
  const pathname = usePathname() ?? "/admin";
  // 데모 — 권한 등급 미리보기. 실서비스에서는 GET /api/admin/me 의 level 을 그대로 씁니다.
  const [level, setLevel] = useState<AdminLevel>(initialMe.level);
  const me: AdminMe = level === "SUPER" ? { ...initialMe, level, name: "준호" } : { ...initialMe, level, name: "민지" };
  const isSuper = level === "SUPER";

  const slug = pathname.replace(/^\/admin\/?/, "").split("/")[0];
  const current = findAdminItem(slug);
  const title = current?.label ?? "관리자";

  // 페이지가 바뀌면 맨 위로
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <AdminCtx.Provider value={{ me, isSuper }}>
      <div className="grid min-h-screen bg-surface-2 text-ink md:grid-cols-[216px_minmax(0,1fr)]">
        {/* 760px 미만: 위쪽 한 줄 가로 메뉴 / 이상: 왼쪽 고정 사이드바 */}
        <aside className="sticky top-0 z-[11] flex items-center gap-3 border-b border-hair bg-bg px-3 py-2 md:h-screen md:flex-col md:items-stretch md:gap-4 md:overflow-y-auto md:border-b-0 md:border-r md:px-2.5 md:py-[18px]">
          <div className="hidden items-center gap-2.5 px-2 md:flex">
            <span role="img" aria-label="LFTALL" className="inline-flex items-center gap-1.5 whitespace-nowrap leading-none text-ink">
              <span className="text-[20px] font-black tracking-[-0.045em]">LFT</span>
              <span aria-hidden className="h-4 w-0.5 rounded-[1px] bg-accent-fill" />
              <span className="text-[20px] font-light tracking-[-0.02em]">ALL</span>
            </span>
            <span className="rounded-badge bg-ink px-[7px] py-0.5 text-[13px] font-extrabold tracking-[0.02em] text-bg">ADMIN</span>
          </div>

          <nav aria-label="관리자 메뉴" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto md:grid md:flex-none md:gap-3 md:overflow-visible">
            {ADMIN_NAV.map((g) => (
              <div key={g.label} className="flex flex-none gap-px md:grid">
                <div className="hidden items-center gap-1.5 px-2.5 pb-0.5 text-[13px] font-semibold text-dim md:flex">
                  {g.label}
                  {g.superOnly && !isSuper && (
                    <span className="rounded-badge border border-hair px-1.5 text-[13px] font-semibold">최고관리자</span>
                  )}
                </div>
                {g.items.map((m) => {
                  const on = (m.slug || "") === slug;
                  const locked = !!m.superOnly && !isSuper;
                  const cls = `relative flex h-[34px] items-center gap-2.5 whitespace-nowrap rounded-control px-2.5 text-[15px] transition-colors duration-200 ease-lfall ${
                    on ? "bg-accent-soft font-bold text-accent" : "font-semibold text-ink hover:bg-surface-2"
                  } ${locked ? "cursor-not-allowed opacity-45 hover:bg-transparent" : ""}`;
                  const body = (
                    <>
                      <span aria-hidden className={`absolute bottom-2 left-0 top-2 w-[3px] rounded-sm bg-accent-fill transition-opacity duration-200 ${on ? "opacity-100" : "opacity-0"}`} />
                      <span className="flex-1">{m.label}</span>
                      <NavCount slug={m.slug} fallback={m.count} urgent={m.urgent} />
                    </>
                  );
                  return locked ? (
                    <span key={m.slug} aria-disabled className={cls} title="최고관리자만 볼 수 있습니다">
                      {body}
                    </span>
                  ) : (
                    <Link key={m.slug} href={hrefOf(m.slug)} aria-current={on ? "page" : undefined} className={cls}>
                      {body}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-auto hidden gap-2 md:grid">
            <div className="flex items-center gap-2.5 rounded-control border border-hair p-2.5">
              <EntityAvatar admin className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-hair text-[13px] font-extrabold" fallback={me.name.slice(0, 1)} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold text-ink">{me.name}</div>
                <div className="text-[13px] text-dim">{isSuper ? "최고관리자" : "운영자"}</div>
              </div>
            </div>
            <Link href="/" className="flex h-9 items-center rounded-control px-2.5 text-[13px] font-semibold text-dim transition-colors duration-200 ease-lfall hover:bg-surface-2 hover:text-ink">
              사이트로 이동 ↗
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-10 border-b border-hair bg-bg">
            <div className="flex items-center gap-4 px-7 py-3.5">
              <h1 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{title}</h1>
              <label className="relative ml-3 hidden max-w-[420px] flex-1 sm:block">
                <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-dim">
                  ⌕
                </span>
                {/* TODO: GET /api/admin/search?q= — 회원·공고 통합 검색 */}
                <input
                  type="search"
                  placeholder="회원 닉네임 · 이메일 · 공고 제목 검색"
                  className="h-10 w-full rounded-control border border-hair bg-surface pl-[34px] pr-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
                />
              </label>
              <div className="ml-auto flex items-center gap-2">
                <div className="flex gap-1 rounded-control bg-surface-2 p-1" title="데모 — 권한 등급 미리보기">
                  {(
                    [
                      ["SUPER", "최고관리자"],
                      ["OPERATOR", "운영자"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setLevel(v)}
                      className={`h-7 whitespace-nowrap rounded-control px-2.5 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                        level === v ? "bg-bg text-ink" : "text-dim"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <ThemeToggle />
              </div>
            </div>
          </header>

          {/* 잠긴 화면에 운영자로 들어오면 안내만 보여줍니다 (서버도 403 을 줘야 합니다) */}
          {current?.superOnly && !isSuper ? (
            <AdminPlaceholder title={title} desc="이 화면은 최고관리자만 볼 수 있습니다." badge="권한 없음" />
          ) : (
            <div key={pathname} style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}>
              {children}
            </div>
          )}
        </div>
      </div>
    </AdminCtx.Provider>
  );
}

export function AdminPlaceholder({ title, desc, badge = "다음 단계에서 만듭니다" }: { title: string; desc: string; badge?: string }) {
  return (
    <main className="w-full max-w-[1280px] px-7 pb-24 pt-7">
      <div className="grid justify-items-start gap-3 rounded-card border border-dashed border-hair bg-bg p-10">
        <span className="rounded-badge bg-accent-soft px-[9px] py-[3px] text-[13px] font-bold text-accent">{badge}</span>
        <h2 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink">{title}</h2>
        <p className="max-w-[560px] text-[15px] leading-[1.7] text-dim [text-wrap:pretty]">{desc}</p>
        <Link
          href="/admin"
          className="mt-1 inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
        >
          ← 대시보드로
        </Link>
      </div>
    </main>
  );
}
