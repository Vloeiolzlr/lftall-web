"use client";

import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError, applyAsGuest } from "@/lib/api";
import { postingPositions } from "@/lib/postings";
import { ApplyQuestion, JobPosting } from "@/lib/types";
import { AnswerDraft, ApplyQuestionsForm, answerErrors, toAnswerInputs } from "./ApplyQuestionsForm";
import { trackEvent } from "@/lib/visit";

/**
 * 비회원 지원 창 (lftall-api #231) — 구글폼처럼 로그인 없이 구단 질문만 답해요.
 * 질문 있는 공고에서만 열려요. 지원 포지션(공고 포지션이 여러 개일 때) · 질문 답 · 동의 → POST /api/postings/{id}/applications/guest.
 * 보낸 뒤에는 접수 완료만 보여 줘요 (가입 유도 없음). 취소 · 결과 알림은 없어요 — 구단이 답에 적힌 연락처로 연락해요
 */
export function GuestApplyDialog({
  posting,
  onClose,
}: {
  posting: JobPosting & { org: { name: string }; questions?: ApplyQuestion[] };
  onClose: () => void;
}) {
  const t = useTranslations("guestApply");
  const ta = useTranslations("applyDialog");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const questions = posting.questions ?? [];
  const wanted = postingPositions(posting);
  const pickPosition = wanted.length > 1;
  const [applied, setApplied] = useState("");
  const [appliedErr, setAppliedErr] = useState(false);
  const [answers, setAnswers] = useState<Record<string, AnswerDraft>>({});
  const [answerErr, setAnswerErr] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [consentErr, setConsentErr] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const login = `/login?next=${encodeURIComponent(localePath(`/postings/${posting.postingId}/apply`, locale))}`;

  useEffect(() => {
    trackEvent("APPLY_OPEN");
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !sending && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, sending]);

  const submit = async () => {
    if (sending || uploading) return;
    if (pickPosition && !applied) {
      setAppliedErr(true);
      document.querySelector("#guest-position")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    const errs = answerErrors(questions, answers, (k) => ta(`q.${k}`));
    setAnswerErr(errs);
    setConsentErr(!consent);
    const first = questions.find((q) => errs[q.id]);
    if (first || !consent) {
      const el = document.querySelector(first ? `[data-err="aq-${first.id}"]` : "#guest-consent");
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setSending(true);
    setError(null);
    try {
      await applyAsGuest(posting.postingId, toAnswerInputs(questions, answers), consent, pickPosition ? applied : undefined);
      trackEvent("APPLY_DONE");
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.code === "INVALID_POSITION") {
        setAppliedErr(true);
        setError(ta("errPosition"));
      } else {
        setError(e instanceof Error ? e.message : ta("errFailed"));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-3 py-3 sm:px-4 sm:py-6">
      <div className="fixed inset-0" onClick={() => !sending && onClose()} />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="guest-apply-title"
        className="relative flex max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-48px)] w-full max-w-[560px] flex-col rounded-card border border-hair bg-bg shadow-[0_24px_64px_rgba(16,16,16,.28)]"
        style={{ animation: "lf-fade-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
      >
        <div className="border-b border-hair px-4 pb-4 pt-[18px] sm:px-6 sm:pt-[22px]">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-dim">{t("applyTo", { org: posting.org.name })}</div>
              <h2 id="guest-apply-title" className="mt-1 text-[17px] font-extrabold leading-[1.4] tracking-[-0.02em] text-ink [text-wrap:pretty]">
                {posting.title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              disabled={sending}
              aria-label={ta("close")}
              className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-control border border-hair text-[17px] text-dim transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill hover:text-ink"
            >
              ×
            </button>
          </div>
        </div>

        {done ? (
          <div className="grid gap-4 px-4 py-6 sm:px-6" style={{ animation: "lf-fade-b .3s cubic-bezier(0.4,0,0.2,1) both" }}>
            <div className="flex items-center gap-2.5 rounded-control border border-accent-fill bg-accent-soft p-4">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent-fill text-[15px] font-extrabold text-accent-fill-ink">✓</span>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold text-accent">{t("doneTitle")}</div>
                <div className="mt-px text-[13px] leading-normal text-ink">{t("doneBody", { org: posting.org.name })}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 items-center justify-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
            >
              {ta("close")}
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-5 overflow-y-auto px-4 py-5 sm:px-6">
              {/* 회원 지원과 다른 점 한 줄 */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-control bg-surface-2 px-3.5 py-3 text-[13px] leading-normal text-ink">
                <span className="min-w-0 flex-1">{t("memberNote")}</span>
                <Link href={login} className="flex-none font-bold text-accent">
                  {t("loginInstead")}
                </Link>
              </div>

              {pickPosition && (
                <section id="guest-position">
                  <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                    <h3 className="text-[15px] font-bold text-ink">{ta("pickPosition")}</h3>
                    <span className="text-[13px] text-dim">{ta("pickPositionHint")}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {wanted.map((p) => {
                      const on = applied === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            setApplied(p);
                            setAppliedErr(false);
                          }}
                          className={`inline-flex h-10 items-center rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                            on
                              ? "border-accent-fill bg-accent-soft text-accent"
                              : `bg-surface text-ink hover:border-accent-fill ${appliedErr ? "border-danger" : "border-hair"}`
                          }`}
                        >
                          {L(p)}
                        </button>
                      );
                    })}
                  </div>
                  {appliedErr && <p className="mt-2 text-[13px] font-medium text-danger">{ta("pickPositionErr")}</p>}
                </section>
              )}

              <ApplyQuestionsForm
                questions={questions}
                value={answers}
                onChange={(next) => {
                  setAnswers(next);
                  setAnswerErr({});
                }}
                errors={answerErr}
                onBusy={setUploading}
                guest
              />

              <label
                id="guest-consent"
                className={`flex cursor-pointer items-start gap-2.5 rounded-control border px-3.5 py-3 ${
                  consentErr ? "border-danger bg-danger-soft" : "border-hair bg-surface"
                }`}
              >
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setConsentErr(false);
                  }}
                  className="mt-0.5 h-4 w-4 flex-none accent-accent-fill"
                />
                <span className="text-[13px] leading-[1.6] text-ink">
                  {t.rich("consent", { org: posting.org.name, b: (c) => <b>{c}</b> })}
                </span>
              </label>

              {error && (
                <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger">
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 rounded-b-card border-t border-hair bg-surface px-4 py-4 sm:px-6">
              <span className="min-w-0 basis-full text-[13px] leading-normal text-dim sm:flex-1 sm:basis-auto">
                {t("foot", { org: posting.org.name })}
              </span>
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink sm:flex-none transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
              >
                {ta("cancel")}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={sending || uploading}
                aria-busy={sending}
                className={`inline-flex h-11 min-w-[112px] flex-1 items-center justify-center rounded-control bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink sm:flex-none transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 ${
                  sending ? "cursor-progress opacity-70" : ""
                }`}
                style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
              >
                {sending ? ta("sending") : ta("submit")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
