"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { tournaments } from "@/lib/api";
import { BADGE_LABEL, GAME_LABEL, GAME_OF, gameNameOf, TournamentBadge, TournamentCard, TournamentFilter, TournamentGame, TOURNAMENT_GAMES } from "@/lib/tournaments";
import { EntityAvatar } from "@/components/EntityAvatar";
import { SortTabs } from "@/components/ui/SortTabs";
import { DEADLINE_SORTS } from "@/lib/list-sort";
import { ShareTournamentButton } from "./ShareTournamentButton";

const EASE = "cubic-bezier(0.4,0,0.2,1)";
const chipCls = (on: boolean) =>
  `inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
  }`;

// "ALL" 이름은 messages "tournaments.all", 나머지는 BADGE_LABEL → labels.ts
const BADGES: ("ALL" | TournamentBadge)[] = ["ALL", "HOST", "REPORT"];

/** ISO → 보는 사람 시간대 "12.07 (토) 23:59" · 영어 "Dec 7 (Sat) 23:59" */
export function shortDate(iso: string, withTime = false, locale: Locale = "ko") {
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, "0");
  const time = withTime ? ` ${p(d.getHours())}:${p(d.getMinutes())}` : "";
  if (locale === "en") {
    const md = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
    const dow = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d);
    return `${md} (${dow})${time}`;
  }
  const day = "일월화수목금토"[d.getDay()];
  return `${p(d.getMonth() + 1)}.${p(d.getDate())} (${day})${time}`;
}

