"use client";

import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { ApplyAnswer } from "@/lib/types";
import { AnswersView } from "./AnswersView";

/** 지원 카드를 보는 사람 — 서버 세션 + 프로필 완성도로 판정합니다 */
export type ApplyViewer = "GUEST" | "PLAYER" | "PLAYER_INCOMPLETE" | "OTHER_ORG";

const primary =
  "flex h-12 w-full items-center justify-center rounded-control bg-accent-fill text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = {
  boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)",
} as const;
const fade = (k: number) => ({ animation: `${k % 2 ? "lf-fade-b" : "lf-fade-a"} .3s cubic-bezier(0.4,0,0.2,1) both` });

export function ApplyCard({
  postingId,
  postingTitle,
  viewer,
  closed,
  missingFields = [],
  discord,
  email,
  onApply,
  applied,
  orgName,
  applicantContact,
  onCancel,
  onGuestApply,
  returnTo,
}: {
  postingId: string;
  postingTitle: string;
  viewer: ApplyViewer;
  closed: boolean;
  /** PLAYER_INCOMPLETE 일 때 비어 있는 프로필 항목 — GET /api/me/profile/completeness */
  missingFields?: string[];
  discord?: string;
  email?: string;
  /** 2단계 지원 창을 여는 자리 */
  onApply: () => void;
  /** 이미 지원했으면 — GET /api/postings/{id}/applications/me */
  applied?: { appliedAt: string; message: string; answers?: ApplyAnswer[] } | null;
  orgName: string;
  /** 완료 안내에 쓰는 내 연락처 */
  applicantContact: { email: string; discord?: string; discordLinked: boolean };
  /** 지원 취소 (확인 창은 이 카드가 띄웁니다) */
  onCancel: () => void;
  /** 비회원 지원 창을 여는 자리 (#231) — 질문 있는 공고만 넘겨요. 없으면 로그인 버튼만 */
  onGuestApply?: () => void;
  /** 로그인 뒤 돌아올 주소 (지원 링크로 왔으면 /postings/{id}/apply) */
  returnTo?: string;
}) {
  // 문구는 messages/*.json 의 "apply" (L-2a 영어 버전, #135)
  const t = useTranslations("apply");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const [cancelOpen, setCancelOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  // 로그인 · 프로필 완성 뒤 돌아올 주소 — 지금 언어 그대로
  const next = localePath(returnTo ?? `/postings/${postingId}`, locale);
  const isApplied = viewer === "PLAYER" && !!applied;
  const viewKey = ["GUEST", "PLAYER", "PLAYER_INCOMPLETE", "OTHER_ORG"].indexOf(viewer) + (isApplied ? 1 : 0);

  return (
    <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
      <h2 className="text-[17px] font-bold text-ink">{t("apply")}</h2>
      <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim [text-wrap:pretty]">
        {isApplied
          ? t("descApplied")
          : viewer === "OTHER_ORG"
          ? t("descOrg")
          : t("descDefault")}
      </p>

      {/* 마감이면 누구든 막고, 그다음 보는 사람별로 분기합니다 */}
      <div key={`${viewKey}-${closed}`} style={fade(viewKey)}>
        {isApplied && applied ? (
          <>
            <div className="rounded-control border border-accent-fill bg-accent-soft p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent-fill text-[15px] font-extrabold text-accent-fill-ink">✓</span>
                <div className="min-w-0">
                  <div className="text-[15px] font-extrabold text-accent">{t("applied")}</div>
                  <div className="tabular mt-px text-[13px] text-ink">
                    {t("appliedAt", { date: applied.appliedAt.replaceAll("-", "."), org: orgName })}
                  </div>
                </div>
              </div>
              {applied.message && (
                <div className="mt-3 rounded-control bg-bg px-3 py-2.5">
                  <div className="text-[13px] font-semibold text-dim">{t("message")}</div>
                  <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-[13px] leading-[1.6] text-ink">{applied.message}</p>
                </div>
              )}
              {applied.answers && applied.answers.length > 0 && (
                <details className="mt-2 rounded-control bg-bg px-3 py-2.5">
                  <summary className="cursor-pointer text-[13px] font-semibold text-dim">{t("answers", { count: applied.answers.length })}</summary>
                  <div className="mt-2.5">
                    <AnswersView answers={applied.answers} compact />
                  </div>
                </details>
              )}
            </div>
            <div className="mt-3 grid gap-2">
              <div className="text-[13px] font-bold text-ink">{t("nextStep")}</div>
              <p className="text-[13px] leading-[1.6] text-dim [text-wrap:pretty]">
                {applicantContact.discordLinked
                  ? t("nextDiscord", { discord: applicantContact.discord ?? "" })
                  : t("nextEmail", { email: applicantContact.email })}
              </p>
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <Link
                href="/me/profile"
                className="inline-flex h-10 items-center rounded-control border border-hair bg-surface px-3.5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
              >
                {t("viewSentProfile")}
              </Link>
              {!closed && (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="ml-auto text-[13px] font-semibold text-dim underline underline-offset-[3px] transition-colors duration-200 ease-lfall hover:text-danger"
                >
                  {t("cancel")}
                </button>
              )}
            </div>
          </>
        ) : closed || viewer === "OTHER_ORG" ? (
          <>
            <button
              type="button"
              disabled
              className="flex h-12 w-full cursor-not-allowed items-center justify-center rounded-control border border-hair bg-surface-2 text-[15px] font-bold text-dim"
            >
              {closed ? t("closed") : t("playersOnly")}
            </button>
            <p className="mt-2.5 text-[13px] leading-snug text-dim [text-wrap:pretty]">
              {closed
                ? t("closedDesc")
                : t("orgDesc")}
            </p>
          </>
        ) : viewer === "GUEST" ? (
          <>
            <button type="button" onClick={() => setLoginOpen(true)} className={primary} style={primaryShadow}>
              {t("loginToApply")}
            </button>
            {onGuestApply ? (
              <>
                <button
                  type="button"
                  onClick={onGuestApply}
                  className="mt-2 flex h-12 w-full items-center justify-center rounded-control border border-hair bg-bg text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                >
                  {t("guestApply")}
                </button>
                <p className="mt-2.5 text-[13px] leading-snug text-dim">{t("guestHint")}</p>
              </>
            ) : (
              <p className="mt-2.5 text-[13px] leading-snug text-dim">{t("loginReturn")}</p>
            )}
          </>
        ) : viewer === "PLAYER_INCOMPLETE" ? (
          <>
            <div className="rounded-control bg-accent-soft p-3.5">
              <div className="text-[15px] font-bold text-accent">{t("incompleteTitle")}</div>
              <p className="mb-2.5 mt-1 text-[13px] leading-snug text-ink">
                {t("incompleteDesc")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {missingFields.map((m) => (
                  <span
                    key={m}
                    className="inline-flex items-center rounded-badge border bg-bg px-[9px] py-[3px] text-[13px] font-semibold text-ink"
                    style={{ borderColor: "color-mix(in srgb, var(--accent-fill) 40%, transparent)" }}
                  >
                    {L(m)}
                  </span>
                ))}
              </div>
            </div>
            <Link href={`/me/profile?next=${encodeURIComponent(next)}`} className={`${primary} mt-3`} style={primaryShadow}>
              {t("completeProfile")}
            </Link>
          </>
        ) : (
          <>
            <button type="button" onClick={onApply} className={primary} style={primaryShadow}>
              {t("apply")}
            </button>
            <ul className="mt-3 grid gap-1.5">
              {[t("bullet1"), t("bullet2")].map((b) => (
                <li key={b} className="flex gap-2 text-[13px] leading-normal text-dim">
                  <span className="mt-[7px] h-[5px] w-[5px] flex-none rounded-full bg-accent-fill" />
                  {b}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="mt-[18px] border-t border-hair pt-3.5">
        <div className="text-[13px] font-semibold text-dim">{t("contact")}</div>
        {viewer === "GUEST" ? (
          <div className="mt-2.5 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none text-dim">
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <span className="text-[13px] text-dim">{t("contactLocked")}</span>
          </div>
        ) : (
          <div className="mt-2.5 grid gap-2">
            {discord && (
              <div className="flex items-baseline gap-2">
                <span className="w-16 flex-none text-[13px] text-dim">{t("discord")}</span>
                <span className="tabular text-[13px] font-semibold text-ink">{discord}</span>
              </div>
            )}
            {email && (
              <div className="flex items-baseline gap-2">
                <span className="w-16 flex-none text-[13px] text-dim">{t("email")}</span>
                <span className="tabular break-all text-[13px] font-semibold text-ink">{email}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {loginOpen && <LoginPrompt title={postingTitle} next={next} onClose={() => setLoginOpen(false)} />}
      {cancelOpen && (
        <CancelConfirm
          orgName={orgName}
          onClose={() => setCancelOpen(false)}
          onConfirm={() => {
            setCancelOpen(false);
            onCancel();
          }}
        />
      )}
    </section>
  );
}

/** 운영자가 대신 올린 공고 (lftall-api #110) — 사이트 안 지원 대신 팀이 안내한 곳(구글 폼 · 디스코드 · 메일)으로 보냅니다.
 *  로그인 없이 누구나 열 수 있어요. 사이트 안 지원은 서버가 409 EXTERNAL_APPLY_ONLY 로 막습니다 */
export function ExternalApplyCard({ url, sourceUrl, orgName, closed }: { url: string; sourceUrl?: string; orgName: string; closed: boolean }) {
  const t = useTranslations("apply");
  const mail = url.toLowerCase().startsWith("mailto:");
  return (
    <section className="rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
      <h2 className="text-[17px] font-bold text-ink">{t("apply")}</h2>
      <p className="mb-4 mt-2 text-[13px] leading-relaxed text-dim [text-wrap:pretty]">
        {t("externalDesc", { org: orgName })}
      </p>
      {closed ? (
        <>
          <button
            type="button"
            disabled
            className="flex h-12 w-full cursor-not-allowed items-center justify-center rounded-control border border-hair bg-surface-2 text-[15px] font-bold text-dim"
          >
            {t("closed")}
          </button>
          <p className="mt-2.5 text-[13px] leading-snug text-dim [text-wrap:pretty]">{t("closedDesc")}</p>
        </>
      ) : (
        <>
          <a href={url} target="_blank" rel="noopener noreferrer" className={primary} style={primaryShadow}>
            {mail ? t("applyByMail") : t("applyExternal")}
          </a>
          <ul className="mt-3 grid gap-1.5">
            {[t("extBullet1"), t("extBullet2")].map((b) => (
              <li key={b} className="flex gap-2 text-[13px] leading-normal text-dim">
                <span className="mt-[7px] h-[5px] w-[5px] flex-none rounded-full bg-accent-fill" />
                {b}
              </li>
            ))}
          </ul>
        </>
      )}
      {sourceUrl && (
        <div className="mt-[18px] border-t border-hair pt-3.5">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] font-semibold text-accent underline underline-offset-[3px]"
          >
            {t("teamSource")}
          </a>
        </div>
      )}
    </section>
  );
}

function LoginPrompt({ title, next, onClose }: { title: string; next: string; onClose: () => void }) {
  const t = useTranslations("apply");
  const firstRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const login = `/login?next=${encodeURIComponent(next)}`;
  const opt =
    "flex h-[46px] items-center gap-2.5 rounded-control border border-hair bg-surface px-4 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="login-prompt-title"
        className="relative w-full max-w-[420px] rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]"
        style={fade(0)}
      >
        <span className="inline-flex items-center rounded-badge bg-accent-soft px-2 py-[3px] text-[13px] font-semibold text-accent">{t("loginNeeded")}</span>
        <h2 id="login-prompt-title" className="mt-3 text-[17px] font-extrabold tracking-[-0.02em] text-ink">
          {t("loginTitle")}
        </h2>
        <p className="mt-2 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
          {t.rich("loginDesc", { title, b: (c) => <strong className="text-ink">{c}</strong> })}
        </p>
        {/* 실제 OAuth 시작은 /login 화면이 맡습니다 — provider 힌트만 넘깁니다 */}
        <div className="mt-5 grid gap-2.5">
          <Link ref={firstRef} href={`${login}&provider=google`} className={opt}>
            <span className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full border border-hair text-[13px] font-extrabold">G</span>
            {t("google")}
          </Link>
          <Link href={`${login}&provider=discord`} className={opt}>
            <DiscordMark />
            {t("discordLogin")}
          </Link>
        </div>
        <p className="mt-3.5 text-[13px] leading-snug text-dim">
          {t("loginHint")}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
        >
          {t("later")}
        </button>
      </div>
    </div>
  );
}

function CancelConfirm({ orgName, onClose, onConfirm }: { orgName: string; onClose: () => void; onConfirm: () => void }) {
  const t = useTranslations("apply");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
      <div className="fixed inset-0" onClick={onClose} />
      <div role="dialog" aria-modal className="relative w-full max-w-[420px] rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]" style={fade(0)}>
        <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t("cancelTitle")}</h2>
        <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
          {t("cancelDesc", { org: orgName })}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" onClick={onConfirm} className="inline-flex h-[42px] items-center rounded-control bg-danger px-[18px] text-[15px] font-bold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90">
            {t("cancel")}
          </button>
          <button type="button" onClick={onClose} className="inline-flex h-[42px] items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2">
            {t("keep")}
          </button>
        </div>
      </div>
    </div>
  );
}

function DiscordMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="flex-none">
      <path
        fill="currentColor"
        d="M20.32 4.94A19.8 19.8 0 0 0 15.43 3.4l-.24.48c-1.99-.3-3.98-.3-5.96 0L8.99 3.4a19.8 19.8 0 0 0-4.9 1.54C1 9.6-.2 14.5.36 19.4a19.9 19.9 0 0 0 6.05 3.07l.7-1.1c-.7-.26-1.36-.58-1.98-.96l.48-.37c3.9 1.83 8.14 1.83 12.02 0l.49.37c-.62.38-1.29.7-1.99.96l.7 1.1a19.9 19.9 0 0 0 6.05-3.07c.66-5.67-1.14-10.53-3.56-14.46ZM8.2 16.1c-1.18 0-2.15-1.09-2.15-2.42S7 11.25 8.2 11.25c1.2 0 2.17 1.1 2.15 2.43 0 1.33-.96 2.42-2.15 2.42Zm7.6 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.43 2.15-2.43 2.17 1.1 2.15 2.43c0 1.33-.95 2.42-2.15 2.42Z"
      />
    </svg>
  );
}
