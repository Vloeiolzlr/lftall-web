"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminChallenge, ApiError, adminAuth } from "@/lib/api";
import { saveSession } from "@/lib/session";
import { Input } from "@/components/ui/Input";

// 관리자 로그인 (lftall-api #37)
// 1) POST /api/auth/admin/login { email, password } → { challenge, setup, otpauthUrl? }
// 2) setup 이면 인증 앱에 등록(QR · 설정 키) → POST /api/auth/admin/verify { challenge, code } → 로그인 쿠키
// 코드를 5번 틀리거나 5분이 지나면 처음(비밀번호)부터 다시 합니다.

/** 이 코드가 오면 확인 단계가 끝난 것 — 비밀번호부터 다시 */
const RESTART = ["TOO_MANY_ATTEMPTS", "CHALLENGE_EXPIRED"];

const primary =
  "inline-flex h-11 w-full items-center justify-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45";

/** otpauth://totp/...?secret=ABCD... → "ABCD EFGH ..." (인증 앱에 직접 입력할 때) */
function setupKey(url?: string) {
  if (!url) return "";
  const m = /[?&]secret=([A-Z2-7]+)/i.exec(url);
  return m ? m[1].toUpperCase().replace(/(.{4})/g, "$1 ").trim() : "";
}

/** 인증 앱 등록용 QR — qrcode 패키지로 브라우저에서 그립니다 (비밀 값이 밖으로 나가지 않게) */
function TotpQr({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    import("qrcode")
      .then((q) => q.toDataURL(url, { margin: 1, width: 176 }))
      .then((d) => live && setSrc(d))
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [url]);
  return (
    <div className="flex h-[176px] w-[176px] flex-none items-center justify-center rounded-control border border-hair bg-white">
      {/* data: 주소라 next/image 최적화가 필요 없어요 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="인증 앱 등록 QR 코드" width={176} height={176} /> : <span className="text-[13px] text-dim">QR 준비 중…</span>}
    </div>
  );
}

export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<AdminChallenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!email.trim() || !pw) return setError("이메일과 비밀번호를 입력해 주세요.");
    setPending(true);
    setError(null);
    try {
      setStep(await adminAuth.login(email.trim(), pw));
      setCode("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "로그인하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    if (pending || !step) return;
    const c = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(c)) return setError("인증 앱에 보이는 6자리 숫자를 입력해 주세요.");
    setPending(true);
    setError(null);
    try {
      saveSession(await adminAuth.verify(step.challenge, c));
      // 새 쿠키로 미들웨어 · 관리자 레이아웃을 다시 거치도록 페이지째 이동
      window.location.assign("/admin");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "확인하지 못했어요. 잠시 후 다시 시도해 주세요.";
      if (err instanceof ApiError && err.code && RESTART.includes(err.code)) {
        setStep(null);
        setPw("");
      }
      setCode("");
      setError(msg);
      setPending(false);
    }
  }

  const key = setupKey(step?.otpauthUrl);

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

        {!step ? (
          <form onSubmit={onLogin} className="mt-6 grid gap-4" noValidate>
            <div>
              <h1 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">관리자 로그인</h1>
              <p className="mt-1.5 text-[15px] text-dim">비밀번호를 확인한 뒤 인증 앱 코드를 입력합니다.</p>
            </div>
            <Input id="admin-email" label="이메일" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input id="admin-pw" label="비밀번호" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            {error && <p className="text-[15px] font-medium text-danger">{error}</p>}
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "확인 중…" : "다음"}
            </button>
          </form>
        ) : (
          <form onSubmit={onVerify} className="mt-6 grid gap-4" noValidate>
            <div>
              <h1 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{step.setup ? "인증 앱 등록" : "2단계 인증"}</h1>
              <p className="mt-1.5 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
                {step.setup
                  ? "Google Authenticator 같은 인증 앱으로 QR 을 찍거나 설정 키를 입력한 뒤, 앱에 뜬 6자리 코드를 넣어 주세요. 처음 한 번만 합니다."
                  : "인증 앱에 뜬 6자리 코드를 입력해 주세요."}
              </p>
            </div>

            {step.setup && step.otpauthUrl && (
              <div className="flex flex-wrap items-center gap-4 rounded-control border border-hair bg-surface p-3.5">
                <TotpQr url={step.otpauthUrl} />
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <span className="text-[13px] font-semibold text-dim">설정 키</span>
                  <code className="tabular break-all text-[15px] font-bold text-ink">{key}</code>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard
                          ?.writeText(key.replace(/\s/g, ""))
                          .then(() => setCopied(true))
                          .catch(() => {})
                      }
                      className="text-[13px] font-bold text-accent"
                    >
                      {copied ? "복사했어요" : "키 복사"}
                    </button>
                    {/* 휴대폰에서 이 화면을 열었을 때 — 누르면 인증 앱이 열립니다 */}
                    <a href={step.otpauthUrl} className="text-[13px] font-bold text-accent">
                      휴대폰에서 바로 등록
                    </a>
                  </div>
                </div>
              </div>
            )}

            <Input
              id="admin-code"
              label="인증 코드"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              placeholder="123456"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d\s]/g, ""))}
              className="tabular tracking-[0.2em]"
            />
            {error && <p className="text-[15px] font-medium text-danger">{error}</p>}
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "확인 중…" : "로그인"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep(null);
                setPw("");
                setError(null);
              }}
              className="justify-self-center text-[13px] font-bold text-dim hover:text-ink"
            >
              처음으로
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
