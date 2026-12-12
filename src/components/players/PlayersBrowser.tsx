"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { GameTitle, PlayerSummary, PostingKind, PostingLevel } from "@/lib/types";
import { GAMES, POSITIONS, REGIONS, STAFF_POSITIONS, TIERS } from "@/lib/postings";
import {
  EMPTY_PLAYER_FILTERS,
  PlayerFilters,
  hasActivePlayerFilters,
  matchesPlayerExcept,
  playerSearchParams,
  positionWithSubs,
  rankExtras,
} from "@/lib/players";
import { Select } from "@/components/ui/Select";
import { SortTabs } from "@/components/ui/SortTabs";
import { LATEST_SORTS } from "@/lib/list-sort";
import { glow } from "@/lib/home";
import { EntityAvatar } from "@/components/EntityAvatar";
import { CharacterChips, charactersOf } from "@/components/CharacterChips";

const ANIMS = ["lf-in-a", "lf-in-b", "lf-in-c"];


export function PlayersBrowser({
  players,
  initialFilters = EMPTY_PLAYER_FILTERS,
}: {
  players: PlayerSummary[];
  initialFilters?: PlayerFilters;
}) {
  // 문구는 messages/*.json 의 "players" (L-2a 영어 버전, #135)
  const t = useTranslations("players");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePlainPathname();
  const [, startTransition] = useTransition();
  const [f, setF] = useState<PlayerFilters>(initialFilters);
  const [warnGame, setWarnGame] = useState(false);
  // 좁은 화면(1024px 미만)에서 필터 칸 열림 여부 — 넓은 화면은 늘 보입니다
  const [filtersOpen, setFiltersOpen] = useState(false);

  // 필터 → URL. 공유·뒤로가기가 동작하고, 서버 필터링 단계에서는 이 이동이 곧 재조회입니다.
  useEffect(() => {
    const qs = playerSearchParams(f).toString();
    const next = localePath(qs ? `${pathname}?${qs}` : pathname, locale);
    if (next === window.location.pathname + window.location.search) return;
    startTransition(() => router.replace(next, { scroll: false }));
  }, [f, pathname, router]);

  const patch = (next: Partial<PlayerFilters>) => {
    setF((prev) => ({ ...prev, ...next }));
    setWarnGame(false);
  };

  const isStaff = f.kind === "STAFF";
  const results = players.filter(matchesPlayerExcept(f));

  // 필터 조합이 바뀔 때마다 다른 keyframes 이름이 걸려야 등장 애니메이션이 재생됩니다
  const rowAnim = useMemo(() => {
    const sig = [f.kind, f.game, f.position, f.tier, f.region, f.levels.join(","), f.openOnly, f.query, f.sort].join("|");
    let h = 0;
    for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) % 9973;
    return ANIMS[h % ANIMS.length];
  }, [f]);

  const positionOptions = isStaff ? STAFF_POSITIONS : f.game === "all" ? [] : POSITIONS[f.game];
  const tierOptions = isStaff || f.game === "all" ? [] : TIERS[f.game];

  const kindCounts = (["PLAYER", "STAFF"] as PostingKind[]).map((value) => ({
    value,
    label: value === "PLAYER" ? t("kindPLAYER") : t("kindSTAFF"),
    count: players.filter(matchesPlayerExcept(f, ["kind"])).filter((p) => p.kind === value).length,
  }));

  const hasFilters = hasActivePlayerFilters(f);

  const picksLabel = (p: PlayerSummary) =>
    p.kind === "STAFF"
      ? t("picksStaff")
      : p.gameTitle === "발로란트"
        ? t("picksAgents")
        : p.gameTitle === "리그 오브 레전드"
          ? t("picksChampions")
          : t("picksHeroes");

  // "감시자 (전략가 · 척후대 가능)" → "Sentinel (also Controller · Initiator)"
  const position = (p: PlayerSummary) => positionWithSubs(p.position, p.subPositions, L, (list) => t("subsWrap", { list }));

  const reset = () => {
    setF({ ...EMPTY_PLAYER_FILTERS, kind: f.kind, sort: f.sort }); // 정렬은 그대로
    setWarnGame(false);
  };

  return (
    <>
      {/* 상단 띠 — accent 글로우 */}
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={glow("40% 120% at 8% 0%", "35% 100% at 92% 100%")}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-7 sm:px-6 sm:pb-9 sm:pt-10">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className="inline-flex items-center rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                {isStaff ? t("eyebrowStaff") : t("eyebrowPlayer")}
              </span>
              <h1 className="mt-3 text-[26px] font-extrabold sm:text-[32px] tracking-tighter text-ink">{t("title")}</h1>
              <p className="mt-1.5 text-[15px] text-dim">
                {t("description")}
              </p>
            </div>
            <Link
              href="/postings/new"
              className="ml-auto inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              style={{
                boxShadow:
                  "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)",
              }}
            >
              {t("newPosting")}
            </Link>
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
            {t("filters")}
            {hasFilters && (
              <span className="rounded-badge bg-accent-soft px-1.5 py-0.5 text-[12px] font-semibold text-accent">{t("filtersActive")}</span>
            )}
            <span className="ml-auto text-[13px] text-dim">{filtersOpen ? t("collapse") : t("expand")}</span>
          </button>
          {/* z-20: 스크롤해도 붙어 있는 사이드바의 드롭다운이 목록 위로 열리도록 */}
          <aside
            className={`${filtersOpen ? "grid" : "hidden"} relative z-20 gap-5 lg:sticky lg:top-[88px] lg:grid lg:w-[248px] lg:flex-none rounded-card border border-hair bg-surface p-[18px] shadow-card dark:shadow-card-dark`}
          >
            <div className="flex items-center gap-2">
              <strong className="text-[17px] font-bold text-ink">{t("filters")}</strong>
              {hasFilters && (
                <button type="button" onClick={reset} className="ml-auto text-[13px] font-semibold text-accent">
                  {t("reset")}
                </button>
              )}
            </div>

            <div>
              <div className="mb-2 text-[13px] font-bold tracking-[0.02em] text-dim">{t("kind")}</div>
              <div className="relative flex gap-1 rounded-control bg-surface-2 p-1">
                <span
                  className="absolute bottom-1 left-1 top-1 w-[calc(50%-6px)] rounded-control bg-bg shadow-card transition-transform duration-300 ease-lfall dark:shadow-card-dark"
                  style={{ transform: isStaff ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
                />
                {kindCounts.map((k) => (
                  <button
                    key={k.value}
                    type="button"
                    onClick={() => patch({ kind: k.value, position: "all", tier: "all" })}
                    className={`relative inline-flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                      f.kind === k.value ? "text-ink" : "text-dim"
                    }`}
                  >
                    {k.label}
                    <span className="tabular text-[13px] opacity-70">{k.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-bold tracking-[0.02em] text-dim">{t("level")}</div>
              <div className="flex gap-1.5">
                {(["PRO", "AMATEUR"] as PostingLevel[]).map((value) => {
                  const active = f.levels.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        patch({ levels: active ? f.levels.filter((v) => v !== value) : [...f.levels, value] })
                      }
                      className={`inline-flex h-[34px] flex-1 items-center justify-center whitespace-nowrap rounded-control px-3 text-[15px] font-semibold transition-[border-color] duration-200 ease-lfall ${
                        active
                          ? "border border-transparent bg-accent-fill text-accent-fill-ink"
                          : "border border-hair bg-surface text-dim hover:border-accent-fill"
                      }`}
                    >
                      {L(value === "PRO" ? "프로" : "아마추어")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3.5">
              <div className="grid gap-1.5">
                <span className="text-[13px] font-semibold text-dim">{t("game")}</span>
                <Select
                  surface
                  accentWhenDirty
                  id="pf-game"
                  value={f.game}
                  dirty={f.game !== "all"}
                  onChange={(v) => patch({ game: v as "all" | GameTitle, position: "all", tier: "all" })}
                  options={[{ value: "all", label: t("allGames") }, ...GAMES.map((g) => ({ value: g, label: L(g) }))]}
                />
              </div>
              <div className="grid gap-1.5">
                <span className="text-[13px] font-semibold text-dim">{isStaff ? t("role") : t("position")}</span>
                <Select
                  surface
                  accentWhenDirty
                  id="pf-position"
                  value={f.position}
                  dirty={f.position !== "all"}
                  locked={!isStaff && f.game === "all"}
                  invalid={warnGame}
                  onLockedClick={() => setWarnGame(true)}
                  onChange={(v) => patch({ position: v })}
                  options={[
                    { value: "all", label: isStaff ? t("allRoles") : t("allPositions") },
                    ...positionOptions.map((p) => ({ value: p, label: L(p) })),
                  ]}
                />
              </div>
              {!isStaff && (
                <div className="grid gap-1.5">
                  <span className="text-[13px] font-semibold text-dim">{t("tier")}</span>
                  <Select
                    surface
                    accentWhenDirty
                    id="pf-tier"
                    value={f.tier}
                    dirty={f.tier !== "all"}
                    locked={f.game === "all"}
                    invalid={warnGame}
                    onLockedClick={() => setWarnGame(true)}
                    onChange={(v) => patch({ tier: v })}
                    options={[{ value: "all", label: t("allTiers") }, ...tierOptions.map((v) => ({ value: v, label: L(v) }))]}
                  />
                </div>
              )}
              {warnGame && (
                <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
                  <span className="tabular flex-none text-[13px] font-semibold text-danger">!</span>
                  <span className="text-[13px] font-medium text-danger">{t("pickGameFirst")}</span>
                </div>
              )}
              <div className="grid gap-1.5">
                <span className="text-[13px] font-semibold text-dim">{t("region")}</span>
                <Select
                  surface
                  accentWhenDirty
                  id="pf-region"
                  value={f.region}
                  dirty={f.region !== "all"}
                  onChange={(v) => patch({ region: v })}
                  options={[{ value: "all", label: t("allRegions") }, ...REGIONS.map((r) => ({ value: r, label: L(r) }))]}
                />
              </div>
            </div>

            <div className="border-t border-hair pt-4">
              <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[15px] text-dim">
                <input
                  type="checkbox"
                  checked={f.openOnly}
                  onChange={(e) => patch({ openOnly: e.target.checked })}
                  className="m-0 h-4 w-4 accent-[var(--accent-fill)]"
                />
                {t("openOnly")}
              </label>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <input
              type="search"
              value={f.query}
              onChange={(e) => patch({ query: e.target.value })}
              placeholder={t("searchPlaceholder")}
              className="mb-3 h-10 w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            />

            <div className="mb-3 flex flex-wrap items-baseline gap-2.5">
              <span className="text-[15px] text-dim">
                {t.rich("total", {
                  count: results.length,
                  b: (chunks) => <strong className="tabular text-ink">{chunks}</strong>,
                })}
              </span>
              {hasFilters && (
                <button type="button" onClick={reset} className="p-0 text-[15px] font-semibold text-accent underline">
                  {t("resetFilters")}
                </button>
              )}
              {/* 서버가 정렬해서 줌 — 바꾸면 주소 ?sort= 가 바뀌어 다시 받아 와요 (목업은 순서 그대로) */}
              <SortTabs
                className="ml-auto"
                options={LATEST_SORTS}
                value={f.sort ?? "default"}
                onChange={(sort) => patch({ sort })}
              />
            </div>

      {results.length > 0 ? (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
          {results.map((p, i) => (
            <Link
              key={p.playerId}
              href={`/players/${p.playerId}`}
              style={{
                animation: `${rowAnim} .3s cubic-bezier(0.4,0,0.2,1) both`,
                animationDelay: `${Math.min(i, 8) * 28}ms`,
              }}
              className="block rounded-card border border-hair bg-surface p-4 shadow-card sm:p-[18px] transition-[border-color] duration-200 ease-lfall hover:border-accent-fill dark:shadow-card-dark"
            >
              <div className="flex items-start gap-3.5">
                <EntityAvatar className="tabular flex h-12 w-12 flex-none items-center justify-center rounded-control border border-hair bg-surface-2 text-[15px] font-bold text-dim" src={p.avatarUrl} game={p.gameTitle} fallback={p.nickname.slice(0, 2).toUpperCase()} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <strong className="truncate text-[17px] font-bold text-ink">{p.nickname}</strong>
                    {p.openToOffers && (
                      <span className="flex-none rounded-badge bg-accent-soft px-1.5 py-0.5 text-[13px] font-semibold text-accent">
                        {t("openBadge")}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[15px] text-dim">
                    {p.kind === "STAFF" ? t("staffLine", { role: L(p.position), career: L(p.career) }) : `${position(p)} · ${L(p.tier)}`}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center rounded-badge border border-transparent bg-accent-fill px-2.5 py-1 text-[13px] font-semibold text-accent-fill-ink">
                  {L(p.level === "PRO" ? "프로" : "아마추어")}
                </span>
                <span className="inline-flex items-center rounded-badge border border-transparent bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">
                  {L(p.gameTitle)}
                </span>
                {[p.position, p.region].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center rounded-badge border border-hair bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-dim"
                  >
                    {L(label)}
                  </span>
                ))}
              </div>

              <div className="mt-3.5 flex gap-3 border-t border-hair pt-3.5">
                {/* 티어는 줄이지 않고, 남는 폭을 칩 칸이 씀 */}
                <div className="max-w-[50%] flex-none">
                  <div className="text-[13px] text-dim">{p.kind === "STAFF" ? t("career") : t("currentTier")}</div>
                  <div className="mt-0.5 truncate text-[15px] font-semibold text-ink">{L(p.tier)}</div>
                  {/* 랭크 점수 · 서버 — 선수 줄에 값이 있을 때만 (#174) */}
                  {p.kind !== "STAFF" &&
                    (() => {
                      const rx = rankExtras(p.gameTitle, p.tier, p.rankPoints, p.rankServer);
                      const line = [rx.points, rx.server && L(rx.server)].filter(Boolean).join(" · ");
                      return line ? <div className="mt-0.5 truncate text-[13px] text-dim">{line}</div> : null;
                    })()}
                </div>
                {/* 비워두면 이 칸을 접습니다. 선수는 캐릭터 칩 (#151), 스태프는 주요 업무 글 */}
                {p.kind === "STAFF"
                  ? p.picks?.trim() && (
                      <div className="min-w-0">
                        <div className="text-[13px] text-dim">{picksLabel(p)}</div>
                        <div className="mt-0.5 truncate text-[15px] font-semibold text-ink">{p.picks}</div>
                      </div>
                    )
                  : charactersOf(p.gameTitle, p.characters, p.picks).length > 0 && (
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] text-dim">{picksLabel(p)}</div>
                        <div className="mt-1">
                          <CharacterChips small oneLine list={charactersOf(p.gameTitle, p.characters, p.picks)} />
                        </div>
                      </div>
                    )}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-card border border-hair bg-surface px-5 py-10 text-center sm:px-6 sm:py-14 shadow-card dark:shadow-card-dark">
          <div className="text-[17px] font-bold text-ink">{t("emptyTitle")}</div>
          <p className="mx-auto mb-[18px] mt-2 max-w-[380px] text-[15px] leading-relaxed text-dim">
            {t("emptyHint")}
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            {t("resetFilters")}
          </button>
        </div>
      )}
          </div>
        </div>
      </main>
    </>
  );
}
