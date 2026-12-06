"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import {
  GAME_LOGO,
  LIST_GAMES,
  LIST_LEAGUES,
  LIST_SERVERS,
  ListClan,
  ListGame,
  ListServer,
  ListSort,
  ListTeam,
  ZONE_MIN_TEAMS,
} from "@/lib/clan-list";
import { RecruitListItem } from "@/lib/clan-recruit";
import { RecruitList } from "./RecruitList";
import { EntityAvatar } from "@/components/EntityAvatar";
import { SortKey } from "@/lib/list-sort";

const EASE = "cubic-bezier(0.4,0,0.2,1)";
// 정렬 이름은 messages "clans" 의 sort_rating · sort_active · sort_members
const SORTS: ListSort[] = ["rating", "active", "members"];
const chipCls = (on: boolean) =>
  `inline-flex h-8 items-center rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
  }`;
const logoStyle = (g: ListGame) => ({ backgroundImage: `url(${GAME_LOGO[g]})` });

type Row =
  | { head: true; label: string; range: "" | "top" | "start" | "placing"; n: number }
  | { head: false; clan: ListClan; team: ListTeam; rank: string; top: boolean; zone: "up" | "down" | null };

/** page="ranking": 게임 · 서버 · 리그를 하나씩 골라 순위표만 봅니다 (전체 없음) */
export function ClanList({ clans, page = "find", recruits = [], recruitSort = "default", canWrite = false }: { clans: ListClan[]; page?: "find" | "ranking" | "recruit"; recruits?: RecruitListItem[]; recruitSort?: SortKey; canWrite?: boolean }) {
  // 문구는 messages/*.json 의 "clans" (L-2b 영어 버전, #137). 리그 이름(티어) · 게임은 labels.ts
  const t = useTranslations("clans");
  const tr = t; // 팀 줄(ts.map((t) => …)) 안에서는 t 가 팀이라 tr 로 불러요
  const L = useLabel();
  const locale = useLocale() as Locale;
  const num = (n: number) => n.toLocaleString(locale === "en" ? "en-US" : "ko-KR");
  const activeAgo = (h: number) => (h < 1 ? t("activeNow") : h < 24 ? t("activeHours", { n: h }) : t("activeDays", { n: Math.floor(h / 24) }));
  const isRanking = page === "ranking";
  const isRecruit = page === "recruit";
  const [game, setGame] = useState<"ALL" | ListGame>(isRanking ? LIST_GAMES[0] : "ALL");
  const [server, setServer] = useState<"ALL" | ListServer>(isRanking ? LIST_SERVERS[0] : "ALL");
  const [leagueSel, setLeague] = useState("ALL");
  const [recOnly, setRecOnly] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<ListSort>("rating");
  const [view, setView] = useState<"cards" | "board">("cards");
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 900);
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);

  const g = game === "ALL" ? null : game;
  // 랭킹은 리그를 하나만 — 고르지 않았으면 그 게임 최상위 리그
  const lgNames = g ? LIST_LEAGUES[g].map(([n]) => n) : [];
  const league = isRanking ? (lgNames.includes(leagueSel) ? leagueSel : lgNames[lgNames.length - 1]) : leagueSel;
  const bump = () => setTick((x) => x + 1);
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;
  const mode = isRanking ? "board" : g ? view : "cards";

  // 게임을 고르면 그 게임 팀만 기준이 됩니다
  const teamsOf = (c: ListClan) => c.teams.filter((t) => (!g || t.game === g) && (server === "ALL" || t.server === server));
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const pass = (c: ListClan) => {
      // 대신 만든 미가입 클랜은 레이팅 · 리그가 없어서 순위표에서 빼요
      if (isRanking && c.managed) return false;
      const ts = teamsOf(c);
      if (!ts.length) return false;
      if (g && league !== "ALL" && !ts.some((t) => !t.placing && t.league === league)) return false;
      if (recOnly && !ts.some((t) => t.want)) return false;
      if (ql && !c.name.toLowerCase().includes(ql) && !c.tag.toLowerCase().includes(ql)) return false;
      return true;
    };
    const best = (c: ListClan) => Math.max(...teamsOf(c).map((t) => t.rating));
    return clans
      .filter(pass)
      .sort((a, b) => (sort === "rating" ? best(b) - best(a) : sort === "active" ? a.activeHours - b.activeHours : b.members - a.members));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clans, g, server, league, recOnly, q, sort]);

  // 순위표 — 리그별 묶음, 배치 중 팀은 맨 아래
  const rows = useMemo<Row[]>(() => {
    if (!g) return [];
    const out: Row[] = [];
    const ts = list.map((clan) => ({ clan, team: teamsOf(clan)[0] })).filter((x) => x.team);
    const placed = ts.filter((x) => !x.team.placing).sort((a, b) => b.team.rating - a.team.rating);
    const leagues = [...LIST_LEAGUES[g]].reverse();
    leagues.forEach(([name], i) => {
      const inL = placed.filter((x) => x.team.league === name);
      if (!inL.length) return;
      const top = i === 0;
      const bottom = i === leagues.length - 1;
      out.push({ head: true, label: name, range: top ? "top" : bottom ? "start" : "", n: inL.length });
      // 리그마다 1위부터 — 10팀 이상인 리그만 1위 승격 도전 · 최하위 강등권
      const zoned = inL.length >= ZONE_MIN_TEAMS;
      inL.forEach((x, k) => {
        const zone = zoned && !top && k === 0 ? "up" : zoned && !bottom && k === inL.length - 1 ? "down" : null;
        out.push({ head: false, ...x, rank: String(k + 1), top: k < 3, zone });
      });
    });
    const placing = ts.filter((x) => x.team.placing);
    if (placing.length) {
      if (!isRanking) {
        out.push({ head: true, label: "", range: "placing", n: placing.length });
        placing.forEach((x) => out.push({ head: false, ...x, rank: "—", top: false, zone: null }));
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, g, server, league]);

  const cols = wide ? "grid-cols-[56px_minmax(0,1.8fr)_110px_110px_80px_80px]" : "grid-cols-[28px_minmax(0,1fr)_64px_48px]";

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-[22px] pt-6 sm:px-6 sm:pt-8">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[260px] flex-1">
              <div role="tablist" className="mb-3.5 flex gap-4 sm:gap-5">
                {(
                  [
                    ["find", t("tabFind"), "/clans"],
                    ["ranking", t("tabRanking"), "/clans/ranking"],
                    ["recruit", t("tabRecruit"), "/clans/recruit"],
                  ] as const
                ).map(([v, label, href]) => {
                  const on = page === v;
                  return (
                    <Link
                      key={v}
                      href={href}
                      role="tab"
                      aria-selected={on}
                      className={`relative pb-2 text-[17px] tracking-[-0.01em] transition-colors duration-200 ease-lfall ${on ? "font-extrabold text-ink" : "font-semibold text-dim hover:text-ink"}`}
                    >
                      {label}
                      <span
                        className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent-fill transition-transform duration-[280ms] ease-lfall"
                        style={{ transform: on ? "scaleX(1)" : "scaleX(0)" }}
                      />
                    </Link>
                  );
                })}
              </div>
              <h1 className="text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink">{isRecruit ? t("tabRecruit") : isRanking ? t("tabRanking") : t("tabFind")}</h1>
              <p className="mt-2 text-[15px] text-dim [text-wrap:pretty]">
                {isRecruit ? t("descRecruit") : isRanking ? t("descRanking") : t("descFind")}
              </p>
            </div>
            <Link
              href="/me/clan/new"
              className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
            >
              {t("create")}
            </Link>
          </div>

          {!isRecruit && (
          <div className="mt-[22px] flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-dim">{t("game")}</span>
            {(isRanking ? LIST_GAMES : (["ALL", ...LIST_GAMES] as const)).map((v) => {
              const on = game === v;
              const n = clans.filter((c) => c.teams.some((t) => v === "ALL" || t.game === v)).length;
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    if (on) return;
                    setGame(v);
                    setLeague("ALL");
                    if (v === "ALL") setView("cards");
                    bump();
                  }}
                  className={`inline-flex h-10 items-center gap-2 rounded-control border pr-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                    v === "ALL" ? "pl-3" : "pl-1.5"
                  } ${on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair text-ink"}`}
                  style={on ? undefined : { background: "color-mix(in srgb, var(--surface) 80%, transparent)" }}
                >
                  {v !== "ALL" && <span className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={logoStyle(v)} />}
                  {v === "ALL" ? t("all") : L(v)}
                  <span className="tabular text-[13px] font-bold opacity-80">{n}</span>
                </button>
              );
            })}
          </div>
          )}
        </div>
      </section>

      {isRecruit ? (
        <RecruitList recruits={recruits} sort={recruitSort} canWrite={canWrite} />
      ) : (
      <main className="mx-auto grid w-full max-w-[1280px] content-start gap-4 px-4 pb-24 pt-5 sm:px-6">
        <div className="grid gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative block max-w-[420px] flex-[1_1_280px]">
              <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-dim">
                ⌕
              </span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="h-[42px] w-full rounded-control border border-hair bg-surface pl-[34px] pr-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
              />
            </label>

            {g && !isRanking && (
              <div className="relative ml-auto grid grid-cols-[repeat(2,minmax(84px,1fr))] rounded-control border border-hair bg-surface p-1">
                <span
                  aria-hidden
                  className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/2)] rounded-control bg-bg shadow-card transition-transform duration-[280ms] ease-lfall dark:shadow-card-dark"
                  style={{ transform: view === "board" ? "translateX(100%)" : "none" }}
                />
                {(
                  [
                    ["cards", t("viewCards")],
                    ["board", t("viewBoard")],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => {
                      if (view !== v) {
                        setView(v);
                        bump();
                      }
                    }}
                    className={`relative h-8 whitespace-nowrap px-3 text-[15px] font-bold transition-colors duration-200 ease-lfall ${view === v ? "text-ink" : "text-dim"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[13px] font-semibold text-dim">{t("server")}</span>
            {(isRanking ? LIST_SERVERS : (["ALL", ...LIST_SERVERS] as const)).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={server === v}
                onClick={() => {
                  if (server !== v) {
                    setServer(v);
                    bump();
                  }
                }}
                className={`tabular ${chipCls(server === v)}`}
              >
                {v === "ALL" ? t("all") : v}
              </button>
            ))}
            {g && (
              <>
                <span className="ml-3 mr-0.5 text-[13px] font-semibold text-dim">{t("league")}</span>
                {[...(isRanking ? [] : [["ALL", t("all")]]), ...LIST_LEAGUES[g].map(([n]) => [n, L(n)])].map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={league === v}
                    onClick={() => {
                      if (league !== v) {
                        setLeague(v);
                        bump();
                      }
                    }}
                    className={chipCls(league === v)}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
              {SORTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={sort === v}
                  onClick={() => {
                    if (sort !== v) {
                      setSort(v);
                      bump();
                    }
                  }}
                  className={`inline-flex h-8 items-center rounded-control px-2.5 text-[13px] font-bold transition-colors duration-200 ease-lfall hover:text-ink ${
                    sort === v ? "bg-surface-2 text-ink" : "text-dim"
                  }`}
                >
                  {t(`sort_${v}`)}
                </button>
              ))}
              <span className="tabular text-[13px] text-dim">{t("count", { n: list.length })}</span>
            </span>
          </div>
        </div>

        {isRanking && (
          <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]" style={{ animation: anim }}>
            <div className="grid gap-1 rounded-card border border-hair bg-surface px-4 py-3.5">
              <strong className="text-[15px] font-extrabold text-ink">{t("rule1Title")}</strong>
              <span className="text-[13px] leading-[1.55] text-dim">{t("rule1Body")}</span>
            </div>
            <div className="grid gap-1 rounded-card border border-accent-fill bg-accent-soft px-4 py-3.5">
              <strong className="text-[15px] font-extrabold text-accent">{t("rule2Title")}</strong>
              <span className="text-[13px] leading-[1.55] text-ink">{t("rule2Body", { n: ZONE_MIN_TEAMS })}</span>
            </div>
            <div className="grid gap-1 rounded-card border border-hair bg-surface px-4 py-3.5">
              <strong className="text-[15px] font-extrabold text-ink">{t("rule3Title")}</strong>
              <span className="text-[13px] leading-[1.55] text-dim">{t("rule3Body", { n: ZONE_MIN_TEAMS })}</span>
            </div>
          </div>
        )}

        {mode === "cards" && list.length > 0 && (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr))]">
            {list.map((c, i) => {
              const ts = teamsOf(c);
              const wants = [...new Set(ts.flatMap((t) => t.want ?? []))];
              return (
                <Link
                  key={`${c.clanId}-${tick}`}
                  href={`/clans/${c.clanId}`}
                  className="flex flex-col gap-3 rounded-card border border-hair bg-surface p-4 transition-[border-color,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill"
                  style={{ animation: anim, animationDelay: `${Math.min(i, 8) * 30}ms` }}
                >
                  <div className="flex items-start gap-3">
                    <EntityAvatar
                      src={c.logoUrl}
                      fallback={c.tag.slice(0, 4)}
                      className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-card border border-hair bg-bg text-[15px] font-black tracking-[.02em] text-accent"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="tabular flex-none text-[13px] font-extrabold tracking-[.04em] text-dim">[{c.tag}]</span>
                        <span className="truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink">{c.name}</span>
                        {!c.managed && <span className="flex-none rounded-badge bg-accent-soft px-[7px] py-px text-[13px] font-bold text-accent">{t("verified")}</span>}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[15px] leading-normal text-dim">{c.intro}</p>
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    {ts.map((t) => (
                      <div key={t.game} className="flex min-w-0 items-center gap-2.5 rounded-control border border-hair bg-bg px-2.5 py-2">
                        <span className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={logoStyle(t.game)} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="text-[15px] font-bold text-ink">{L(t.game)}</span>
                            <span className="tabular text-[13px] text-dim">{t.server}</span>
                          </span>
                          {!c.managed && (
                            <span className="tabular block text-[13px] text-dim">
                              {t.placing
                                ? tr("placingGames", { n: t.wins + t.losses })
                                : `${tr("ratingLine", { rating: num(t.rating), wins: t.wins, losses: t.losses })}${t.want ? ` · ${tr("recruiting")}` : ""}`}
                            </span>
                          )}
                        </span>
                        {(t.placing || t.league) && (
                          <span className="flex-none rounded-badge bg-surface-2 px-[7px] py-px text-[13px] font-bold text-ink">
                            {t.placing ? tr("placing") : L(t.league)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-hair pt-3 text-[13px] text-dim">
                    {c.managed ? (
                      <span>{t("joinViaLink")}</span>
                    ) : (
                      <>
                        <span className="tabular">
                          {t.rich("members", { n: c.members, b: (chunks) => <strong className="font-extrabold text-ink">{chunks}</strong> })}
                        </span>
                        <span className="tabular">{activeAgo(c.activeHours)}</span>
                      </>
                    )}
                    {wants.length > 0 && (
                      <span className="ml-auto inline-flex flex-wrap items-center gap-1">
                        <span className="h-[7px] w-[7px] rounded-full bg-accent-fill" />
                        <span className="font-bold text-accent">{t("recruiting")}</span>
                        <span className="text-ink">{wants.map((w) => L(w)).join(" · ")}</span>
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {mode === "board" && list.length > 0 && (
          <div className="overflow-hidden rounded-card border border-hair bg-surface" style={{ animation: anim }}>
            <div className={`grid items-center gap-2 border-b border-hair bg-surface-2 px-3 py-2.5 sm:gap-3 sm:px-4 text-[13px] font-bold text-dim ${cols}`}>
              <span>{t("colRank")}</span>
              <span>{t("colClan")}</span>
              <span>{t("colRating")}</span>
              {wide && (
                <>
                  <span>{t("colRecord")}</span>
                  <span>{t("colMembers")}</span>
                </>
              )}
              <span className="text-right">{t("colRecruit")}</span>
            </div>
            {rows.map((r, i) =>
              r.head ? (
                <div key={`h-${r.label || r.range}`} className={`flex items-center gap-2 bg-bg px-3 pb-1.5 pt-2.5 sm:px-4 ${i ? "border-t border-hair" : ""}`}>
                  <span className="rounded-badge bg-accent-soft px-2 py-0.5 text-[13px] font-extrabold text-accent">{r.range === "placing" ? t("placing") : t("leagueName", { name: L(r.label) })}</span>
                  <span className="tabular text-[13px] text-dim">
                    {t("teams", { n: r.n })}
                    {r.range && ` · ${t(`range_${r.range}`)}`}
                  </span>
                </div>
              ) : (
                <Link
                  key={`${r.clan.clanId}-${tick}`}
                  href={`/clans/${r.clan.clanId}`}
                  className={`tabular grid items-center gap-2 border-t border-hair px-3 py-3 sm:gap-3 sm:px-4 transition-colors duration-200 ease-lfall hover:bg-surface-2 ${cols}`}
                  style={{ animation: anim, animationDelay: `${Math.min(i, 10) * 20}ms` }}
                >
                  <span className={`text-[17px] font-extrabold ${r.top ? "text-accent" : "text-ink"}`}>{r.rank}</span>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <EntityAvatar
                      src={r.clan.logoUrl}
                      fallback={r.clan.tag.slice(0, 4)}
                      className="flex h-9 w-9 flex-none items-center max-sm:hidden justify-center rounded-control border border-hair bg-bg text-[13px] font-black text-accent"
                    />
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="flex-none text-[13px] font-extrabold tracking-[.04em] text-dim">[{r.clan.tag}]</span>
                        <span className="truncate text-[15px] font-bold text-ink">{r.clan.name}</span>
                        {r.zone && (
                          <span
                            className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-extrabold ${r.zone === "up" ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}
                          >
                            {r.zone === "up" ? t("zoneUp") : t("zoneDown")}
                          </span>
                        )}
                      </span>
                      <span className="block text-[13px] text-dim">
                        {r.team.server} · {r.clan.teams.length > 1 ? t("multiGame") : t("singleGame")}
                      </span>
                    </span>
                  </span>
                  <span className="text-[15px] font-extrabold text-ink sm:text-[17px]">{r.team.placing ? t("placing") : num(r.team.rating)}</span>
                  {wide && (
                    <>
                      <span className="text-[13px] text-dim">
                        {t("record", { wins: r.team.wins, losses: r.team.losses })}
                      </span>
                      <span className="text-[13px] text-dim">{t("membersShort", { n: r.clan.members })}</span>
                    </>
                  )}
                  <span className={`justify-self-end text-[13px] font-bold ${r.team.want ? "text-accent" : "text-dim"}`}>{r.team.want ? t("recruiting") : "—"}</span>
                </Link>
              )
            )}
          </div>
        )}

        {list.length === 0 && (
          <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
            <div className="text-[17px] font-extrabold text-ink">{t("emptyTitle")}</div>
            <p className="mt-1.5 text-[15px] text-dim">{t("emptyHint")}</p>
          </div>
        )}
      </main>
      )}
    </>
  );
}
