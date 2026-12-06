"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { PostingLevel } from "@/lib/types";
import { OrgListFilters, OrgListItem, Page, orgs as orgsApi } from "@/lib/api";
import { glow } from "@/lib/home";
import { EMPTY_ORG_FILTERS, ORG_GAMES, ORG_PAGE_SIZE, orgSearchParams } from "@/lib/orgs";
import { EntityAvatar, gameLogoOf } from "@/components/EntityAvatar";

const ANIMS = ["lf-in-a", "lf-in-b", "lf-in-c"];
const LEVELS: [PostingLevel | "all", string][] = [
  ["all", "전체"],
  ["PRO", "프로"],
  ["AMATEUR", "아마추어"],
];

/** 서버가 거르고 정렬해서 20곳씩 줍니다 (GET /api/orgs?game=&level=&q=&page=&size=20) — 첫 페이지는 서버에서 받아 옵니다 */
const filterKey = (f: OrgListFilters) => [f.game, f.level, f.q.trim()].join("|");

export function OrgsBrowser({
  initialPage,
  initialFilters = EMPTY_ORG_FILTERS,
  initialFailed = false,
}: {
  initialPage: Page<OrgListItem>;
  initialFilters?: OrgListFilters;
  /** 첫 페이지를 서버에서 못 받았을 때 — 빈 목록 대신 오류 문구 */
  initialFailed?: boolean;
}) {
  // 문구는 messages/*.json 의 "orgs" (L-2a 영어 버전, #135)
  const t = useTranslations("orgs");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePlainPathname();
  const [, startTransition] = useTransition();
  const [f, setF] = useState<OrgListFilters>(initialFilters);
  const [items, setItems] = useState(initialPage.content);
  const [total, setTotal] = useState(initialPage.totalElements);
  const [page, setPage] = useState(initialPage.page);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(initialFailed);
  // 마지막으로 불러온 필터 — 같은 조건이면 다시 부르지 않습니다 (개발 모드에서 effect 가 두 번 돌아도 한 번만)
  const lastKey = useRef(filterKey(initialFilters));
  const reqId = useRef(0);

  // 필터가 바뀌면 첫 페이지부터 다시 — 검색어는 0.25초 기다렸다가
  useEffect(() => {
    const key = filterKey(f);
    if (key === lastKey.current) return;
    lastKey.current = key;
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const r = await orgsApi.list(f, 0, ORG_PAGE_SIZE);
        if (id !== reqId.current) return;
        setItems(r.content);
        setTotal(r.totalElements);
        setPage(0);
      } catch {
        if (id === reqId.current) setFailed(true);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, f.q !== "" ? 250 : 0);
    return () => clearTimeout(timer);
  }, [f]);

  async function more() {
    if (loading) return;
    const id = reqId.current;
    setLoading(true);
    setFailed(false);
    try {
      const r = await orgsApi.list(f, page + 1, ORG_PAGE_SIZE);
      if (id !== reqId.current) return;
      setItems((xs) => [...xs, ...r.content]);
      setTotal(r.totalElements);
      setPage(r.page);
    } catch {
      if (id === reqId.current) setFailed(true);
    } finally {
      // 그사이 필터가 바뀌었으면 새 요청의 "불러오는 중" 을 끄지 않습니다
      if (id === reqId.current) setLoading(false);
    }
  }

  // 필터 → URL (공유 · 뒤로가기). 선수 찾기와 같은 방식
  useEffect(() => {
    const qs = orgSearchParams(f).toString();
    const next = localePath(qs ? `${pathname}?${qs}` : pathname, locale);
    if (next === window.location.pathname + window.location.search) return;
    startTransition(() => router.replace(next, { scroll: false }));
  }, [f, pathname, router]);

  const patch = (next: Partial<OrgListFilters>) => setF((prev) => ({ ...prev, ...next }));
  const reset = () => setF(EMPTY_ORG_FILTERS);

  const visible = items;
  const rest = Math.max(0, total - items.length);
  const hasFilters = f.game !== "all" || f.level !== "all" || !!f.q.trim();

  const rowAnim = useMemo(() => {
    const sig = [f.game, f.level, f.q].join("|");
    let h = 0;
    for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) % 9973;
    return ANIMS[h % ANIMS.length];
  }, [f]);

  const levelIdx = LEVELS.findIndex(([v]) => v === f.level);

  return (
    <>
      {/* 상단 띠 — accent 글로우 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={glow("40% 120% at 8% 0%", "35% 100% at 92% 100%")} />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-6 pt-7 sm:px-6 sm:pb-9 sm:pt-10">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-0 flex-[1_1_320px]">
              <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">{t("eyebrow")}</span>
              <h1 className="mt-3 text-[26px] font-extrabold sm:text-[32px] tracking-tighter text-ink">{t("title")}</h1>
              <p className="mt-1.5 text-[15px] text-dim [text-wrap:pretty]">{t("description")}</p>
            </div>
            <Link
              href="/me/org/new"
              className="inline-flex h-11 items-center whitespace-nowrap rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
            >
              {t("register")}
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-4 sm:px-6 sm:pt-5">
        {/* 넓으면(lg) 사이드바 248px + 목록, 좁으면 위아래로 쌓입니다 (필터가 짧아 접지 않음 · 고정은 lg 에서만) */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <aside className="grid gap-5 rounded-card border border-hair bg-surface p-[18px] shadow-card dark:shadow-card-dark lg:sticky lg:top-[88px] lg:w-[248px] lg:flex-none">
            <div className="flex items-center gap-2">
              <strong className="text-[17px] font-bold text-ink">{t("filters")}</strong>
              {hasFilters && (
                <button type="button" onClick={reset} className="ml-auto text-[13px] font-semibold text-accent">
                  {t("reset")}
                </button>
              )}
            </div>

            <div>
              <div className="mb-2 text-[13px] font-bold tracking-[0.02em] text-dim">{t("game")}</div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
                {(["all", ...ORG_GAMES] as OrgListFilters["game"][]).map((g) => {
                  const on = f.game === g;
                  const logo = g === "all" ? null : gameLogoOf(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={on}
                      onClick={() => !on && patch({ game: g })}
                      className={`flex h-10 items-center gap-2 rounded-control border text-left text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                        logo ? "pl-1.5 pr-2.5" : "px-2.5"
                      } ${on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"}`}
                    >
                      {logo && (
                        <span className="block h-7 w-7 flex-none overflow-hidden rounded-md border border-hair bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={logo} alt="" className="h-full w-full object-contain p-[11%]" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate">{g === "all" ? t("allGames") : L(g)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-bold tracking-[0.02em] text-dim">{t("level")}</div>
              <div className="relative grid grid-cols-3 gap-1 rounded-control bg-surface-2 p-1">
                <span
                  aria-hidden
                  className="absolute bottom-1 left-1 top-1 w-[calc((100%-16px)/3)] rounded-control bg-bg shadow-card transition-transform duration-[280ms] ease-lfall dark:shadow-card-dark"
                  style={{ transform: `translateX(calc(${levelIdx * 100}% + ${levelIdx * 4}px))` }}
                />
                {LEVELS.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={f.level === v}
                    onClick={() => f.level !== v && patch({ level: v })}
                    className={`relative inline-flex h-8 min-w-0 items-center justify-center whitespace-nowrap text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                      f.level === v ? "text-ink" : "text-dim"
                    }`}
                  >
                    {L(label)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 border-t border-hair pt-3.5 text-[13px] leading-[1.55] text-dim">
              <span aria-hidden className="inline-flex h-[18px] flex-none items-center rounded-badge bg-accent-soft px-1.5 text-[12px] font-bold text-accent">
                {t("verified")}
              </span>
              <span>{t("verifiedHint")}</span>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <label className="relative mb-3 block">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="absolute left-3 top-3 text-dim">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={f.q}
                onChange={(e) => patch({ q: e.target.value.slice(0, 40) })}
                placeholder={t("searchPlaceholder")}
                className="h-10 w-full rounded-control border border-hair bg-surface pl-9 pr-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim hover:border-accent-fill focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
              />
            </label>
            <div className="mb-3 flex flex-wrap items-baseline gap-2.5">
              <span className="text-[15px] text-dim">
                {t.rich("total", { count: total, b: (chunks) => <strong className="tabular text-ink">{chunks}</strong> })}
              </span>
              <span className="text-[13px] text-dim">· {t("order")}</span>
              {loading && <span className="text-[13px] text-dim">{t("loading")}</span>}
              {hasFilters && (
                <button type="button" onClick={reset} className="ml-auto text-[15px] font-semibold text-accent underline">
                  {t("resetFilters")}
                </button>
              )}
            </div>

            {failed && (
              <div role="alert" className="mb-3 rounded-control border border-danger bg-danger-soft px-4 py-3 text-[15px] font-semibold text-danger">
                {t("loadError")}
              </div>
            )}
            {items.length === 0 && !loading && !failed ? (
              <div className="flex flex-col items-center gap-2.5 rounded-card border border-dashed border-hair bg-surface px-5 py-10 text-center sm:py-14">
                <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-dim">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </span>
                <div className="text-[17px] font-bold text-ink">{t("emptyTitle")}</div>
                <p className="text-[15px] text-dim">{t("emptyHint")}</p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-1.5 inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                >
                  {t("resetFilters")}
                </button>
              </div>
            ) : (
              <>
                <div className={`grid gap-4 transition-opacity duration-200 ease-lfall [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))] ${loading && page === 0 ? "opacity-60" : ""}`}>
                  {visible.map((o, i) => (
                    <Link
                      key={o.orgId}
                      href={`/orgs/${o.orgId}`}
                      className="flex flex-col gap-3.5 rounded-card border border-hair bg-surface p-[18px] shadow-card transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill dark:shadow-card-dark"
                      style={{ animation: `${rowAnim} .3s cubic-bezier(0.4,0,0.2,1) both`, animationDelay: `${Math.min(i % ORG_PAGE_SIZE, 8) * 30}ms` }}
                    >
                      <div className="flex items-start gap-3.5">
                        <EntityAvatar
                          src={o.logoUrl}
                          game={o.gameTitles[0]}
                          fallback={o.name.slice(0, 2).toUpperCase()}
                          className="tabular flex h-[52px] w-[52px] flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[15px] font-extrabold text-dim"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="min-w-0 truncate text-[17px] font-bold tracking-[-0.01em] text-ink">{o.name}</span>
                            {o.verified && (
                              <span title={t("verifiedTitle")} className="inline-flex flex-none items-center gap-[3px] rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-bold text-accent">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                  <path d="M20 6 9 17l-5-5" />
                                </svg>
                                {t("verified")}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className={`inline-flex items-center rounded-badge px-2 py-0.5 text-[13px] font-bold ${o.level === "PRO" ? "bg-ink text-bg" : "bg-surface-2 text-ink"}`}>
                              {L(o.level === "PRO" ? "프로" : "아마추어")}
                            </span>
                            <span className="inline-flex items-center rounded-badge border border-hair px-2 py-px text-[13px] font-semibold text-dim">{L(o.region)}</span>
                            {!o.verified && !o.managed && <span className="text-[13px] text-dim">{t("unverified")}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {o.gameTitles.map((g) => (
                          <span key={g} className="inline-flex h-7 items-center gap-1.5 rounded-control border border-hair bg-bg py-0 pl-1 pr-2.5 text-[13px] font-semibold text-ink">
                            <span className="block h-5 w-5 flex-none overflow-hidden rounded border border-hair bg-white">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={gameLogoOf(g)} alt="" className="h-full w-full object-contain p-[10%]" />
                            </span>
                            {L(g)}
                          </span>
                        ))}
                      </div>

                      <div className="mt-auto flex items-center gap-2 border-t border-hair pt-3">
                        {o.openPostings > 0 ? (
                          <>
                            <span className="h-[7px] w-[7px] flex-none rounded-full bg-accent-fill" />
                            <span className="text-[15px] font-semibold text-ink">
                              {t.rich("openPostings", { count: o.openPostings, b: (chunks) => <strong className="tabular text-accent">{chunks}</strong> })}
                            </span>
                          </>
                        ) : (
                          <span className="text-[15px] text-dim">{t("noOpenPostings")}</span>
                        )}
                        <span aria-hidden className="ml-auto text-[15px] text-dim">
                          →
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                {rest > 0 && (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      disabled={loading}
                      aria-busy={loading}
                      onClick={() => void more()}
                      className="inline-flex h-11 items-center gap-1.5 rounded-control border border-hair bg-surface px-5 text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                    >
                      {loading ? t("loading") : t("more")}
                      <span className="tabular text-[13px] font-semibold text-dim">
                        {t("moreCount", { next: Math.min(rest, ORG_PAGE_SIZE), rest })}
                      </span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
