"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { RECRUIT_ACTS, RECRUIT_CONDS, RecruitCond, RecruitListItem } from "@/lib/clan-recruit";
import { GAME_LOGO, LIST_GAMES, LIST_SERVERS, ListGame } from "@/lib/clan-list";
import { EntityAvatar } from "@/components/EntityAvatar";
import { SortTabs } from "@/components/ui/SortTabs";
import { LATEST_SORTS, SortKey } from "@/lib/list-sort";

const EASE = "cubic-bezier(0.4,0,0.2,1)";
const chipCls = (on: boolean) =>
  `inline-flex h-8 items-center rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
  }`;

const dLeftOf = (closesAt: string | null) => {
  if (!closesAt) return null;
  const [y, m, d] = closesAt.split("-").map(Number);
  const t = new Date();
  return Math.max(0, Math.round((+new Date(y, m - 1, d) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000));
};

/** 클랜원 모집 탭 — 클랜 전체 단위 모집 글 목록 */
export function RecruitList({ recruits, sort, canWrite }: { recruits: RecruitListItem[]; sort: SortKey; canWrite: boolean }) {
  // 정렬은 서버가 함 — 바꾸면 주소 ?sort= 만 바꿔 다시 받아 와요 (거르기는 화면에서 그대로)
  // 문구는 messages/*.json 의 "recruits" (L-2b 영어 버전, #137). 활동 · 조건 이름은 labels.ts
  const t = useTranslations("recruits");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const postedAgo = (iso: string) => {
    const h = Math.max(0, Math.floor((Date.now() - +new Date(iso)) / 3600_000));
    return h < 1 ? t("postedNow") : h < 24 ? t("postedHours", { n: h }) : t("postedDays", { n: Math.floor(h / 24) });
  };
  const router = useRouter();
  const pathname = usePlainPathname();
  const [pending, startTransition] = useTransition();
  const pickSort = (v: SortKey) => {
    startTransition(() => router.replace(localePath(v === "popular" ? `${pathname}?sort=popular` : pathname, locale), { scroll: false }));
    bump();
  };
  const [game, setGame] = useState<"ALL" | ListGame>("ALL");
  const [server, setServer] = useState<"ALL" | (typeof LIST_SERVERS)[number]>("ALL");
  const [act, setAct] = useState("ALL");
  const [cond, setCond] = useState<"ALL" | RecruitCond>("ALL");
  const [q, setQ] = useState("");
  // 640px 미만은 서버 · 활동 · 조건 칩을 「필터」 버튼 뒤로 접습니다
  const [filterOpen, setFilterOpen] = useState(false);
  const picked = [server, act, cond].filter((v) => v !== "ALL").length;
  const [tick, setTick] = useState(0);
  const bump = () => setTick((x) => x + 1);
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return recruits
      .filter((r) => {
        if (game !== "ALL" && !r.games.includes(game)) return false;
        if (server !== "ALL" && !r.servers.includes(server)) return false;
        if (act !== "ALL" && !r.activities.includes(act)) return false;
        if (cond !== "ALL" && !r.conditions.includes(cond)) return false;
        if (ql && ![r.name, r.tag, r.title, ...r.extraGames].join(" ").toLowerCase().includes(ql)) return false;
        return true;
      })
      // 인기순은 서버 순서 그대로, 최신순은 게시 시각순 (목업도)
      .sort((a, b) => (sort === "popular" ? 0 : b.postedAt.localeCompare(a.postedAt)));
  }, [recruits, game, server, act, cond, q, sort]);

  return (
    <main className="mx-auto grid w-full max-w-[1280px] content-start gap-4 px-4 pb-24 pt-5 sm:px-6">
      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] font-bold text-dim">{t("game")}</span>
          {(["ALL", ...LIST_GAMES] as const).map((v) => {
            const on = game === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (!on) {
                    setGame(v);
                    bump();
                  }
                }}
                className={`inline-flex h-10 items-center gap-2 rounded-control border pr-3 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                  v === "ALL" ? "pl-3" : "pl-1.5"
                } ${on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"}`}
              >
                {v !== "ALL" && (
                  <span className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={{ backgroundImage: `url(${GAME_LOGO[v]})` }} />
                )}
                {v === "ALL" ? t("all") : L(v)}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative block max-w-[420px] flex-[1_1_200px]">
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
          <button
            type="button"
            aria-expanded={filterOpen}
            onClick={() => setFilterOpen((o) => !o)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall sm:hidden ${
              filterOpen || picked ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
            }`}
          >
            {t("filters")}
            {picked > 0 && <span className="tabular text-[13px]">{picked}</span>}
          </button>
          {canWrite && (
            <Link
              href="/clans/recruit/new"
              className="ml-auto inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
            >
              + {t("write")}
            </Link>
          )}
        </div>
        <div className={`${filterOpen ? "flex" : "hidden"} flex-wrap items-center gap-1.5 sm:flex`}>
          <span className="mr-0.5 text-[13px] font-semibold text-dim">{t("server")}</span>
          {(["ALL", ...LIST_SERVERS] as const).map((v) => (
            <button key={v} type="button" aria-pressed={server === v} onClick={() => server !== v && (setServer(v), bump())} className={`tabular ${chipCls(server === v)}`}>
              {v === "ALL" ? t("all") : v}
            </button>
          ))}
          <span className="ml-3 mr-0.5 text-[13px] font-semibold text-dim">{t("activity")}</span>
          {["ALL", ...RECRUIT_ACTS].map((v) => (
            <button key={v} type="button" aria-pressed={act === v} onClick={() => act !== v && (setAct(v), bump())} className={chipCls(act === v)}>
              {v === "ALL" ? t("all") : L(v)}
            </button>
          ))}
          <span className="ml-3 mr-0.5 text-[13px] font-semibold text-dim">{t("condition")}</span>
          {([["ALL", t("all")], ...RECRUIT_CONDS] as [string, string][]).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={cond === v} onClick={() => cond !== v && (setCond(v as typeof cond), bump())} className={chipCls(cond === v)}>
              {L(l)}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-1.5">
            <SortTabs options={LATEST_SORTS} value={sort} onChange={pickSort} className={pending ? "opacity-60" : ""} />
            <span className="tabular text-[13px] text-dim">{t("count", { n: list.length })}</span>
          </span>
        </div>
      </div>

      <p className="text-[13px] text-dim">{t("intro")}</p>

      {list.length > 0 ? (
        <div className="overflow-hidden rounded-card border border-hair bg-surface">
          {list.map((r, i) => {
            const dLeft = dLeftOf(r.closesAt);
            const soon = dLeft !== null && dLeft <= 7;
            return (
              <Link
                key={`${r.recruitId}-${tick}`}
                href={`/clans/recruit/${r.recruitId}`}
                className={`flex items-center gap-3 p-3.5 transition-colors sm:gap-3.5 sm:p-4 duration-200 ease-lfall hover:bg-surface-2 ${i ? "border-t border-hair" : ""}`}
                style={{ animation: anim, animationDelay: `${Math.min(i, 8) * 30}ms` }}
              >
                <EntityAvatar
                  src={r.logoUrl}
                  fallback={r.tag}
                  className="flex h-12 w-12 flex-none items-center max-sm:hidden justify-center rounded-control border border-hair bg-bg text-[13px] font-black tracking-[-0.02em] text-accent"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                    <span className="tabular flex-none font-extrabold tracking-[.04em] text-dim">[{r.tag}]</span>
                    <span className="min-w-0 truncate font-bold text-ink">{r.name}</span>
                    <span className="min-w-0 truncate text-dim">· {[...r.games.map((g) => L(g)), ...r.extraGames].join(" · ")}</span>
                  </div>
                  <div className="mt-[3px] truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink">{r.title}</div>
                  <div className="mt-1.5 flex flex-wrap gap-x-1.5 gap-y-1">
                    {r.activities.map((a) => (
                      <span key={a} className={`rounded-badge border px-2 py-px text-[13px] font-bold ${act === a ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"}`}>
                        {L(a)}
                      </span>
                    ))}
                    {RECRUIT_CONDS.filter(([v]) => r.conditions.includes(v)).map(([v, l]) => (
                      <span key={v} className={`rounded-badge border px-2 py-px text-[13px] font-bold ${cond === v ? "border-accent-fill bg-accent-soft text-accent" : "border-transparent bg-surface-2 text-dim"}`}>
                        {L(l)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="grid flex-none justify-items-end gap-1.5">
                  <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${soon ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}>{dLeft === null ? t("always") : `D-${dLeft}`}</span>
                  <span className="tabular text-[13px] text-dim max-sm:hidden">{postedAgo(r.postedAt)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
          <div className="text-[17px] font-extrabold text-ink">{t("emptyTitle")}</div>
          <p className="mt-1.5 text-[15px] text-dim">{t("emptyHint")}</p>
        </div>
      )}
    </main>
  );
}
