"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { AdminInviteInfo, ApiError, adminAuth } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { levelLabel } from "@/lib/admin-admins";
import { Input } from "@/components/ui/Input";

// 관리자 초대 수락 (lftall-api #51)
// 1) GET  /api/auth/admin/invite?token=     → { name, email, level, expiresAt }
// 2) POST /api/auth/admin/invite/accept     → 204 { token, password }
// 그다음 /admin/login 에서 처음 로그인할 때 인증 앱을 등록합니다.

const ERRORS: Record<string, string> = {
  INVITE_NOT_FOUND: "링크가 올바르지 않아요. 메일의 링크를 다시 열어 주세요. 이미 수락했다면 관리자 로그인으로 가세요.",
  INVITE_EXPIRED: "링크가 만료됐어요. 최고관리자에게 초대 메일을 다시 보내 달라고 해 주세요.",
  EMAIL_IN_USE: "이 이메일은 일반 회원이 이미 쓰고 있어요. 최고관리자에게 다른 이메일로 초대해 달라고 해 주세요.",
};
const messageOf = (e: unknown) =>
  e instanceof ApiError ? ERRORS[e.code ?? ""] ?? e.message : "불러오지 못했어요. 잠시 후 다시 시도해 주세요.";

const primary =
  "inline-flex h-11 w-full items-center justify-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45";

export function AdminInviteForm({ token }: { token: string }) {
  const [info, setInfo] = useState<AdminInviteInfo | null>(null);
  const [fatal, setFatal] = useState<string | null>(token ? null : ERRORS.INVITE_NOT_FOUND);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errors, setErrors] = useState<{ pw?: string; pw2?: string; form?: string }>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    adminAuth.invite(token).then(setInfo, (e) => setFatal(messageOf(e)));
  }, [token]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const next: typeof errors = {};
    if (pw.length < 8 || pw.length > 72) next.pw = "비밀번호는 8~72자로 정해 주세요.";
    if (pw2 !== pw) next.pw2 = "비밀번호가 서로 달라요.";
    setErrors(next);
    if (next.pw || next.pw2) return;
    setPending(true);
    try {
      await adminAuth.acceptInvite(token, pw);
      setDone(true);
    } catch (err) {
      // 링크 문제(없음 · 만료 · 이메일 겹침)는 다시 시도해도 같아서 화면 전체를 안내로 바꿉니다
      if (err instanceof ApiError && err.code && ERRORS[err.code]) setFatal(ERRORS[err.code]);
      else setErrors({ form: messageOf(err) });
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-start justify-center bg-surface-2 px-4 pb-24 pt-[12vh]">
      <div className="w-full max-w-[440px] rounded-card border border-hair bg-bg p-7 shadow-card dark:shadow-card-dark">
        <div className="flex items-center gap-2.5">
          <span role="img" aria-label="LFTALL" className="inline-flex items-center gap-1.5 whitespace-nowrap leading-none text-ink">
            <span className="text-[20px] font-black tracking-[-0.045em]">LFT</span>
            <span aria-hidden className="h-4 w-0.5 rounded-[1px] bg-accent-fill" />
            <span className="text-[20px] font-light tracking-[-0.02em]">ALL</span>
          </span>
          <span className="rounded-badge bg-ink px-[7px] py-0.5 text-[13px] font-extrabold tracking-[0.02em] text-bg">ADMIN</span>
        </div>

        <h1 className="mt-6 text-[22px] font-extrabold tracking-[-0.03em] text-ink">관리자 초대 수락</h1>

        {fatal ? (
          <div className="mt-4 grid gap-4">
            <p className="text-[15px] leading-relaxed text-danger [text-wrap:pretty]">{fatal}</p>
            <Link href="/admin/login" className="text-[13px] font-bold text-accent">
              관리자 로그인으로 →
            </Link>
          </div>
        ) : done ? (
          <div className="mt-4 grid gap-4">
            <p className="text-[15px] leading-relaxed text-ink [text-wrap:pretty]">
              비밀번호를 정했어요. 이제 관리자 로그인에서 처음 한 번 인증 앱(Google Authenticator 등)을 등록하면 계정이 켜집니다.
            </p>
            <Link href="/admin/login" className={primary}>
              관리자 로그인으로
            </Link>
          </div>
        ) : !info ? (
          <p className="mt-4 text-[15px] text-dim">초대 정보를 불러오는 중…</p>
        ) : (
          <form onSubmit={onSubmit} className="mt-4 grid gap-4" noValidate>
            <dl className="grid gap-2 rounded-control border border-hair bg-surface p-3.5 text-[15px]">
              {(
                [
                  ["이름", info.name],
                  ["이메일", info.email],
                  ["등급", levelLabel(info.level)],
                  ["링크 만료", adminTime(info.expiresAt, true)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-20 flex-none text-[13px] text-dim">{k}</dt>
                  <dd className="tabular min-w-0 font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
            <Input id="invite-pw" label="비밀번호" type="password" autoComplete="new-password" placeholder="8자 이상" value={pw} error={errors.pw} onChange={(e) => setPw(e.target.value)} />
            <Input id="invite-pw2" label="비밀번호 확인" type="password" autoComplete="new-password" placeholder="한 번 더 입력" value={pw2} error={errors.pw2} onChange={(e) => setPw2(e.target.value)} />
            {errors.form && <p className="text-[15px] font-medium text-danger">{errors.form}</p>}
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "저장 중…" : "비밀번호 정하기"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
