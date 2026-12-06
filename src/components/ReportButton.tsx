"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocaleRouter } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { ApiError, getMyReportStatus, submitReport } from "@/lib/api";
import { REPORT_REASONS_BY_KIND, ReportKind } from "@/lib/admin-reports";
import { readSession } from "@/lib/session";
import { Dialog, Toast } from "@/components/ui/Dialog";

const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

// 공고 상세 · 선수 프로필 · 구단 프로필 사이드 맨 아래의 "신고하기" — 작고 조용하게 둡니다.
// 비로그인이면 로그인으로 보냅니다(신고 남용 방지). 본인 공고·프로필·구단에서는 부모가 렌더하지 않습니다.
// 같은 대상은 한 사람당 한 번만 — 처음 열릴 때 이미 신고했는지 확인해 "신고 접수됨"으로 둡니다.
export function ReportButton({ kind, targetId, targetLabel }: { kind: ReportKind; targetId: string; targetLabel: string }) {
  const t = useTranslations("report");
  const L = useLabel();
  const router = useLocaleRouter();
  const kindName = t(`kind.${kind}`);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const reasons = REPORT_REASONS_BY_KIND[kind];

  useEffect(() => {
    const token = readSession()?.accessToken;
    if (!token) return;
    let alive = true;
    getMyReportStatus(token, kind, targetId)
      .then((reported) => alive && reported && setDone(true))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [kind, targetId]);

  const start = () => {
    if (!readSession()) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setReason(null);
    setText("");
    setError(null);
    setOpen(true);
  };

  const send = async () => {
    if (!reason) {
      setError(t("err.reason"));
      return;
    }
    if (reason === "기타" && text.trim().length < 5) {
      setError(t("err.otherText"));
      return;
    }
    setBusy(true);
    try {
      await submitReport(readSession()?.accessToken ?? null, { kind, targetId, reason, text: text.trim() });
      setOpen(false);
      setDone(true);
      setToast(t("toast.done"));
      setTimeout(() => setToast(null), 2400);
    } catch (e) {
      // 409 = 이미 신고한 대상 (다른 탭·기기에서 먼저 신고한 경우)
      if (e instanceof ApiError && e.status === 409) {
        setOpen(false);
        setDone(true);
        setToast(t("toast.already"));
        setTimeout(() => setToast(null), 2400);
        return;
      }
      setError(t("err.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex justify-end">
        <button
          type="button"
          disabled={done}
          onClick={start}
          className="inline-flex h-8 items-center rounded-control px-2 text-[13px] font-semibold text-dim transition-colors duration-200 ease-lfall hover:text-danger disabled:cursor-default disabled:hover:text-dim"
        >
          {done ? t("reported") : t("button", { kind: kindName })}
        </button>
      </div>

      {open && (
        <Dialog onClose={() => !busy && setOpen(false)} label={t("title", { kind: kindName })}>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t("title", { kind: kindName })}</h2>
          <p className="mt-1.5 truncate text-[13px] text-dim">{targetLabel}</p>

          <div role="radiogroup" aria-label={t("reasonLabel")} className="mt-4 flex flex-wrap gap-1.5">
            {reasons.map((r) => {
              const on = reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setReason(r);
                    setError(null);
                  }}
                  className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                    on ? "border-danger bg-danger-soft text-danger" : "border-hair bg-surface text-ink hover:border-accent-fill"
                  }`}
                >
                  {L(r)}
                </button>
              );
            })}
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 flex items-baseline gap-2">
              <span className="text-[13px] font-semibold text-dim">{reason === "기타" ? t("detailRequired") : t("detailOptional")}</span>
              <span className="tabular ml-auto text-[13px] text-dim">{text.length} / 300</span>
            </span>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, 300));
                setError(null);
              }}
              rows={4}
              maxLength={300}
              placeholder={t("placeholder")}
              className={`${field} block resize-y py-3 leading-relaxed`}
            />
          </label>
          {error && <p className="mt-2 text-[13px] font-semibold text-danger">{error}</p>}

          <p className="mt-3 text-[13px] leading-normal text-dim [text-wrap:pretty]">
            {t("note")}
          </p>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={send}
              className="inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90"
            >
              {busy ? t("sending") : t("submit")}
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
