"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, tournaments } from "@/lib/api";
import { readSession } from "@/lib/session";
import { GAME_LABEL, TIP_MEMO_MAX, TournamentGame, TOURNAMENT_ERRORS, TOURNAMENT_GAMES } from "@/lib/tournaments";
import { Dialog, Toast } from "@/components/ui/Dialog";

const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const chipCls = (on: boolean) =>
  `inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-surface text-ink"
  }`;

/** 「대회 공유하기」 — 원문 링크만 남기면 운영팀이 확인하고 글로 올려요 (#150). 비로그인은 로그인으로 */
export function ShareTournamentButton({ onShared }: { onShared?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [game, setGame] = useState<TournamentGame | null>(null);
  const [memo, setMemo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const start = () => {
    if (!readSession()) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setUrl("");
    setGame(null);
    setMemo("");
    setError(null);
    setOpen(true);
  };

  const send = async () => {
    const u = url.trim();
    if (!/^https:\/\/\S+\.\S+/i.test(u)) {
      setError("대회 원문 링크를 https:// 로 시작하는 주소로 넣어 주세요.");
      return;
    }
    setBusy(true);
    try {
      await tournaments.share(readSession()?.accessToken ?? null, { sourceUrl: u, game: game ?? undefined, memo: memo.trim() || undefined });
      setOpen(false);
      setToast("공유해 주셔서 고마워요. 운영팀이 확인하고 알림으로 알려 드려요");
      setTimeout(() => setToast(null), 2600);
      onShared?.();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setError(e instanceof ApiError ? TOURNAMENT_ERRORS[e.code ?? ""] ?? e.message : "보내지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
      >
        대회 공유하기
      </button>

      {open && (
        <Dialog onClose={() => !busy && setOpen(false)} label="대회 공유하기">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">대회 공유하기</h2>
          <p className="mt-1.5 text-[13px] leading-normal text-dim [text-wrap:pretty]">
            알고 있는 대회의 원문 링크만 남겨 주세요. 운영팀이 확인하고 글로 올려 드려요. 직접 자세히 쓰고 싶다면 「대회 올리기」를 써 주세요.
          </p>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">대회 원문 링크 (필수)</span>
            <input
              type="url"
              inputMode="url"
              value={url}
              autoFocus
              onChange={(e) => {
                setUrl(e.target.value.slice(0, 500));
                setError(null);
              }}
              placeholder="https://"
              className={`${field} h-11`}
            />
          </label>

          <div className="mt-4">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">게임 (선택)</span>
            <div role="radiogroup" aria-label="게임" className="flex flex-wrap gap-1.5">
              {TOURNAMENT_GAMES.map((g) => {
                const on = game === g;
                return (
                  <button key={g} type="button" role="radio" aria-checked={on} onClick={() => setGame(on ? null : g)} className={chipCls(on)}>
                    {GAME_LABEL[g]}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">운영팀에 남길 말 (선택)</span>
              <span className="tabular ml-auto text-[13px] text-dim">
                {memo.length} / {TIP_MEMO_MAX}
              </span>
            </span>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value.slice(0, TIP_MEMO_MAX))}
              rows={3}
              maxLength={TIP_MEMO_MAX}
              placeholder="어디서 봤는지, 신청 마감일 등"
              className={`${field} block resize-y py-3 leading-relaxed`}
            />
          </label>
          {error && <p className="mt-2 text-[13px] font-semibold text-danger">{error}</p>}

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={send}
              className="inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-90 disabled:opacity-60"
            >
              {busy ? "보내는 중…" : "공유하기"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              취소
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </>
  );
}