/** 신청 마감까지 남은 날 (보는 사람 날짜 기준) — 오늘이면 0 */
export function daysLeft(iso: string) {
  const d = new Date(iso);
  const t = new Date();
  return Math.round((+new Date(d.getFullYear(), d.getMonth(), d.getDate()) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86_400_000);
}

/** 대회 일정 "12.15 (화) ~ 12.16 (수)" — 없으면 null */
export function periodOf(t: { startsAt?: string; endsAt?: string }, locale: Locale = "ko") {
  if (!t.startsAt && !t.endsAt) return null;
  const s = (v: string) => shortDate(v, false, locale);
  if (t.startsAt && t.endsAt) return `${s(t.startsAt)} ~ ${s(t.endsAt)}`;
  if (locale === "en") return t.startsAt ? `Starts ${s(t.startsAt)}` : `Ends ${s(t.endsAt!)}`;
  return t.startsAt ? `${s(t.startsAt)} 시작` : `${s(t.endsAt!)} 종료`;
}

/** 마감 칸 — 취소 > 마감 > D-n */
export function DeadlineTag({ t }: { t: Pick<TournamentCard, "signupEndsAt" | "closed" | "canceled"> }) {
  const tr = useTranslations("tournaments");
  if (t.canceled) return <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-extrabold text-dim">{tr("canceled")}</span>;
  if (t.closed) return <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-extrabold text-dim">{tr("closed")}</span>;
  const d = daysLeft(t.signupEndsAt);
  return (
    <span className={`tabular rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${d <= 3 ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}>
      {d <= 0 ? tr("closesToday") : `D-${d}`}
    </span>
  );
}

export function BadgeTag({ badge }: { badge: TournamentBadge }) {
  const L = useLabel();
  return (
    <span className={`flex-none rounded-badge px-2 py-px text-[13px] font-bold ${badge === "HOST" ? "bg-accent-soft text-accent" : "border border-hair bg-bg text-dim"}`}>
      {L(BADGE_LABEL[badge])}
    </span>
  );
}

/** 대회 목록 — 필터는 주소에 두고 서버가 거름. 「더 보기」는 다음 묶음을 이어 붙임 */
export function TournamentList({
  filter,
  initial,
  total,
  error,
  pageSize,
}: {
  filter: TournamentFilter;
  initial: TournamentCard[];
  total: number;
  error: string | null;
  pageSize: number;
}) {
  // 문구는 messages/*.json 의 "tournaments" (L-2b 영어 버전, #137)
  const tr = useTranslations("tournaments");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePlainPathname();
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [moreError, setMoreError] = useState(false);

  /** 필터 하나 바꾸기 → 주소만 바꾸고 서버 화면이 다시 받아요 */
  const go = (patch: Partial<TournamentFilter>) => {
    const f = { ...filter, ...patch };
    const qs = new URLSearchParams();
    if (f.badge) qs.set("badge", f.badge);
    if (f.game) qs.set("game", f.game);
    if (f.excludeClosed) qs.set("open", "1");
    if (f.sort && f.sort !== "default") qs.set("sort", f.sort);
    const s = qs.toString();
    router.replace(localePath(s ? `${pathname}?${s}` : pathname, locale), { scroll: false });
  };

  const more = async () => {
    setLoading(true);
    setMoreError(false);
    try {
      const next = await tournaments.list({ ...filter, page: page + 1, size: pageSize });
      setItems((xs) => [...xs, ...next.content.filter((n) => !xs.some((x) => x.id === n.id))]);
      setPage((p) => p + 1);
    } catch {
      setMoreError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto grid w-full max-w-[1280px] content-start gap-4 px-4 pb-24 pt-5 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{tr("title")}</h1>
          <p className="mt-1 text-[15px] text-dim">{tr("description")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareTournamentButton />
          <Link
            href="/tournaments/new"
            className="inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
          >
            + {tr("post")}
          </Link>
        </div>
      </div>

      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {BADGES.map((v) => {
            const on = (filter.badge ?? "ALL") === v;
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => !on && go({ badge: v === "ALL" ? undefined : v })} className={chipCls(on)}>
                {v === "ALL" ? tr("all") : L(BADGE_LABEL[v])}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] font-bold text-dim">{tr("game")}</span>
          {(["ALL", ...TOURNAMENT_GAMES] as ("ALL" | TournamentGame)[]).map((v) => {
            const on = (filter.game ?? "ALL") === v;
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => !on && go({ game: v === "ALL" ? undefined : v })} className={chipCls(on)}>
                {v === "ALL" ? tr("all") : L(GAME_LABEL[v])}
              </button>
            );
          })}
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-[15px] font-semibold text-ink">
            <input type="checkbox" checked={!!filter.excludeClosed} onChange={(e) => go({ excludeClosed: e.target.checked })} className="h-4 w-4 accent-accent-fill" />
            {tr("hideClosed")}
          </label>
        </div>
      </div>

      {error ? (
        <div className="rounded-card border border-danger bg-danger-soft px-4 py-6 text-center text-[15px] font-semibold text-danger">{error}</div>
      ) : items.length > 0 ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <p className="tabular text-[13px] text-dim">{tr("count", { n: total })}</p>
            <SortTabs className="ml-auto" options={DEADLINE_SORTS} value={filter.sort ?? "default"} onChange={(sort) => go({ sort })} />
          </div>
          <div className="overflow-hidden rounded-card border border-hair bg-surface">
            {items.map((t, i) => {
              const period = periodOf(t, locale);
              return (
                <Link
                  key={t.id}
                  href={`/tournaments/${t.id}`}
                  className={`flex items-center gap-3 p-3.5 transition-colors duration-200 ease-lfall hover:bg-surface-2 sm:gap-3.5 sm:p-4 ${i ? "border-t border-hair" : ""} ${t.closed ? "opacity-70" : ""}`}
                  style={{ animation: `lf-in-a .3s ${EASE} both`, animationDelay: `${Math.min(i, 8) * 30}ms` }}
                >
                  <EntityAvatar
                    src={t.posterUrl}
                    game={t.game === "ETC" ? undefined : GAME_OF[t.game]}
                    fallback={L(gameNameOf(t)).slice(0, 2)}
                    className="flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-control border border-hair bg-bg text-[13px] font-black text-accent max-sm:hidden"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                      <BadgeTag badge={t.badge} />
                      <span className="min-w-0 truncate font-bold text-ink">{L(gameNameOf(t))}</span>
                      <span className="min-w-0 truncate text-dim">· {t.hostName}</span>
                    </div>
                    <div className="mt-[3px] truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink">{t.title}</div>
                    <div className="tabular mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-dim">
                      <span>{tr("signupEnds", { date: shortDate(t.signupEndsAt, true, locale) })}</span>
                      {period && <span>{tr("dates", { period })}</span>}
                      {t.prize && <span className="min-w-0 truncate">{t.prize}</span>}
                    </div>
                  </div>
                  <div className="flex-none">
                    <DeadlineTag t={t} />
                  </div>
                </Link>
              );
            })}
          </div>
          {items.length < total && (
            <div className="grid justify-items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={more}
                className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:opacity-60"
              >
                {loading ? tr("loading") : tr("more")}
              </button>
              {moreError && <p className="text-[13px] text-danger">{tr("moreError")}</p>}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
          <div className="text-[17px] font-extrabold text-ink">{tr("emptyTitle")}</div>
          <p className="mt-1.5 text-[15px] text-dim">{tr("emptyHint")}</p>
        </div>
      )}
    </main>
  );
}
