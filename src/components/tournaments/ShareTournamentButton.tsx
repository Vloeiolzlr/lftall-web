"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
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
  // 문구는 messages/*.json 의 "tournamentShare" (L-2b 영어 버전, #137). 서버 에러 문구는 L-3
  const t = useTranslations("tournamentShare");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const toLogin = () => router.push(localePath(`/login?next=${encodeURIComponent(window.location.pathname)}`, locale));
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
      toLogin();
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
      setError(t("errUrl"));
      return;
    }
    setBusy(true);
    try {
      await tournaments.share(readSession()?.accessToken ?? null, { sourceUrl: u, game: game ?? undefined, memo: memo.trim() || undefined });
      setOpen(false);
      setToast(t("toastSent"));
      setTimeout(() => setToast(null), 2600);
      onShared?.();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        toLogin();
        return;
      }
      setError(e instanceof ApiError ? TOURNAMENT_ERRORS[e.code ?? ""] ?? e.message : t("errSend"));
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
        {t("button")}
      </button>

      {open && (
        <Dialog onClose={() => !busy && setOpen(false)} label={t("button")}>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t("button")}</h2>
          <p className="mt-1.5 text-[13px] leading-normal text-dim [text-wrap:pretty]">
            {t("intro")}
          </p>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">{t("url")}</span>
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
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">{t("game")}</span>
            <div role="radiogroup" aria-label={t("gameLabel")} className="flex flex-wrap gap-1.5">
              {TOURNAMENT_GAMES.map((g) => {
                const on = game === g;
                return (
                  <button key={g} type="button" role="radio" aria-checked={on} onClick={() => setGame(on ? null : g)} className={chipCls(on)}>
                    {L(GAME_LABEL[g])}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">{t("memo")}</span>
              <span className="tabular ml-auto text-[13px] text-dim">
                {memo.length} / {TIP_MEMO_MAX}
              </span>
            </span>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value.slice(0, TIP_MEMO_MAX))}
              rows={3}
              maxLength={TIP_MEMO_MAX}
              placeholder={t("memoPlaceholder")}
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
              {busy ? t("sending") : t("send")}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              {t("cancel")}
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </>
  );
}
