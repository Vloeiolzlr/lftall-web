"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { useEffect, useMemo, useRef, useState } from "react";
import { APPLICATION_STATUS, ApplicationItem, ApplicationStatus, guestView, noticeFor } from "@/lib/applications";
import { saveApplicationMemo, setApplicationStatus } from "@/lib/api";
import { readSession } from "@/lib/session";
import { Dialog } from "@/components/ui/Dialog";
import { dayOf, postingPositions, TIERS } from "@/lib/postings";
import { JobPosting } from "@/lib/types";
import { AnswersView } from "@/components/postings/AnswersView";

type Filter = "ALL" | "MATCH";
type StFilter = "ALL" | ApplicationStatus;
// 상태 이름은 messages applicants.status (L-3b, #141)
const DECISIONS: [ApplicationStatus, string][] = [
  ["PASS", "text-accent"],
  ["HOLD", "text-ink"],
  ["FAIL", "text-danger"],
];
const nowMD = () => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
};
type Sort = "LATEST" | "TIER";

/** 서버 시각(UTC ISO) → 알림 표시용 "10.08". 목업처럼 이미 "MM.DD" 면 그대로 */
const md = (at: string) => (/^\d{2}\.\d{2}$/.test(at) ? at : dayOf(at).slice(5).replace("-", "."));
/** 서버 응답의 시각을 화면 모양으로 — appliedAt 은 "YYYY-MM-DD", 알림 시각은 "MM.DD" */
const toView = (a: ApplicationItem): ApplicationItem => ({
  ...guestView(a), // 비회원 지원 (#231) — 빠진 칸을 빈 값으로
  appliedAt: dayOf(a.appliedAt),
  notices: a.notices?.map((n) => ({ ...n, at: md(n.at) })),
});

const ANIMS = ["lf-in-a", "lf-in-b", "lf-in-c"];

const isNew = (iso: string, today = new Date()) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return (t - new Date(y, m - 1, d).getTime()) / 86400000 <= 1;
};

function DiscordMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="flex-none">
      <path
        fill="currentColor"
        d="M20.32 4.94A19.8 19.8 0 0 0 15.43 3.4l-.24.48c-1.99-.3-3.98-.3-5.96 0L8.99 3.4a19.8 19.8 0 0 0-4.9 1.54C1 9.6-.2 14.5.36 19.4a19.9 19.9 0 0 0 6.05 3.07l.7-1.1c-.7-.26-1.36-.58-1.98-.96l.48-.37c3.9 1.83 8.14 1.83 12.02 0l.49.37c-.62.38-1.29.7-1.99.96l.7 1.1a19.9 19.9 0 0 0 6.05-3.07c.66-5.67-1.14-10.53-3.56-14.46ZM8.2 16.1c-1.18 0-2.15-1.09-2.15-2.42S7 11.25 8.2 11.25c1.2 0 2.17 1.1 2.15 2.43 0 1.33-.96 2.42-2.15 2.42Zm7.6 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.43 2.15-2.43 2.17 1.1 2.15 2.43c0 1.33-.95 2.42-2.15 2.42Z"
      />
    </svg>
  );
}

