"use client";

import Link from "next/link";
import { useState } from "react";
import { adminTournaments, ApiError, getAdminCounts, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { ADMIN_TIP_TABS, ADMIN_TOURNAMENT_ERRORS, AdminTip, ROLE_NAME, TOURNAMENT_REASON_MAX } from "@/lib/admin-tournaments";
import { GAME_LABEL, TipStatus } from "@/lib/tournaments";
import { setCount } from "@/lib/counts";
import { Dialog, Toast } from "@/components/ui/Dialog";

// 대회 관리 · 「공유된 대회」 탭 (#125, 서버 lftall-api #150). 회원이 링크만 남긴 대회 —
// 원문을 열어 보고 「이 공유로 글 쓰기」(원문 · 게임을 채운 올리기 화면, 올리면 공유한 회원에게 알림) 또는 사유를 적어 닫기
const ghost =
  "inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill";
const primary =
  "inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-50";
const field =
  "w-full rounded-control border border-hair bg-surface px-3 py-2.5 text-[15px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const EXT = { target: "_blank", rel: "noopener noreferrer nofollow" } as const;

/** 「이 공유로 글 쓰기」 주소 — 올리기 화면이 원문 · 게임을 채우고 tipId 를 함께 보내요 */
export function tipWriteHref(t: AdminTip) {
  const qs = new URLSearchParams({ tip: t.id, src: t.sourceUrl });
  if (t.game) qs.set("game", t.game);
  if (t.memo) qs.set("memo", t.memo);
  return `/tournaments/new?${qs}`;
}

export function TournamentTipsAdminBoard({ initial }: { initial: AdminTip[] }) {
  const [status, setStatus] = useState<TipStatus>("OPEN");
  const [items, setItems] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [closing, setClosing] = useState<AdminTip | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const say = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(null), 2200);
  };

  const load = async (s: TipStatus) => {
    setStatus(s);
    setLoading(true);
    try {
      setItems(await adminTournaments.tips(null, s));
    } catch {
      say("목록을 불러오지 못했어요");
    } finally {
      setLoading(false);
    }
  };

  const close = async () => {
    if (!closing || !reason.trim() || busy) return;
    setBusy(true);
    try {
      await adminTournaments.closeTip(null, closing.id, reason.trim());
      setItems((xs) => xs.filter((x) => x.id !== closing.id));
      setClosing(null);
      setReason("");
      say("닫았어요. 공유한 회원에게 사유가 전달돼요");
      if (USE_MOCK) setCount("admin:tournaments", Math.max(0, items.length - 1));
      else void getAdminCounts(null).then((c) => setCount("admin:tournaments", c.tournaments), () => {});
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      say(ADMIN_TOURNAMENT_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요"));
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        setClosing(null);
        void load(status);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {ADMIN_TIP_TABS.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={status === v}
            onClick={() => status !== v && load(v)}
            className={`inline-flex h-8 items-center rounded-control border px-2.5 text-[13px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${
              status === v ? "border-ink bg-ink text-bg" : "border-hair bg-bg text-dim hover:border-accent-fill"
            }`}
          >
            {l}
          </button>
        ))}
        <span className="tabular ml-auto text-[13px] text-dim">{loading ? "불러오는 중…" : `${items.length}건`}</span>
      </div>
      <p className="text-[13px] text-dim">
        {status === "OPEN"
          ? "회원이 링크만 남긴 대회예요. 원문을 열어 보고 「이 공유로 글 쓰기」로 올리거나, 올리지 않을 거면 사유를 적어 닫아 주세요. 같은 원문 글이 이미 있으면 표시돼요."
          : status === "USED"
            ? "글로 올린 공유예요."
            : "닫은 공유예요. 사유는 공유한 회원에게 전달됐어요."}
      </p>

      {items.length === 0 ? (
        <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-10 text-center text-[15px] font-bold text-ink">공유된 대회가 없어요</div>
      ) : (
        <div className="overflow-hidden rounded-card border border-hair bg-bg">
          {items.map((t, i) => (
            <article key={t.id} className={`grid gap-2 px-4 py-3.5 ${i ? "border-t border-hair" : ""}`}>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px]">
                {t.game && <span className="font-bold text-ink">{GAME_LABEL[t.game]}</span>}
                <span className="text-dim">
                  {t.reporter.name} · {ROLE_NAME[t.reporter.role] ?? t.reporter.role}
                </span>
                <span className="tabular ml-auto text-dim" suppressHydrationWarning>
                  {adminTime(status === "OPEN" ? t.createdAt : t.handledAt ?? t.createdAt)}
                </span>
              </div>
              <a href={t.sourceUrl} {...EXT} className="text-[15px] font-semibold text-accent underline underline-offset-2 [overflow-wrap:anywhere]">
                {t.sourceUrl} ↗
              </a>
              {t.memo && <p className="rounded-control bg-surface px-3 py-2 text-[13px] text-ink [overflow-wrap:anywhere]">남긴 말: {t.memo}</p>}
              {t.duplicateOf && status === "OPEN" && (
                <p className="text-[13px] font-semibold text-danger">
                  같은 원문으로 이미 올라온 글이 있어요 ·{" "}
                  <Link href={`/tournaments/${t.duplicateOf}`} target="_blank" className="underline underline-offset-2">
                    그 글 보기 ↗
                  </Link>
                </p>
              )}
              {status === "USED" && t.tournamentId && (
                <Link href={`/tournaments/${t.tournamentId}`} target="_blank" className="text-[13px] font-bold text-accent hover:underline">
                  올린 글 보기 ↗
                </Link>
              )}
              {status === "CLOSED" && <p className="text-[13px] text-dim">닫은 사유: {t.closeReason ?? "-"}</p>}
              {status === "OPEN" && (
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setClosing(t)} className={`${ghost} hover:border-danger hover:text-danger`}>
                    닫기
                  </button>
                  <Link href={tipWriteHref(t)} className={primary}>
                    이 공유로 글 쓰기
                  </Link>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {closing && (
        <Dialog onClose={() => !busy && setClosing(null)} maxWidth={500} label="공유된 대회 닫기">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">공유된 대회 닫기</h2>
          <p className="mt-1.5 truncate text-[13px] text-dim">{closing.sourceUrl}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">사유가 공유한 회원에게 그대로 가요. 예: 이미 올라온 대회예요 · 신청이 끝난 대회예요.</p>
          <label className="mt-4 block">
            <span className="mb-1.5 flex justify-between text-[13px] font-semibold text-dim">
              <span>사유 (필수)</span>
              <span className="tabular">
                {reason.length}/{TOURNAMENT_REASON_MAX}
              </span>
            </span>
            <textarea rows={3} value={reason} maxLength={TOURNAMENT_REASON_MAX} onChange={(e) => setReason(e.target.value)} className={`${field} resize-y`} />
          </label>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy || !reason.trim()} onClick={close} className={primary}>
              {busy ? "처리 중…" : "닫기"}
            </button>
            <button type="button" onClick={() => setClosing(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </div>
  );
}
