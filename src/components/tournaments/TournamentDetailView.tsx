"use client";

import { type ReactNode, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { ApiError, tournaments, USE_MOCK } from "@/lib/api";
import { readSession } from "@/lib/session";
import { gameNameOf, imagesOf, stateOf, TournamentDetail, TOURNAMENT_ERRORS } from "@/lib/tournaments";
import { RichText } from "@/components/RichText";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { BadgeTag, DeadlineTag, periodOf, shortDate } from "./TournamentList";

const EXT = { target: "_blank", rel: "noopener noreferrer nofollow ugc" } as const;
const btn =
  "inline-flex h-11 items-center justify-center rounded-control px-5 text-[15px] font-extrabold transition-[filter,border-color] duration-200 ease-lfall";

/** 대회 상세 — 참가 신청은 바깥 링크로. 등록자에게는 상태 · 반려 사유 · 수정 · 대회 취소 */
export function TournamentDetailView({ initial }: { initial: TournamentDetail }) {
  // 문구는 messages/*.json 의 "tournament" (L-2b 영어 버전, #137). 서버 에러 문구는 L-3
  const tr = useTranslations("tournament");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const [t, setT] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const period = periodOf(t, locale);
  const state = stateOf(t);
  const owner = !!t.mine;
  // 신청 링크가 없으면 원문으로
  const applyUrl = t.signupUrl || t.sourceUrl;

  const say = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(null), 2200);
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await tournaments.cancel(readSession()?.accessToken ?? null, t.id);
      setT((x) => ({ ...x, canceled: true, closed: true }));
      setConfirm(false);
      say(USE_MOCK ? `${tr("toastCanceled")} (mock)` : tr("toastCanceled"));
    } catch (e) {
      say(e instanceof ApiError ? TOURNAMENT_ERRORS[e.code ?? ""] ?? e.message : tr("errGeneric"));
    } finally {
      setBusy(false);
    }
  };

  // 상금 · 참가 조건은 편집기 서식 (#148) — 예전 평문도 RichText 가 줄바꿈 살려 그려요
  const rich = (v?: string) => (v?.trim() ? <RichText text={v} className="font-medium leading-relaxed" /> : null);
  const rows: [string, ReactNode][] = [
    [tr("rowGame"), L(gameNameOf(t))],
    [tr("rowHost"), t.hostName],
    // 주관 · 후원 · 올린 사람 (#159, 서버 #165) — 빈 줄은 아래에서 빠져요. 올린 사람은 운영진 등록 글만 서버가 줘요
    [tr("rowOrganizer"), t.organizerName],
    [tr("rowSponsor"), t.sponsorName],
    [tr("rowPoster"), t.posterName],
    [tr("rowSignupEnds"), shortDate(t.signupEndsAt, true, locale)],
    [tr("rowDates"), period],
    [tr("rowPrize"), rich(t.prize)],
    [tr("rowConditions"), rich(t.conditions)],
  ];

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6" style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}>
      <nav aria-label={tr("crumbLabel")} className="flex items-center gap-1.5 text-[13px] text-dim">
        <Link href="/tournaments" className="hover:text-ink">
          {tr("crumb")}
        </Link>
        <span aria-hidden>›</span>
        <span>{L(gameNameOf(t))}</span>
      </nav>

      {/* 등록자 칸 — 상태 · 반려 사유 · 수정 · 취소 */}
      {owner && (
        <section className="mt-4 grid gap-2.5 rounded-card border border-hair bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[15px] font-extrabold text-ink">{tr("mine")}</strong>
            <span
              className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${
                state.tone === "accent" ? "bg-accent-soft text-accent" : state.tone === "danger" ? "bg-danger-soft text-danger" : "bg-surface-2 text-dim"
              }`}
            >
              {L(state.label)}
            </span>
          </div>
          {t.hidden && <p className="text-[15px] text-danger">{tr("hiddenNote")}</p>}
          {!t.hidden && t.status === "REJECTED" && (
            <p className="text-[15px] text-danger">{tr("rejectedNote", { reason: t.rejectReason ?? "-" })}</p>
          )}
          {!t.hidden && t.status === "PENDING" && <p className="text-[15px] text-dim">{tr("pendingNote")}</p>}
          <div className="flex flex-wrap gap-2">
            <Link href={`/tournaments/${t.id}/edit`} className={`${btn} h-10 border border-hair bg-bg text-ink hover:border-accent-fill`}>
              {t.status === "REJECTED" ? tr("fixResubmit") : tr("edit")}
            </Link>
            {!t.canceled && (
              <button type="button" onClick={() => setConfirm(true)} className={`${btn} h-10 border border-hair bg-bg text-dim hover:border-danger hover:text-danger`}>
                {tr("markCanceled")}
              </button>
            )}
          </div>
        </section>
      )}

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <BadgeTag badge={t.badge} />
            <DeadlineTag t={t} />
          </div>
          <h1 className="mt-3 text-[24px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-[32px]">{t.title}</h1>

          {/* 이미지 0~3장 — 올린 순서대로 (#148) */}
          {imagesOf(t).map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={url}
              src={url}
              alt={tr("imageAlt", { title: t.title, n: i + 1 })}
              loading={i === 0 ? "eager" : "lazy"}
              className={`${i === 0 ? "mt-5" : "mt-3"} max-h-[720px] w-full rounded-card border border-hair bg-surface object-contain`}
            />
          ))}

          {t.body ? (
            <RichText text={t.body} className="mt-6 text-[15px] leading-[1.75] text-ink" />
          ) : (
            <p className="mt-6 text-[15px] text-dim">{tr("seeSource")}</p>
          )}

          <p className="mt-8 rounded-control border border-hair bg-surface-2 px-3.5 py-3 text-[13px] leading-relaxed text-dim">
            {tr("disclaimer")}
          </p>
        </article>

        <aside className="grid gap-3 lg:sticky lg:top-[88px]">
          <div className="rounded-card border border-hair bg-bg p-4 shadow-card dark:shadow-card-dark sm:p-5">
            <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-x-3 gap-y-2.5">
              {rows
                .filter(([, v]) => !!v)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-[13px] text-dim">{k}</dt>
                    <dd className="tabular text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
            </dl>
            <div className="mt-4 grid gap-2">
              {t.closed ? (
                <span className={`${btn} bg-surface-2 text-dim`}>{t.canceled ? tr("canceledEvent") : tr("signupClosed")}</span>
              ) : (
                <a href={applyUrl} {...EXT} className={`${btn} bg-accent-fill text-accent-fill-ink hover:brightness-95`}>
                  {tr("goSignup")} ↗
                </a>
              )}
              <a href={t.sourceUrl} {...EXT} className={`${btn} border border-hair bg-bg text-ink hover:border-accent-fill`}>
                {tr("source")} ↗
              </a>
            </div>
          </div>
        </aside>
      </div>

      {confirm && (
        <Dialog onClose={() => setConfirm(false)} maxWidth={440} label={tr("markCanceled")}>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{tr("confirmTitle")}</h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-dim">{tr("confirmBody")}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={cancel} className={`${btn} bg-danger text-white hover:brightness-90 disabled:opacity-60`}>
              {busy ? tr("processing") : tr("markCanceled")}
            </button>
            <button type="button" onClick={() => setConfirm(false)} className={`${btn} border border-hair bg-bg text-ink`}>
              {tr("close")}
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </main>
  );
}
