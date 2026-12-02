"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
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
  const [t, setT] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const period = periodOf(t);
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
      say(USE_MOCK ? "대회 취소로 표시했어요 (목업)" : "대회 취소로 표시했어요");
    } catch (e) {
      say(e instanceof ApiError ? TOURNAMENT_ERRORS[e.code ?? ""] ?? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };

  // 상금 · 참가 조건은 편집기 서식 (#148) — 예전 평문도 RichText 가 줄바꿈 살려 그려요
  const rich = (v?: string) => (v?.trim() ? <RichText text={v} className="font-medium leading-relaxed" /> : null);
  const rows: [string, ReactNode][] = [
    ["게임", gameNameOf(t)],
    ["주최", t.hostName],
    ["신청 마감", shortDate(t.signupEndsAt, true)],
    ["대회 일정", period],
    ["상금 · 보상", rich(t.prize)],
    ["참가 조건", rich(t.conditions)],
  ];

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6" style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}>
      <nav aria-label="경로" className="flex items-center gap-1.5 text-[13px] text-dim">
        <Link href="/tournaments" className="hover:text-ink">
          대회
        </Link>
        <span aria-hidden>›</span>
        <span>{gameNameOf(t)}</span>
      </nav>

      {/* 등록자 칸 — 상태 · 반려 사유 · 수정 · 취소 */}
      {owner && (
        <section className="mt-4 grid gap-2.5 rounded-card border border-hair bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[15px] font-extrabold text-ink">내가 올린 글</strong>
            <span
              className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${
                state.tone === "accent" ? "bg-accent-soft text-accent" : state.tone === "danger" ? "bg-danger-soft text-danger" : "bg-surface-2 text-dim"
              }`}
            >
              {state.label}
            </span>
          </div>
          {t.hidden && <p className="text-[15px] text-danger">운영팀이 비공개 처리한 글이에요. 받은 알림에서 사유를 확인해 주세요.</p>}
          {!t.hidden && t.status === "REJECTED" && (
            <p className="text-[15px] text-danger">반려 사유: {t.rejectReason ?? "-"} · 고쳐서 저장하면 운영팀이 다시 확인해요.</p>
          )}
          {!t.hidden && t.status === "PENDING" && <p className="text-[15px] text-dim">운영팀이 원문 링크를 확인하고 있어요. 승인되면 목록에 보이고 알림이 가요.</p>}
          <div className="flex flex-wrap gap-2">
            <Link href={`/tournaments/${t.id}/edit`} className={`${btn} h-10 border border-hair bg-bg text-ink hover:border-accent-fill`}>
              {t.status === "REJECTED" ? "고쳐서 다시 올리기" : "수정"}
            </Link>
            {!t.canceled && (
              <button type="button" onClick={() => setConfirm(true)} className={`${btn} h-10 border border-hair bg-bg text-dim hover:border-danger hover:text-danger`}>
                대회 취소 표시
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
              alt={`${t.title} 이미지 ${i + 1}`}
              loading={i === 0 ? "eager" : "lazy"}
              className={`${i === 0 ? "mt-5" : "mt-3"} max-h-[720px] w-full rounded-card border border-hair bg-surface object-contain`}
            />
          ))}

          {t.body ? (
            <RichText text={t.body} className="mt-6 text-[15px] leading-[1.75] text-ink" />
          ) : (
            <p className="mt-6 text-[15px] text-dim">자세한 내용은 원문에서 확인해 주세요.</p>
          )}

          <p className="mt-8 rounded-control border border-hair bg-surface-2 px-3.5 py-3 text-[13px] leading-relaxed text-dim">
            LFTALL 은 대회 정보를 모아 보여 주기만 해요. 참가 신청 · 일정 · 상금은 주최 측에서 관리하니 원문을 꼭 확인해 주세요.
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
                <span className={`${btn} bg-surface-2 text-dim`}>{t.canceled ? "취소된 대회예요" : "신청이 마감됐어요"}</span>
              ) : (
                <a href={applyUrl} {...EXT} className={`${btn} bg-accent-fill text-accent-fill-ink hover:brightness-95`}>
                  참가 신청하러 가기 ↗
                </a>
              )}
              <a href={t.sourceUrl} {...EXT} className={`${btn} border border-hair bg-bg text-ink hover:border-accent-fill`}>
                원문 보기 ↗
              </a>
            </div>
          </div>
        </aside>
      </div>

      {confirm && (
        <Dialog onClose={() => setConfirm(false)} maxWidth={440} label="대회 취소">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">대회 취소로 표시할까요?</h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-dim">글은 그대로 남고 목록에서 「대회 취소」로 보여요. 되돌릴 수 없어요.</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={cancel} className={`${btn} bg-danger text-white hover:brightness-90 disabled:opacity-60`}>
              {busy ? "처리 중…" : "대회 취소 표시"}
            </button>
            <button type="button" onClick={() => setConfirm(false)} className={`${btn} border border-hair bg-bg text-ink`}>
              닫기
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </main>
  );
}
