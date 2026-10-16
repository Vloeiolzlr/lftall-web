"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ApiError, USE_MOCK, auth } from "@/lib/api";
import { PASSWORD_HINT, passwordProblem } from "@/lib/password";
import { clearSession } from "@/lib/session";
import { Input } from "@/components/ui/Input";

// 비밀번호 찾기 (lftall-api #69)
// /forgot      POST /api/auth/password/forgot { email }          → 항상 204 (가입 여부를 숨김)
// /reset?token POST /api/auth/password/reset  { token, password } → 204, 모든 기기 로그아웃 → 로그인으로
// 구글 · 디스코드로만 가입한 계정도 같은 메일로 비밀번호를 만들 수 있어요.

const LINK_INVALID = "링크가 만료되었거나 이미 사용되었어요. 비밀번호 찾기를 다시 해 주세요. (링크는 30분 동안 한 번만 쓸 수 있어요)";

const primary =
  "inline-flex h-11 w-full items-center justify-center rounded-control bg-accent-fill px-5 text-[16px] font-bold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45";

function Card({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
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
        비밀번호가 생각났나요?{" "}
        <Link href="/login" className="font-semibold text-accent">
          로그인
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
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const v = email.trim();
    if (!v) return setError("이메일을 입력하세요");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setError("이메일 형식이 올바르지 않습니다");
    setError(null);
    setFormError(null);
    setPending(true);
    try {
      await auth.forgotPassword(v);
      setSent(v);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <Card title="메일을 확인해 주세요" desc={`${sent} 로 가입된 계정이 있으면 비밀번호 재설정 링크를 보냈어요.`}>
        <div className="grid gap-4">
          <p className="text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
            링크는 30분 동안 한 번만 쓸 수 있어요. 메일이 안 보이면 스팸함을 확인하고, 1분 뒤에 다시 요청해 주세요.
            {USE_MOCK && " (목업 모드라 실제 메일은 가지 않아요)"}
          </p>
          <button type="button" onClick={() => setSent(null)} className="text-left text-[15px] font-semibold text-accent">
            다른 이메일로 다시 보내기
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card title="비밀번호 찾기" desc="가입한 이메일을 적으면 새 비밀번호를 정하는 링크를 보내 드려요. 구글 · 디스코드로 가입했어도 비밀번호를 만들 수 있어요.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Input
          id="forgot-email"
          label="이메일"
          type="email"
          autoComplete="email"
          placeholder="name@team.gg"
          value={email}
          error={error ?? undefined}
          onChange={(e) => setEmail(e.target.value)}
        />
        {formError && <FormError text={formError} />}
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "보내는 중…" : "재설정 링크 받기"}
        </button>
      </form>
    </Card>
  );
}

export function ResetForm({ token }: { token: string }) {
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
    const problem = passwordProblem(pw);
    if (problem) next.pw = problem;
    if (pw2 !== pw) next.pw2 = "비밀번호가 일치하지 않습니다";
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
      else setErrors({ form: err instanceof ApiError ? err.message : "서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요." });
    } finally {
      setPending(false);
    }
  }

  if (fatal) {
    return (
      <Card title="링크를 쓸 수 없어요" desc={fatal}>
        <Link href="/forgot" className={primary}>
          비밀번호 찾기 다시 하기
        </Link>
      </Card>
    );
  }

  if (done) {
    return (
      <Card title="비밀번호를 바꿨어요" desc="로그인돼 있던 모든 기기에서 로그아웃됐어요. 새 비밀번호로 다시 로그인해 주세요.">
        {/* 새로 열어서 헤더의 로그인 표시도 같이 맞춤 */}
        <a href="/login" className={primary}>
          로그인하기
        </a>
      </Card>
    );
  }

  return (
    <Card title="새 비밀번호 정하기" desc="바꾸면 로그인돼 있던 모든 기기에서 로그아웃돼요.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <div>
          <Input
            id="reset-pw"
            label="새 비밀번호"
            type="password"
            autoComplete="new-password"
            placeholder="8~72자 · 영문 · 숫자 · 특수문자"
            value={pw}
            error={errors.pw}
            onChange={(e) => setPw(e.target.value)}
          />
          {!errors.pw && <p className="mt-1.5 text-[13px] text-dim">{PASSWORD_HINT}</p>}
        </div>
        <Input
          id="reset-pw2"
          label="새 비밀번호 확인"
          type="password"
          autoComplete="new-password"
          placeholder="한 번 더 입력"
          value={pw2}
          error={errors.pw2}
          onChange={(e) => setPw2(e.target.value)}
        />
        {errors.form && <FormError text={errors.form} />}
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "바꾸는 중…" : "비밀번호 바꾸기"}
        </button>
      </form>
    </Card>
  );
}
