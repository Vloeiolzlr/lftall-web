"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GameTitle, JobPosting, PostingKind, PostingLevel } from "@/lib/types";
import {
  EMPLOYMENT_TYPES,
  EMPTY_FILTERS,
  GAMES,
  LEVELS,
  POSITIONS,
  PostingCounts,
  PostingFilters,
  STAFF_POSITIONS,
  REGIONS,
  byDeadline,
  hasActiveFilters,
  matchesExcept,
  toSearchParams,
} from "@/lib/postings";
import { JobCard } from "@/components/JobCard";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { SortTabs } from "@/components/ui/SortTabs";
import { DEADLINE_SORTS, sortLocal } from "@/lib/list-sort";
import { BannerLayer } from "@/components/home/BannerLayer";
import { Banner, glow, LIST_BANNER, LIST_BANNER_AFTER } from "@/lib/home";

export function PostingsBrowser({
  postings,
  total,
  initialFilters = EMPTY_FILTERS,
  /** true = 서버가 이미 필터링한 결과 (GET /api/postings), false = 목업이라 클라이언트에서 필터 */
  serverFiltered = false,
  serverCounts,
  error = null,
  listBanner = LIST_BANNER,
}: {
  postings: JobPosting[];
  total?: number;
  initialFilters?: PostingFilters;
  serverFiltered?: boolean;
  /** 서버 모드의 탭 건수 — 그 탭을 눌렀을 때의 totalElements (page.tsx 가 size=1 로 따로 물어봄) */
  serverCounts?: PostingCounts;
  error?: string | null;
  /** 목록 중간 배너 (page.tsx 가 GET /api/banners?slot=list 에서 하나 골라 줌) */
  listBanner?: Banner;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [f, setF] = useState<PostingFilters>(initialFilters);
  const [warnGame, setWarnGame] = useState(false);
  // 좁은 화면(1024px 미만)에서 필터 칸 열림 여부 — 넓은 화면은 늘 보입니다
  const [filtersOpen, setFiltersOpen] = useState(false);

  const patch = (next: Partial<PostingFilters>) => {
    setWarnGame(false);
    setF((prev) => ({ ...prev, ...next }));
  };

  // 필터 → URL. 서버 필터링 모드에서는 이 이동이 곧 재조회입니다.
  useEffect(() => {
    const qs = toSearchParams(f).toString();
    const next = qs ? `${pathname}?${qs}` : pathname;
    if (next === window.location.pathname + window.location.search) return;
    startTransition(() => router.replace(next, { scroll: false }));
  }, [f, pathname, router]);

  // 서버 모드: 최신순 · 인기순은 서버가 준 순서 그대로, 기본은 마감 임박순. 목업은 화면에서 같은 순서로
  const results = useMemo(() => {
    const sorted = f.sort && f.sort !== "default";
    if (serverFiltered) return sorted ? postings : [...postings].sort(byDeadline);
    const base = postings.filter(matchesExcept(f)).sort(byDeadline);
    return sortLocal(base, f.sort, (p) => p.createdAt, () => undefined);
  }, [postings, f, serverFiltered]);
  const isStaff = f.kind === "STAFF";
  // 필터 조합이 바뀔 때마다 다른 keyframes 이름이 걸려야 등장 애니메이션이 재생됩니다
  const rowAnim = useMemo(() => {
    const sig = [f.kind, f.level, f.game, f.position, f.region, f.types.join(","), f.includeClosed, f.query, f.sort].join("|");
    let h = 0;
    for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) % 9973;
    return ["lf-in-a", "lf-in-b", "lf-in-c"][h % 3];
  }, [f]);
  // 스태프 직무는 게임과 무관하게 같은 세트를 씁니다.
  const positions = isStaff ? STAFF_POSITIONS : f.game === "all" ? [] : POSITIONS[f.game as GameTitle];
  const kindCounts = (["PLAYER", "STAFF"] as PostingKind[]).map((k) => ({
    value: k,
    label: k === "PLAYER" ? "선수" : "스태프",
    count: serverCounts
      ? serverCounts.kind[k]
      : postings.filter(matchesExcept(f, ["kind"])).filter((p) => (p.kind ?? "PLAYER") === k).length,
  }));
  // 서버 모드는 page.tsx 가 받아 온 건수(serverCounts)를, 목업은 화면에서 셉니다.
  const levelCounts = useMemo(() => {
    const base = postings.filter(matchesExcept(f, ["level"]));
    return LEVELS.map((l) => ({
      ...l,
      count: serverCounts
        ? serverCounts.level[l.value]
        : base.filter((p) => l.value === "all" || p.level === l.value).length,
    }));
  }, [postings, f, serverCounts]);

  const reset = () => {
    setF({ ...EMPTY_FILTERS, sort: f.sort }); // 정렬은 필터가 아니라 그대로 둠
    setWarnGame(false);
  };
  const bannerAt = Math.min(LIST_BANNER_AFTER, results.length) - 1;

  return (
    <>
      {/* 상단 띠 — accent 글로우 위에 제목 · 레벨 탭 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={glow("40% 120% at 8% 0%", "35% 100% at 92% 100%")}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pt-7 sm:px-6 sm:pt-10">
          <div className="mb-5 flex flex-wrap items-end gap-4 sm:mb-7">
            <div>
              <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                {isStaff ? "코칭스태프 채용" : "선수 모집"}
              </span>
              <h1 className="mt-3 text-[26px] font-extrabold sm:text-[32px] tracking-tighter text-ink">구인공고</h1>
              <p className="mt-1.5 text-[15px] text-dim">게임·포지션·지역·고용형태로 좁혀보세요.</p>
            </div>
            <Link
              href="/postings/new"
              className="ml-auto inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              style={{
                boxShadow:
                  "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)",
              }}
            >
              공고 등록
            </Link>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1 sm:gap-x-6">
            {levelCounts.map((l) => {
              const active = f.level === l.value;
              return (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => patch({ level: l.value as "all" | PostingLevel })}
                  className={`relative inline-flex items-center gap-2 pb-3 text-[16px] tracking-tight sm:text-[17px] transition-colors duration-200 ease-lfall ${
                    active ? "font-bold text-accent" : "font-medium text-dim"
                  }`}
                >
                  {l.label}
                  <span
                    className={`tabular rounded-badge px-1.5 py-0.5 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${
                      active ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                    }`}
                  >
                    {l.count}
                  </span>
                  {/* 밑줄이 좌→우로 늘어납니다 */}
                  <span
                    className="absolute -bottom-px left-0 right-0 h-0.5 origin-left bg-accent-fill transition-transform duration-300 ease-lfall"
                    style={{ transform: active ? "scaleX(1)" : "scaleX(0)" }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-6">
        {/* 넓으면(lg) 사이드바 248px + 목록, 좁으면 필터를 접어 두고 버튼으로 엽니다 */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            className="flex h-11 items-center gap-2 rounded-control border border-hair bg-surface px-4 text-[15px] font-semibold text-ink lg:hidden"
          >
            필터
            {hasActiveFilters(f) && (
              <span className="rounded-badge bg-accent-soft px-1.5 py-0.5 text-[12px] font-semibold text-accent">적용 중</span>
            )}
            <span className="ml-auto text-[13px] text-dim">{filtersOpen ? "접기 ▲" : "펼치기 ▼"}</span>
          </button>
          {/* z-20: 스크롤해도 붙어 있는 사이드바의 드롭다운이 목록 위로 열리도록 */}
          <aside
            className={`${filtersOpen ? "grid" : "hidden"} relative z-20 gap-5 lg:sticky lg:top-[88px] lg:grid lg:w-[248px] lg:flex-none rounded-card border border-hair bg-surface p-[18px] shadow-card dark:shadow-card-dark`}
          >
            <div className="flex items-center gap-2">
              <strong className="text-[17px] font-bold text-ink">필터</strong>
              {hasActiveFilters(f) && (
                <button type="button" onClick={reset} className="ml-auto text-[13px] font-semibold text-accent">
                  초기화
                </button>
              )}
            </div>

            <div>
              <div className="mb-2 text-[13px] font-bold tracking-[0.02em] text-dim">구분</div>
              {/* 선수 / 스태프 — 요구 조건 축이 다르므로 포지션 위에 둡니다 */}
              <div className="relative flex gap-1 rounded-control bg-surface-2 p-1">
                <span
                  className="absolute bottom-1 left-1 top-1 w-[calc(50%-6px)] rounded-control bg-bg shadow-card transition-transform duration-300 ease-lfall dark:shadow-card-dark"
                  style={{ transform: isStaff ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
                />
                {kindCounts.map((k) => {
                  const active = f.kind === k.value;
                  return (
                    <button
                      key={k.value}
                      type="button"
                      onClick={() => patch({ kind: k.value, position: "all" })}
                      className={`relative inline-flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                        active ? "text-ink" : "text-dim"
                      }`}
                    >
                      {k.label}
                      <span className="tabular text-[13px] opacity-70">{k.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3.5">
              <div className="grid gap-1.5">
                <span className="text-[13px] font-semibold text-dim">게임</span>
                <Select
                  id="game"
                  value={f.game}
                  dirty={f.game !== "all"}
                  accentWhenDirty
                  surface
                  onChange={(v) => patch({ game: v as "all" | GameTitle, position: "all" })}
                  options={[{ value: "all", label: "게임 전체" }, ...GAMES.map((g) => ({ value: g, label: g }))]}
                />
              </div>
              {/* 게임 미선택이면 열리지 않고 경고를 띄웁니다 — 포지션 세트가 타이틀마다 다르기 때문입니다. */}
              <div className="grid gap-1.5">
                <span className="text-[13px] font-semibold text-dim">{isStaff ? "직무" : "포지션"}</span>
                <Select
                  id="position"
                  value={f.position}
                  dirty={f.position !== "all"}
                  accentWhenDirty
                  surface
                  locked={!isStaff && f.game === "all"}
                  invalid={warnGame && !isStaff && f.game === "all"}
                  onLockedClick={() => setWarnGame(true)}
                  onChange={(v) => patch({ position: v })}
                  options={[
                    { value: "all", label: isStaff ? "직무 전체" : "포지션 전체" },
                    ...positions.map((p) => ({ value: p, label: p })),
                  ]}
                />
              </div>
              {warnGame && (
                <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                  <span className="flex-none text-[13px] font-semibold text-danger">!</span>
                  <span className="text-[13px] font-medium text-danger">게임을 먼저 선택해주세요</span>
                </div>
              )}
              <div className="grid gap-1.5">
                <span className="text-[13px] font-semibold text-dim">지역</span>
                <Select
                  id="region"
                  value={f.region}
                  dirty={f.region !== "all"}
                  accentWhenDirty
                  surface
                  onChange={(v) => patch({ region: v })}
                  options={[{ value: "all", label: "지역 전체" }, ...REGIONS.map((r) => ({ value: r, label: r }))]}
                />
              </div>
            </div>

            <div className="border-t border-hair pt-4">
              <div className="mb-2 text-[13px] font-bold tracking-[0.02em] text-dim">고용형태</div>
              <div className="flex flex-wrap gap-1.5">
                {EMPLOYMENT_TYPES.map((t) => {
                  const on = f.types.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => patch({ types: on ? f.types.filter((x) => x !== t) : [...f.types, t] })}
                      className={`inline-flex h-[34px] items-center whitespace-nowrap rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color] duration-200 ease-lfall ${
                        on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-surface text-ink hover:border-accent-fill"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-hair pt-4">
              <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[15px] text-dim">
                <input
                  type="checkbox"
                  checked={f.includeClosed}
                  onChange={(e) => patch({ includeClosed: e.target.checked })}
                  className="h-4 w-4 accent-accent-fill"
                />
                마감된 공고 포함
              </label>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <input
              type="search"
              value={f.query}
              onChange={(e) => patch({ query: e.target.value })}
              placeholder="공고 제목, 구단 이름으로 검색"
              className="mb-3 h-10 w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            />

            <div className="mb-3 flex flex-wrap items-baseline gap-2.5">
              <span className="text-[15px] text-dim">
                총 <strong className="tabular text-ink">{total ?? results.length}</strong>건
              </span>
              {pending && <span className="text-[13px] text-dim">불러오는 중…</span>}
              {hasActiveFilters(f) && (
                <button type="button" onClick={reset} className="text-[15px] font-semibold text-accent underline">
                  필터 초기화
                </button>
              )}
              <SortTabs
                className="ml-auto"
                options={DEADLINE_SORTS}
                value={f.sort ?? "default"}
                onChange={(sort) => patch({ sort })}
              />
              <span className="w-full text-[13px] text-dim">{LEVELS.find((l) => l.value === f.level)?.desc}</span>
            </div>

            {error && (
              <div className="mb-3 flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                <span className="flex-none text-[13px] font-semibold text-danger">!</span>
                <span className="text-[13px] font-medium text-danger">{error}</span>
              </div>
            )}

            {results.length > 0 ? (
              <div className="overflow-hidden rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark">
                {results.map((p, i) => {
                  const anim = {
                    animation: `${rowAnim} .3s cubic-bezier(0.4,0,0.2,1) both`,
                    animationDelay: `${Math.min(i, 8) * 28}ms`,
                  };
                  return (
                    <div key={p.postingId} className="contents">
                      {/* JobCard 의 last:border-b-0 가 래퍼 안에서 늘 걸리므로 경계선은 래퍼가 그립니다 */}
                      <div style={anim} className="border-b border-hair last:border-b-0">
                        <JobCard posting={p} />
                      </div>
                      {i === bannerAt && (
                        <div style={anim} className="border-b border-hair bg-bg px-4 py-3 last:border-b-0">
                          {/* 배너 이미지와 같은 6:1 비율 — 화면 폭이 바뀌어도 잘리지 않아요. 640px 미만은 모바일 이미지 3:1 (7-15-6) */}
                          <div className="relative aspect-[3/1] overflow-hidden rounded-control border border-hair bg-surface sm:aspect-[6/1]">
                            <BannerLayer banner={listBanner} active mobile />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-card border border-hair bg-surface px-5 py-10 text-center sm:p-14 shadow-card dark:shadow-card-dark">
                <span className="inline-flex rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim">
                  0 RESULTS
                </span>
                <h2 className="mt-4 text-[22px] font-bold text-ink sm:text-[26px]">조건에 맞는 공고가 없습니다</h2>
                <p className="mx-auto mt-2 max-w-[44ch] text-[15px] leading-relaxed text-dim">
                  {f.query.trim()
                    ? `“${f.query.trim()}” 검색 결과가 없습니다. 다른 키워드로 찾거나 필터를 넓혀보세요.`
                    : "선택한 게임 타이틀·포지션·지역 조합에 등록된 공고가 아직 없습니다. 조건을 저장하면 새 공고가 올라올 때 알려드립니다."}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <Button onClick={reset} className="h-10">
                    필터 초기화
                  </Button>
                  <Button variant="ghost" className="h-10">
                    이 조건으로 알림 받기
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
