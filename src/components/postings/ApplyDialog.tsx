"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { useEffect, useRef, useState } from "react";
import { ApiError, applyToPosting } from "@/lib/api";
import { postingPositions, TIERS } from "@/lib/postings";
import { readSession } from "@/lib/session";
import { ApplyQuestion, JobPosting, PlayerProfile } from "@/lib/types";
import { AnswerDraft, ApplyQuestionsForm, answerErrors, toAnswerInputs } from "./ApplyQuestionsForm";
import { trackEvent } from "@/lib/visit";

const MAX = 300;

/** 지원 시점에 구단으로 넘어가는 프로필 요약 + 연락처 */
export type Applicant = Pick<PlayerProfile, "playerId" | "nickname" | "gameTitle" | "position" | "currentTier" | "region" | "level" | "discord"> & {
  email: string;
  /** 디스코드 계정 연결 여부 (설정 › 디스코드 연결) */
  discordLinked: boolean;
};

export function ApplyDialog({
  posting,
  applicant,
  onClose,
  onApplied,
  onLinkDiscord,
  preview = false,
}: {
  /** questions = 구단이 만든 지원서 질문 (없으면 메시지만) */
  posting: JobPosting & { org: { name: string }; questions?: ApplyQuestion[] };
  applicant: Applicant;
  onClose: () => void;
  /** 성공 시 — 3단계에서 카드가 "지원 완료"로 바뀝니다 */
  onApplied: (res: { applicationId: string; appliedAt: string; message: string }) => void;
  onLinkDiscord: () => void;
  /** 구단의 지원자 시점 미리보기 — 입력 확인까지만 하고 서버로 보내지 않아요 */
  preview?: boolean;
}) {
  const t = useTranslations("applyDialog");
  const L = useLabel();
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewDone, setPreviewDone] = useState(false);
  const questions = posting.questions ?? [];
  const [answers, setAnswers] = useState<Record<string, AnswerDraft>>({});
  const [answerErr, setAnswerErr] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [consentErr, setConsentErr] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 포지션이 2개 이상인 공고는 지원 포지션을 골라야 해요 (lftall-api #121) — 내 주 포지션이 있으면 미리 골라 둡니다
  const wanted = postingPositions(posting);
  const pickPosition = wanted.length > 1;
  const [applied, setApplied] = useState(() => (wanted.includes(applicant.position) ? applicant.position : ""));
  const [appliedErr, setAppliedErr] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  // 방문 흐름 지원 퍼널 (#161) — 미리보기는 빼요
  useEffect(() => {
    if (!preview) trackEvent("APPLY_OPEN");
  }, [preview]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !sending && onClose();
    window.addEventListener("keydown", onKey);
    // 창이 열린 동안 뒤 페이지 스크롤을 막습니다
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, sending]);

  const tiers = TIERS[posting.gameTitle] ?? [];
  const tierOk =
    !posting.requiredTier || tiers.indexOf(applicant.currentTier) >= tiers.indexOf(posting.requiredTier);
  const rows = [
    { label: t("game"), mine: L(applicant.gameTitle), want: L(posting.gameTitle), ok: applicant.gameTitle === posting.gameTitle },
    { label: t("position"), mine: L(applicant.position), want: wanted.map(L).join(" · "), ok: wanted.includes(applicant.position) },
    { label: t("tier"), mine: L(applicant.currentTier), want: posting.requiredTier ? t("tierMin", { tier: L(posting.requiredTier) }) : t("anyTier"), ok: tierOk },
  ];
  const mismatch = rows.some((r) => !r.ok);

  const submit = async () => {
    if (sending || uploading) return;
    if (pickPosition && !applied) {
      setAppliedErr(true);
      document.querySelector("#apply-position")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (questions.length > 0) {
      const errs = answerErrors(questions, answers, (k) => t(`q.${k}`));
      setAnswerErr(errs);
      setConsentErr(!consent);
      const first = questions.find((q) => errs[q.id]);
      if (first || !consent) {
        const el = document.querySelector(first ? `[data-err="aq-${first.id}"]` : "#apply-consent");
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    // 미리보기는 여기서 멈춰요 — 지원은 서버로 가지 않아요
    if (preview) {
      setPreviewDone(true);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await applyToPosting(
        readSession()?.accessToken ?? null,
        posting.postingId,
        msg.trim(),
        questions.length > 0 ? toAnswerInputs(questions, answers) : undefined,
        questions.length > 0 ? consent : undefined,
        pickPosition ? applied : undefined
      );
      trackEvent("APPLY_DONE");
      onApplied({ ...res, message: msg.trim() });
    } catch (e) {
      // 그사이 구단이 포지션을 바꾼 경우 — 400 INVALID_POSITION
      if (e instanceof ApiError && e.code === "INVALID_POSITION") {
        setAppliedErr(true);
        setError(t("errPosition"));
        setSending(false);
        return;
      }
      setError(e instanceof Error ? e.message : t("errFailed"));
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-3 py-3 sm:px-4 sm:py-6">
      <div className="fixed inset-0" onClick={() => !sending && onClose()} />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="apply-title"
        className="relative flex max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-48px)] w-full max-w-[560px] flex-col rounded-card border border-hair bg-bg shadow-[0_24px_64px_rgba(16,16,16,.28)]"
        style={{ animation: "lf-fade-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
      >
        <div className="border-b border-hair px-4 pb-4 pt-[18px] sm:px-6 sm:pt-[22px]">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-dim">{t("applyTo", { org: posting.org.name })}</div>
              <h2 id="apply-title" className="mt-1 text-[17px] font-extrabold leading-[1.4] tracking-[-0.02em] text-ink [text-wrap:pretty]">
                {posting.title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              disabled={sending}
              aria-label={t("close")}
              className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-control border border-hair text-[17px] text-dim transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill hover:text-ink"
            >
              ×
            </button>
          </div>
        </div>

        <div className="grid gap-5 overflow-y-auto px-4 py-5 sm:px-6">
          {/* 첨부되는 프로필 */}
          <section>
            <div className="mb-2.5 flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-bold text-ink">{t("profile")}</h3>
              <span className="text-[13px] text-dim">{t("profileHint")}</span>
            </div>
            <div className="rounded-control border border-hair bg-surface p-4">
              <div className="flex items-center gap-3">
                <span className="tabular flex h-12 w-12 flex-none items-center justify-center rounded-full bg-accent-soft text-[17px] font-extrabold text-accent">
                  {applicant.nickname.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{applicant.nickname}</span>
                    <span className="rounded-badge bg-accent-fill px-[7px] py-0.5 text-[13px] font-semibold text-accent-fill-ink">
                      {L(applicant.level === "PRO" ? "프로" : "아마추어")}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[13px] text-dim">
                    {L(applicant.gameTitle)} · {L(applicant.position)} · {L(applicant.currentTier)} · {L(applicant.region)}
                  </div>
                </div>
                <Link href={`/players/${applicant.playerId}`} target="_blank" className="flex-none text-[13px] font-bold text-accent">
                  {t("preview")}
                </Link>
              </div>

              <div className="mt-3.5 grid gap-2 sm:grid-cols-3">
                {rows.map((r) => (
                  <div key={r.label} className="rounded-control border border-hair bg-bg px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-[13px] text-dim">
                      <span
                        className={`flex h-4 w-4 flex-none items-center justify-center rounded-full text-[13px] font-extrabold ${
                          r.ok ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"
                        }`}
                      >
                        {r.ok ? "✓" : "!"}
                      </span>
                      {r.label}
                    </div>
                    <div className="mt-1 text-[15px] font-bold text-ink">{r.mine}</div>
                    <div className="mt-0.5 text-[13px] text-dim">{t("posting", { want: r.want })}</div>
                  </div>
                ))}
              </div>
              {mismatch && (
                <p className="mt-2.5 text-[13px] leading-snug text-dim">
                  {t("mismatch")}
                </p>
              )}
            </div>
            <Link href="/me/profile" className="mt-2 inline-flex text-[13px] font-semibold text-dim transition-colors duration-200 ease-lfall hover:text-accent">
              {t("editProfile")}
            </Link>
          </section>

          {pickPosition && (
            <section id="apply-position">
              <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                <h3 className="text-[15px] font-bold text-ink">{t("pickPosition")}</h3>
                <span className="text-[13px] text-dim">{t("pickPositionHint")}</span>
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
              {appliedErr && <p className="mt-2 text-[13px] font-medium text-danger">{t("pickPositionErr")}</p>}
            </section>
          )}

          {questions.length > 0 && (
            <ApplyQuestionsForm
              questions={questions}
              value={answers}
              onChange={(next) => {
                setAnswers(next);
                setAnswerErr({});
              }}
              errors={answerErr}
              onBusy={setUploading}
              preview={preview}
            />
          )}

          {/* 메시지 */}
          <section>
            <label htmlFor="apply-msg" className="mb-2 flex items-baseline gap-2">
              <span className="text-[15px] font-bold text-ink">{t("message")}</span>
              <span className="text-[13px] text-dim">{t("optional")}</span>
              <span className={`tabular ml-auto text-[13px] ${msg.length >= MAX - 20 ? "text-danger" : "text-dim"}`}>
                {msg.length} / {MAX}
              </span>
            </label>
            <textarea
              id="apply-msg"
              value={msg}
              onChange={(e) => setMsg(e.target.value.slice(0, MAX))}
              maxLength={MAX}
              rows={4}
              placeholder={t("messagePh")}
              className="block min-h-[108px] w-full resize-y rounded-control border border-hair bg-surface px-3.5 py-3 text-[15px] leading-[1.6] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]"
            />
          </section>

          {/* 연락처 */}
          <section>
            <h3 className="mb-2.5 text-[15px] font-bold text-ink">{t("contact")}</h3>
            <div className="grid gap-2">
              <div className="flex items-center gap-2.5 rounded-control border border-hair bg-surface px-3.5 py-3">
                <span className="w-16 flex-none text-[13px] text-dim">{t("email")}</span>
                <span className="tabular min-w-0 flex-1 break-all text-[15px] font-semibold text-ink">{applicant.email}</span>
              </div>
              {applicant.discordLinked ? (
                <div className="flex items-center gap-2.5 rounded-control border border-hair bg-surface px-3.5 py-3">
                  <span className="w-16 flex-none text-[13px] text-dim">{t("discord")}</span>
                  <span className="tabular min-w-0 flex-1 text-[15px] font-semibold text-ink">{applicant.discord}</span>
                  <span className="flex-none rounded-badge bg-accent-soft px-[7px] py-0.5 text-[13px] font-semibold text-accent">{t("linked")}</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5 rounded-control bg-accent-soft px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-accent">{t("noDiscord")}</div>
                    <div className="mt-0.5 text-[13px] leading-normal text-ink">
                      {t("noDiscordBody")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onLinkDiscord}
                    className="inline-flex h-9 flex-none items-center rounded-control border border-accent-fill bg-bg px-3 text-[13px] font-bold text-accent transition-colors duration-200 ease-lfall hover:bg-surface"
                  >
                    {t("connect")}
                  </button>
                </div>
              )}
            </div>
          </section>

          {questions.length > 0 && (
            <label
              id="apply-consent"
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
          )}

          {previewDone && (
            <p role="status" className="rounded-control bg-accent-soft px-3.5 py-2.5 text-[13px] font-semibold text-accent">
              {t("previewDone")}
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-control bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 rounded-b-card border-t border-hair bg-surface px-4 py-4 sm:px-6">
          <span className="min-w-0 basis-full text-[13px] leading-normal text-dim sm:flex-1 sm:basis-auto">
            {preview ? t("previewFoot") : t("foot", { org: posting.org.name })}
          </span>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-control border border-hair px-4 text-[15px] font-semibold text-ink sm:flex-none transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
          >
            {t("cancel")}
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
            {sending ? t("sending") : t("submit")}
          </button>
        </div>
      </div>
    </div>
  );
}
