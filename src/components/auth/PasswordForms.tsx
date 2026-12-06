"use client";

import { FormEvent, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { ApiError, USE_MOCK, auth } from "@/lib/api";
import { passwordIssue } from "@/lib/password";
import { clearSession } from "@/lib/session";
import { Input } from "@/components/ui/Input";

// 비밀번호 찾기 (lftall-api #69)
// /forgot      POST /api/auth/password/forgot { email }          → 항상 204 (가입 여부를 숨김)
// /reset?token POST /api/auth/password/reset  { token, password } → 204, 모든 기기 로그아웃 → 로그인으로
// 구글 · 디스코드로만 가입한 계정도 같은 메일로 비밀번호를 만들 수 있어요.

const primary =
  "inline-flex h-11 w-full items-center justify-center rounded-control bg-accent-fill px-5 text-[16px] font-bold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45";

function Card({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  const t = useTranslations("auth");
  return (
    <main className="mx-auto w-full max-w-[460px] px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-16">
      <div
        className="rounded-card border border-hair bg-surface p-5 sm:p-7"
        style={{ boxShadow: "var(--shadow-card), 0 24px 60px color-mix(in srgb, var(--accent-fill) 14%, transparent)" }}
      >
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{title}</h1>
        <p className="mb-6 mt-2 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">{desc}</p>
        {children}
      </div>
      <p className="mt-4 text-center text-[15px] text-dim">
        {t("pwRemembered")}{" "}
        <Link href="/login" className="font-semibold text-accent">
          {t("tabLogin")}
        </Link>
      </p>
    </main>
  );
}

function FormError({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
      <span className="flex-none tabular text-[13px] font-semibold text-danger">!</span>
      <span className="text-[13px] font-medium text-danger">{text}</span>
    </div>
  );
}

export function ForgotForm() {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const v = email.trim();
    if (!v) return setError(t("emailRequired"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setError(t("emailBad"));
    setError(null);
    setFormError(null);
    setPending(true);
    try {
      await auth.forgotPassword(v);
      setSent(v);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : t("network"));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <Card title={t("forgotSentTitle")} desc={t("forgotSentDesc", { email: sent })}>
        <div className="grid gap-4">
          <p className="text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
            {t("forgotSentBody")}
            {USE_MOCK && " (목업 모드라 실제 메일은 가지 않아요)"}
          </p>
          <button type="button" onClick={() => setSent(null)} className="text-left text-[15px] font-semibold text-accent">
            {t("forgotAgain")}
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card title={t("forgotTitle")} desc={t("forgotDesc")}>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Input
          id="forgot-email"
          label={t("email")}
          type="email"
          autoComplete="email"
          placeholder="name@team.gg"
          value={email}
          error={error ?? undefined}
          onChange={(e) => setEmail(e.target.value)}
        />
        {formError && <FormError text={formError} />}
        <button type="submit" disabled={pending} className={primary}>
          {pending ? t("sending") : t("forgotSubmit")}
        </button>
      </form>
    </Card>
  );
}

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const locale = useLocale() as Locale;
  const LINK_INVALID = t("resetInvalid");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errors, setErrors] = useState<{ pw?: string; pw2?: string; form?: string }>({});
  const [fatal, setFatal] = useState<string | null>(token ? null : LINK_INVALID);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const next: typeof errors = {};
    const issue = passwordIssue(pw);
    if (issue) next.pw = issue === "length" ? t("pwLength") : t("pwMix");
    if (pw2 !== pw) next.pw2 = t("pwMismatch");
    setErrors(next);
    if (next.pw || next.pw2) return;
    setPending(true);
    try {
      await auth.resetPassword(token, pw);
      clearSession(); // 서버가 이 회원의 모든 로그인을 끊었어요 — 이 브라우저 기록도 지움
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === "RESET_LINK_INVALID") setFatal(LINK_INVALID);
      else if (err instanceof ApiError && err.fields?.password) setErrors({ pw: err.fields.password });
      else setErrors({ form: err instanceof ApiError ? err.message : t("network") });
    } finally {
      setPending(false);
    }
  }

  if (fatal) {
    return (
      <Card title={t("resetInvalidTitle")} desc={fatal}>
        <Link href="/forgot" className={primary}>
          {t("resetRetry")}
        </Link>
      </Card>
    );
  }

  if (done) {
    return (
      <Card title={t("resetDoneTitle")} desc={t("resetDoneDesc")}>
        {/* 새로 열어서 헤더의 로그인 표시도 같이 맞춤 */}
        <a href={localePath("/login", locale)} className={primary}>
          {t("resetLogin")}
        </a>
      </Card>
    );
  }

  return (
    <Card title={t("resetTitle")} desc={t("resetDesc")}>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <div>
          <Input
            id="reset-pw"
            label={t("newPw")}
            type="password"
            autoComplete="new-password"
            placeholder={t("pwPlaceholderSignup")}
            value={pw}
            error={errors.pw}
            onChange={(e) => setPw(e.target.value)}
          />
          {!errors.pw && <p className="mt-1.5 text-[13px] text-dim">{t("pwHint")}</p>}
        </div>
        <Input
          id="reset-pw2"
          label={t("newPw2")}
          type="password"
          autoComplete="new-password"
          placeholder={t("pw2Placeholder")}
          value={pw2}
          error={errors.pw2}
          onChange={(e) => setPw2(e.target.value)}
        />
        {errors.form && <FormError text={errors.form} />}
        <button type="submit" disabled={pending} className={primary}>
          {pending ? t("changing") : t("resetSubmit")}
        </button>
      </form>
    </Card>
  );
}
