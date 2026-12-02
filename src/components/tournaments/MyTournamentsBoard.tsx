"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, tournaments } from "@/lib/api";
import { readSession } from "@/lib/session";
import { GAME_LABEL, gameNameOf, MyTip, MyTournament, stateOf, TIP_STATUS_LABEL } from "@/lib/tournaments";
import { ShareTournamentButton } from "./ShareTournamentButton";
import { BadgeTag, shortDate } from "./TournamentList";

/** 내가 올린 대회 글 — 상태(승인 대기 · 공개 · 반려 · 비공개) · 반려 사유. 수정 · 취소는 글 화면에서.
 *  아래에 「내가 공유한 대회」(링크만 남긴 것, #150) — 확인 중 · 올라감(글 링크) · 올리지 않음(사유) */
export function MyTournamentsBoard() {
  const router = useRouter();
  const [items, setItems] = useState<MyTournament[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tips, setTips] = useState<MyTip[] | null>(null);
  const [tipsFailed, setTipsFailed] = useState(false);

  const loadTips = () =>
    tournaments
      .myShares(readSession()?.accessToken ?? null)
      .then(setTips)
      .catch(() => setTipsFailed(true));

  useEffect(() => {
    tournaments
      .mine(readSession()?.accessToken ?? null)
      .then(setItems)
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 401) return router.replace("/login?next=/me/tournaments");
        setFailed(true);
      });
    loadTips();
  }, [router]);

  return (
    <main className="mx-auto grid w-full max-w-[880px] content-start gap-4 px-4 pb-24 pt-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">내 대회 글</h1>
          <p className="mt-1 text-[15px] text-dim">올린 글은 운영팀이 원문을 확인한 뒤 공개돼요. 글은 지울 수 없고, 대회가 취소되면 글 화면에서 「대회 취소」로 표시해 주세요.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareTournamentButton onShared={loadTips} />
          <Link
            href="/tournaments/new"
            className="inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
          >
            + 대회 올리기
          </Link>
        </div>
      </div>

      {failed ? (
        <p className="text-[15px] text-danger">목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      ) : !items ? (
        <div className="h-40" aria-busy />
      ) : items.length === 0 ? (
        <div className="rounded-card border border-dashed border-hair px-4 py-10 text-center">
          <div className="text-[17px] font-extrabold text-ink">아직 올린 대회가 없어요</div>
          <p className="mt-1.5 text-[15px] text-dim">알고 있는 대회나 직접 여는 대회를 올려 주세요.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-card border border-hair bg-surface">
          {items.map((t, i) => {
            const s = stateOf(t);
            return (
              <Link key={t.id} href={`/tournaments/${t.id}`} className={`grid gap-1.5 p-4 transition-colors duration-200 ease-lfall hover:bg-surface-2 ${i ? "border-t border-hair" : ""}`}>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px]">
                  <span
                    className={`rounded-badge px-2 py-px font-bold ${s.tone === "accent" ? "bg-accent-soft text-accent" : s.tone === "danger" ? "bg-danger-soft text-danger" : "bg-surface-2 text-dim"}`}
                  >
                    {s.label}
                  </span>
                  <BadgeTag badge={t.badge} />
                  <span className="font-bold text-ink">{gameNameOf(t)}</span>
                  <span className="tabular text-dim">· 신청 마감 {shortDate(t.signupEndsAt, true)}</span>
                </div>
                <div className="truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink">{t.title}</div>
                {t.status === "REJECTED" && !t.hidden && <p className="text-[13px] text-danger">반려 사유: {t.rejectReason ?? "-"} · 눌러서 고쳐 다시 올릴 수 있어요</p>}
              </Link>
            );
          })}
        </div>
      )}

      {(tipsFailed || (tips && tips.length > 0)) && (
        <section className="mt-4 grid gap-3">
          <div>
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">내가 공유한 대회</h2>
            <p className="mt-1 text-[13px] text-dim">링크만 남긴 대회예요. 운영팀이 확인해서 글로 올리면 알림으로 알려 드려요.</p>
          </div>
          {tipsFailed ? (
            <p className="text-[15px] text-danger">공유한 대회를 불러오지 못했어요.</p>
          ) : (
            <div className="overflow-hidden rounded-card border border-hair bg-surface">
              {tips!.map((t, i) => (
                <div key={t.id} className={`grid gap-1.5 p-4 ${i ? "border-t border-hair" : ""}`}>
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px]">
                    <span
                      className={`rounded-badge px-2 py-px font-bold ${t.status === "USED" ? "bg-accent-soft text-accent" : t.status === "CLOSED" ? "bg-surface-2 text-dim" : "border border-hair bg-bg text-ink"}`}
                    >
                      {TIP_STATUS_LABEL[t.status]}
                    </span>
                    {t.game && <span className="font-bold text-ink">{GAME_LABEL[t.game]}</span>}
                    <span className="tabular text-dim">· {shortDate(t.createdAt)} 공유</span>
                  </div>
                  <a href={t.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="truncate text-[15px] font-bold text-ink underline-offset-2 hover:underline">
                    {t.sourceUrl}
                  </a>
                  {t.memo && <p className="text-[13px] text-dim [overflow-wrap:anywhere]">{t.memo}</p>}
                  {t.status === "USED" && t.tournamentId && (
                    <Link href={`/tournaments/${t.tournamentId}`} className="text-[13px] font-bold text-accent hover:underline">
                      올라간 글 보기 →
                    </Link>
                  )}
                  {t.status === "CLOSED" && <p className="text-[13px] text-dim">사유: {t.closeReason ?? "-"}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