export function ApplicantsBoard({ posting, applications: initial }: { posting: JobPosting; applications: ApplicationItem[] }) {
  const t = useTranslations("applicants");
  const L = useLabel();
  const [applications, setApplications] = useState(() => initial.map(toView));
  const [filter, setFilter] = useState<Filter>("ALL");
  const [stFilter, setStFilter] = useState<StFilter>("ALL");
  const [memoOpen, setMemoOpen] = useState<string | null>(null);
  const [memoDraft, setMemoDraft] = useState("");
  const [confirm, setConfirm] = useState<{ a: ApplicationItem; to: ApplicationStatus; flip: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<Sort>("LATEST");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  /** 지원서 답을 펼친 지원 */
  const [answersOpen, setAnswersOpen] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const list = timers.current;
    return () => {
      list.forEach((tm) => clearTimeout(tm));
    };
  }, []);

  const tiers = TIERS[posting.gameTitle] ?? [];
  const wanted = postingPositions(posting);
  // 지원 포지션(appliedPosition)이 있으면 주 포지션과 같은지, 없으면(예전 지원) 주 포지션이 공고에 있는지 봅니다
  const positionCheck = (a: ApplicationItem) => {
    const applied = a.appliedPosition;
    if (applied) {
      const ok = applied === a.position;
      return { ok, text: ok ? t("appliedAs", { pos: L(applied) }) : t("appliedAsMain", { pos: L(applied), main: L(a.position) }) };
    }
    const ok = wanted.includes(a.position);
    return { ok, text: ok ? L(a.position) : t("posNotWanted", { pos: L(a.position), wanted: wanted.map(L).join(" · ") }) };
  };
  const checks = (a: ApplicationItem) => {
    // 비회원 (#231) — 프로필이 없어서 지원 포지션만
    if (a.guest) return a.appliedPosition ? [{ ok: wanted.includes(a.appliedPosition), text: t("appliedAs", { pos: L(a.appliedPosition) }) }] : [];
    const tierOk = !posting.requiredTier || tiers.indexOf(a.currentTier) >= tiers.indexOf(posting.requiredTier);
    return [
      { ok: a.gameTitle === posting.gameTitle, text: L(a.gameTitle) },
      positionCheck(a),
      { ok: tierOk, text: tierOk ? L(a.currentTier) : t("tierBelow", { tier: L(a.currentTier), req: L(posting.requiredTier) }) },
    ];
  };

  const withChecks = useMemo(() => applications.map((a) => ({ a, c: checks(a) })), [applications]); // eslint-disable-line react-hooks/exhaustive-deps
  const matched = withChecks.filter((x) => x.c.every((c) => c.ok));
  const byMatch = filter === "MATCH" ? matched : withChecks;
  const stOf = (a: ApplicationItem) => a.status ?? "REVIEW";
  const rows = byMatch.filter((x) => stFilter === "ALL" || stOf(x.a) === stFilter).sort((x, y) =>
    sort === "TIER"
      ? tiers.indexOf(y.a.currentTier) - tiers.indexOf(x.a.currentTier) || y.a.appliedAt.localeCompare(x.a.appliedAt)
      : y.a.appliedAt.localeCompare(x.a.appliedAt)
  );
  const anim = ANIMS[tick % ANIMS.length];

  const pickFilter = (v: Filter) => v !== filter && (setFilter(v), setTick((n) => n + 1));
  const pickSort = (v: Sort) => v !== sort && (setSort(v), setTick((n) => n + 1));

  const say = (msg: string) => {
    setToast(msg);
    timers.current.push(setTimeout(() => setToast(null), 2200));
  };
  const token = () => readSession()?.accessToken ?? null;
  const patch = (id: string, p: Partial<ApplicationItem>) => setApplications((xs) => xs.map((x) => (x.applicationId === id ? { ...x, ...p } : x)));

  async function applyStatus(a: ApplicationItem, to: ApplicationStatus) {
    if (busy) return;
    // 비회원은 알림 받을 곳이 없어요 (#231) — 상태만 바꿔요
    const kind = a.guest ? "none" : noticeFor(to, a.notices);
    setBusy(true);
    try {
      const res = await setApplicationStatus(token(), posting.postingId, a.applicationId, to);
      // 서버가 보낸 알림을 돌려주면 그 값을, 목업이면 규칙대로 기록합니다
      const sent = res.notified ? { ...res.notified, at: md(res.notified.at) } : (kind === "first" || kind === "flip" ? { kind: to as "PASS" | "FAIL", at: nowMD() } : null);
      patch(a.applicationId, { status: to, notices: sent ? [...(a.notices ?? []), sent] : a.notices });
      const last = a.notices?.[a.notices.length - 1];
      say(
        a.guest
          ? t("toastGuest")
          : kind === "already"
          ? t("toastAlready", { kind: to })
          : kind === "flip"
            ? t("toastFlip")
            : kind === "first"
              ? to === "PASS"
                ? t("toastPass")
                : t("toastFail")
              : last
                ? t("toastBackAfter", { to, kind: last.kind })
                : to === "HOLD"
                  ? t("toastHold")
                  : t("toastReview")
      );
      setConfirm(null);
    } catch {
      say(t("toastFailed"));
    } finally {
      setBusy(false);
    }
  }
  const pickStatus = (a: ApplicationItem, to: ApplicationStatus) => {
    const cur = a.status ?? "REVIEW";
    const next = cur === to ? "REVIEW" : to;
    if (a.guest) return void applyStatus(a, next);
    const kind = noticeFor(next, a.notices);
    if (kind === "first" || kind === "flip") return setConfirm({ a, to: next, flip: kind === "flip" });
    void applyStatus(a, next);
  };
  async function saveMemo(a: ApplicationItem) {
    const memo = memoDraft.trim();
    try {
      await saveApplicationMemo(token(), posting.postingId, a.applicationId, memo);
      patch(a.applicationId, { memo });
      setMemoOpen(null);
      say(memo ? t("memoSaved") : t("memoCleared"));
    } catch {
      say(t("memoFailed"));
    }
  }

  /** 디스코드 아이디 · 이메일 주소 복사 — copied 는 "지원id:종류" */
  const copy = (a: ApplicationItem, kind: "discord" | "email") => {
    const text = kind === "discord" ? a.discord : a.email;
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(`${a.applicationId}:${kind}`);
    setToast(kind === "discord" ? t("copiedDiscord") : t("copiedEmail"));
    timers.current.push(setTimeout(() => setCopied(null), 1600), setTimeout(() => setToast(null), 1800));
  };

  if (applications.length === 0) {
    return (
      <div
        className="grid justify-items-start gap-3.5 rounded-card border border-hair bg-surface p-6 shadow-card sm:p-10 dark:shadow-card-dark"
        style={{ animation: "lf-fade-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
          <span className="block h-5 w-[3px] rounded-sm bg-accent-fill" />
        </span>
        <div>
          <h2 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink">{t("emptyTitle")}</h2>
          <p className="mt-2 max-w-[560px] text-[15px] leading-[1.7] text-dim [text-wrap:pretty]">
            {t("emptyBody")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/postings/${posting.postingId}/edit`}
            className="inline-flex h-11 items-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
            style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
          >
            {t("polish")}
          </Link>
          <Link
            href="/players"
            className="inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
          >
            {t("findPlayers")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {/* 두 칸을 같은 폭으로 — 긴 라벨 기준 */}
        <div className="relative grid grid-cols-[repeat(2,minmax(104px,1fr))] rounded-control bg-surface-2 p-1">
          <span
            aria-hidden
            className="absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-control bg-bg shadow-card transition-transform duration-[280ms] ease-lfall dark:shadow-card-dark"
            style={{ transform: filter === "MATCH" ? "translateX(100%)" : "translateX(0)" }}
          />
          {(
            [
              ["ALL", t("all"), withChecks.length],
              ["MATCH", t("match"), matched.length],
            ] as const
          ).map(([v, label, n]) => (
            <button
              key={v}
              type="button"
              aria-pressed={filter === v}
              onClick={() => pickFilter(v)}
              className={`relative inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
                filter === v ? "text-ink" : "text-dim"
              }`}
            >
              {label}
              <span className={`tabular text-[13px] font-bold ${filter === v ? "text-accent" : "text-dim"}`}>{n}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1">
          <span className="mr-1 text-[13px] text-dim">{t("sort")}</span>
          {(
            [
              ["LATEST", t("latest")],
              ["TIER", t("byTier")],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={sort === v}
              onClick={() => pickSort(v)}
              className={`inline-flex h-[34px] items-center rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                sort === v ? "border-accent-fill bg-accent-soft text-accent" : "border-transparent text-dim hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="-mt-1 mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[13px] font-bold text-dim">{t("stateLabel")}</span>
        {([["ALL", t("all")], ...(Object.keys(APPLICATION_STATUS) as ApplicationStatus[]).map((k) => [k, t(`status.${k}`)])] as [StFilter, string][]).map(([v, label]) => {
          const on = stFilter === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on) return;
                setStFilter(v);
                setTick((n) => n + 1);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
              }`}
            >
              {label}
              <span className="tabular font-bold opacity-80">{byMatch.filter((x) => v === "ALL" || stOf(x.a) === v).length}</span>
            </button>
          );
        })}
        <span className="ml-auto text-[13px] text-dim">{t("stateHint")}</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-card border border-dashed border-hair px-6 py-10 text-center">
          <div className="text-[15px] font-bold text-ink">{stFilter !== "ALL" ? t("noneInState", { state: t(`status.${stFilter}`) }) : t("noneMatch")}</div>
          <p className="mt-1.5 text-[13px] text-dim">{stFilter !== "ALL" ? t("noneInStateHint") : t("noneMatchHint")}</p>
        </div>
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr))]">
          {rows.map(({ a, c }, i) => {
            const expanded = !!open[a.applicationId];
            const long = a.message.length > 90 || a.message.includes("\n");
            const cur = stOf(a);
            const st = APPLICATION_STATUS[cur];
            const last = a.notices?.[a.notices.length - 1];
            const mOpen = memoOpen === a.applicationId;
            return (
              <article
                key={`${a.applicationId}-${tick}`}
                className={`flex flex-col rounded-card border bg-surface p-4 shadow-card sm:p-5 transition-[border-color,opacity] duration-200 ease-lfall hover:border-[color-mix(in_oklch,var(--accent-fill)_50%,var(--border))] dark:shadow-card-dark ${
                  cur === "PASS" ? "border-accent-fill" : "border-hair"
                } ${cur === "FAIL" ? "opacity-[.72]" : ""}`}
                style={{ animation: `${anim} .3s cubic-bezier(0.4,0,0.2,1) both`, animationDelay: `${Math.min(i, 8) * 40}ms` }}
              >
                <div className="flex items-center gap-3">
                  <span className="tabular flex h-10 w-10 flex-none items-center justify-center rounded-full bg-accent-soft text-[17px] sm:h-12 sm:w-12 font-extrabold text-accent">
                    {a.guest ? "?" : a.nickname.slice(0, 1).toUpperCase()}
                  </span>
                  {a.guest ? (
                  // 비회원 지원 (#231) — 프로필 자리에 안내 한 줄
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[15px] font-extrabold tracking-[-0.02em] text-ink">{t("guestName")}</span>
                      {isNew(a.appliedAt) && (
                        <span className="inline-flex items-center gap-[5px] rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-bold text-accent">
                          <span className="block h-1.5 w-1.5 rounded-full bg-accent-fill" />{t("new")}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] text-dim">{t("guestSub")}</div>
                  </div>
                  ) : (
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{a.nickname}</span>
                      <span
                        className={`rounded-badge border px-[7px] py-0.5 text-[13px] font-semibold ${
                          a.level === "PRO" ? "border-transparent bg-accent-fill text-accent-fill-ink" : "border-hair bg-surface-2 text-dim"
                        }`}
                      >
                        {L(a.level === "PRO" ? "프로" : "아마추어")}
                      </span>
                      {isNew(a.appliedAt) && (
                        <span className="inline-flex items-center gap-[5px] rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-bold text-accent">
                          <span className="block h-1.5 w-1.5 rounded-full bg-accent-fill" />{t("new")}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] text-dim">
                      {L(a.gameTitle)} · {L(a.position)} · {L(a.currentTier)} · {L(a.region)}
                    </div>
                  </div>
                  )}
                  <div className="grid flex-none justify-items-end gap-1.5 self-start">
                    <span className={`rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${st.cls}`}>{t(`status.${cur}`)}</span>
                    <span className="tabular text-[13px] text-dim">{t("appliedOn", { date: a.appliedAt.replaceAll("-", ".") })}</span>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {c.map((x) => (
                    <span
                      key={x.text}
                      className={`inline-flex items-center gap-1.5 rounded-badge px-[9px] py-1 text-[13px] font-semibold ${
                        x.ok ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"
                      }`}
                    >
                      <span className="font-extrabold">{x.ok ? "✓" : "!"}</span>
                      {x.text}
                    </span>
                  ))}
                </div>

                {!a.guest && (
                <div className="mt-3.5 flex-1 rounded-control border border-hair bg-bg px-3.5 py-3">
                  {a.message ? (
                    <>
                      <p className={`whitespace-pre-wrap break-words text-[15px] leading-[1.6] text-ink ${expanded ? "" : "line-clamp-3"}`}>
                        {a.message}
                      </p>
                      {long && (
                        <button
                          type="button"
                          onClick={() => setOpen((o) => ({ ...o, [a.applicationId]: !expanded }))}
                          className="mt-1.5 text-[13px] font-bold text-accent"
                        >
                          {expanded ? t("less") : t("more")}
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="text-[13px] text-dim">{t("noMessage")}</p>
                  )}
                </div>
                )}

                {a.answers && a.answers.length > 0 && (
                  <div className="mt-2.5 rounded-control border border-hair bg-bg px-3.5 py-3">
                    {/* 비회원은 답이 전부라 처음부터 펼쳐요 (#231) */}
                    <button
                      type="button"
                      aria-expanded={answersOpen[a.applicationId] ?? !!a.guest}
                      onClick={() => setAnswersOpen((o) => ({ ...o, [a.applicationId]: !(o[a.applicationId] ?? !!a.guest) }))}
                      className="flex w-full items-center gap-2 text-left text-[15px] font-bold text-ink"
                    >
                      {t("answers", { n: a.answers.length })}
                      <span className="ml-auto text-[13px] font-bold text-accent">{answersOpen[a.applicationId] ?? a.guest ? t("less") : t("show")}</span>
                    </button>
                    {(answersOpen[a.applicationId] ?? !!a.guest) && (
                      <div className="mt-3 border-t border-hair pt-3">
                        <AnswersView answers={a.answers} />
                      </div>
                    )}
                  </div>
                )}
                {a.answersPurgedAt && !a.answers && (
                  <p className="mt-2.5 text-[13px] text-dim">{t("purged")}</p>
                )}

                {!a.guest && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/players/${a.playerId}`}
                    className="inline-flex h-10 items-center rounded-control bg-accent-fill px-3.5 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  >
                    {t("viewProfile")}
                  </Link>
                  {a.discord ? (
                    <button
                      type="button"
                      onClick={() => copy(a, "discord")}
                      title={a.discord}
                      className="inline-flex h-10 items-center gap-2 rounded-control border border-hair px-3 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                    >
                      <DiscordMark />
                      {copied === `${a.applicationId}:discord` ? t("copied") : a.discord}
                    </button>
                  ) : (
                    <span className="inline-flex h-10 items-center rounded-control border border-dashed border-hair px-3 text-[13px] text-dim">
                      {t("noDiscord")}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => copy(a, "email")}
                    title={a.email}
                    className="inline-flex h-10 min-w-0 max-w-full items-center gap-2 rounded-control border border-hair px-3 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-dim" aria-hidden>
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>
                    <span className="truncate">{copied === `${a.applicationId}:email` ? t("copied") : a.email}</span>
                  </button>
                </div>
                )}

                <div className="mt-3.5 grid gap-2.5 border-t border-hair pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div role="radiogroup" aria-label={t("stateLabel")} className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-1 max-sm:flex-1 sm:grid-cols-[repeat(3,minmax(72px,1fr))] rounded-control bg-surface-2 p-1">
                      {DECISIONS.map(([v, tone]) => {
                        const on = cur === v;
                        return (
                          <button
                            key={v}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            disabled={busy}
                            onClick={() => pickStatus(a, v)}
                            className={`inline-flex h-8 items-center justify-center whitespace-nowrap rounded-control px-2.5 text-[15px] font-bold transition-[background-color,color,box-shadow] duration-200 ease-lfall ${
                              on ? `bg-bg shadow-card dark:shadow-card-dark ${tone}` : "text-dim hover:text-ink"
                            }`}
                          >
                            {t(`status.${v}`)}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      aria-expanded={mOpen}
                      onClick={() => {
                        setMemoOpen(mOpen ? null : a.applicationId);
                        setMemoDraft(a.memo ?? "");
                      }}
                      className="ml-auto inline-flex h-10 items-center rounded-control border border-hair px-3 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                    >
                      {mOpen ? t("memoClose") : a.memo ? t("memoEdit") : t("memo")}
                    </button>
                  </div>

                  {last && (
                    <div className="tabular flex flex-wrap items-center gap-1.5 text-[13px] text-dim">
                      <span className="inline-flex items-center gap-[5px] rounded-badge border border-hair px-2 py-0.5 font-bold text-ink">
                        <span className={`block h-1.5 w-1.5 rounded-full ${last.kind === "PASS" ? "bg-accent-fill" : "bg-[var(--text-dim)]"}`} />
                        {t("sentNotice", { kind: last.kind, at: last.at })}
                      </span>
                      {last.kind !== cur && (
                        <span className="font-semibold text-danger">{t("playerGot", { kind: last.kind })}</span>
                      )}
                    </div>
                  )}

                  {a.memo && !mOpen && (
                    <div className="flex gap-2 rounded-control bg-surface-2 px-3 py-2.5">
                      <span className="flex-none text-[13px] font-extrabold text-dim">{t("memo")}</span>
                      <span className="min-w-0 whitespace-pre-wrap break-words text-[13px] leading-[1.6] text-ink">{a.memo}</span>
                    </div>
                  )}

                  {mOpen && (
                    <div className="grid gap-2" style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}>
                      <textarea
                        value={memoDraft}
                        onChange={(e) => setMemoDraft(e.target.value.slice(0, 300))}
                        rows={3}
                        placeholder={t("memoPh")}
                        className="block w-full resize-y rounded-control border border-hair bg-bg px-3 py-2.5 text-[15px] leading-[1.6] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
                      />
                      <div className="flex items-center gap-2">
                        <span className="tabular text-[13px] text-dim">{memoDraft.length} / 300</span>
                        <button
                          type="button"
                          onClick={() => setMemoOpen(null)}
                          className="ml-auto inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink hover:border-accent-fill"
                        >
                          {t("cancel")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveMemo(a)}
                          className="inline-flex h-9 items-center rounded-control bg-accent-fill px-3.5 text-[13px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                        >
                          {t("memoSave")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {confirm && (
        <Dialog onClose={() => setConfirm(null)} maxWidth={460} label={t("dialogLabel")}>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">
            {confirm.flip ? t("confirmFlip", { name: confirm.a.nickname }) : t("confirmTo", { name: confirm.a.nickname, to: confirm.to })}
          </h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            {confirm.flip
              ? t("flipBody", { to: confirm.to })
              : confirm.to === "PASS"
                ? t("passBody")
                : t("failBody")}
          </p>
          <div className="mt-3.5 flex gap-2.5 rounded-control bg-surface-2 px-3 py-2.5 text-[13px] leading-[1.6] text-ink">
            <span className="flex-none font-extrabold">{t("toPlayer")}</span>
            <span>
              {confirm.to === "PASS"
                ? t("passNotice", { title: posting.title })
                : t("failNotice", { title: posting.title })}
            </span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void applyStatus(confirm.a, confirm.to)}
              className={`inline-flex h-11 items-center rounded-control px-5 text-[15px] font-extrabold transition-[filter] duration-200 ease-lfall hover:brightness-[.92] disabled:opacity-45 ${
                confirm.to === "FAIL" ? "bg-danger text-white" : "bg-accent-fill text-accent-fill-ink"
              }`}
            >
              {busy ? t("sending") : confirm.flip ? t("flipSend") : confirm.to === "PASS" ? t("passSend") : t("failSend")}
            </button>
            <button
              type="button"
              onClick={() => setConfirm(null)}
              className="inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}

      {toast && (
        <div role="status" className="fixed bottom-7 left-1/2 z-[70] -translate-x-1/2">
          <div
            className="flex items-center gap-2 rounded-control bg-ink px-4 py-3 text-[15px] font-semibold text-bg shadow-[0_12px_32px_rgba(16,16,16,.25)]"
            style={{ animation: "lf-fade-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <span className="block h-2 w-2 rounded-full bg-accent-fill" />
            {toast}
          </div>
        </div>
      )}
    </>
  );
}
