"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { useSearchParams } from "next/navigation";
import { ApiError, USE_MOCK, auth } from "@/lib/api";
import { passwordIssue } from "@/lib/password";
import { postLoginPath, safeNextPath, saveSession } from "@/lib/session";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Dialog } from "@/components/ui/Dialog";
import { trackEvent } from "@/lib/visit";

// 기획서 3.1 인증 — 가입 시 role(PLAYER/ORG/HOST)을 고르고 이후 UI·API 권한이 분기됩니다.
// 서버 모드: POST /api/auth/{login,signup} · 구글/디스코드는 /oauth2/authorization/{provider} (프록시로 서버에 감).
// 목업 모드(NEXT_PUBLIC_API_BASE_URL 비움): 화면 확인용 가짜 세션만 저장합니다.

/** 소셜 로그인이 실패하면 서버가 /login?error=코드 로 돌려보냅니다 — 문구는 messages auth.oauth.{코드} */
const OAUTH_ERRORS = [
  "OAUTH_FAILED",
  "OAUTH_EMAIL_REQUIRED",
  "OAUTH_EMAIL_UNVERIFIED",
  "OAUTH_ALREADY_LINKED",
  "ACCOUNT_SUSPENDED",
  "ACCOUNT_WITHDRAWING",
  "INVALID_CREDENTIALS",
] as const;

// 서버가 받는 게임만 (lftall-api Codes.Game · types.ts GameTitle) — 다른 게임은 가입이 400 으로 막혀요
export const GAMES = ["오버워치 2", "발로란트", "리그 오브 레전드"];

type Mode = "login" | "signup";
export type Role = "PLAYER" | "ORG" | "HOST";
type Errors = Partial<Record<"email" | "pw" | "pw2" | "nickname" | "hostName" | "orgName" | "agree" | "code", string>>;

// 역할 이름 · 할 수 있는 것 문구는 messages auth.role · auth.roleDesc · auth.roleCan (L-3a #139)

/** 메일 코드 다시 받기 대기 (서버 1분에 한 번, lftall-api #104) */
const RESEND_SECONDS = 60;

export function AuthForm({ mode: initialMode = "login" }: { mode?: Mode }) {
  const t = useTranslations("auth");
  const locale = useLocale() as Locale;
  const L = useLabel();
  const pwMsg = (pw: string) => {
    const k = passwordIssue(pw);
    return k === "length" ? t("pwLength") : k === "mix" ? t("pwMix") : null;
  };
  const [mode, setMode] = useState<Mode>(initialMode);
  const [role, setRole] = useState<Role>("PLAYER");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [nickname, setNickname] = useState("");
  const [hostName, setHostName] = useState("");
  const [orgName, setOrgName] = useState("");
  // 이메일 가입 전 역할 확인 창 (#121) — 소셜은 /signup/social 에서 고름 (lftall-api #154)
  const [confirmRole, setConfirmRole] = useState<"email" | null>(null);
  const [mainGame, setMainGame] = useState(GAMES[0]);
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState<"login" | Role | null>(null);
  const [pending, setPending] = useState(false);
  // 이메일 인증 코드 (lftall-api #104) — 가입은 "코드 받기", 로그인은 인증 안 된 예전 회원만 (403 EMAIL_VERIFY_REQUIRED)
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState<string | null>(null); // 코드를 보낸 이메일
  const [codeNotice, setCodeNotice] = useState<string | null>(null);
  const [needCode, setNeedCode] = useState(false); // 로그인 코드 칸
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const params = useSearchParams();
  // 잠금 카드에서 ?next=/orgs/o1 처럼 넘어옵니다 — 로그인 후 그 화면으로 돌려보냅니다
  const nextPath = safeNextPath(params.get("next"));
  const oauthError = params.get("error");
  const [serverError, setServerError] = useState<string | null>(null);
  // 주소의 ?error= 가 바뀔 때마다 (같은 화면 안에서 주소만 바뀌어도) 안내를 다시 맞춥니다
  useEffect(() => {
    if (oauthError) setServerError(t(`oauth.${(OAUTH_ERRORS as readonly string[]).includes(oauthError) ? oauthError : "OAUTH_FAILED"}`));
  }, [oauthError, t]);

  // 소셜로 처음 오면 서버가 /signup/social 로 보내서 회원 종류 · 이름 · 약관을 고른 뒤 가입해요 (lftall-api #154).
  // 가입 화면에서 고른 역할은 그 화면의 처음 선택값으로 넘깁니다 (확인 창은 그 화면이 대신함)
  const socialOff = USE_MOCK;
  function startOAuth(provider: "google" | "discord") {
    const base = auth.oauthUrl(provider, mode === "signup" ? role : undefined);
    const url = base + (nextPath ? `${base.includes("?") ? "&" : "?"}next=${encodeURIComponent(nextPath)}` : "");
    // 페이지 이동(구글 · 디스코드 화면) 이라 router 가 아니라 주소를 바꿉니다
    window.location.assign(url);
  }

  const isSignup = mode === "signup";

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
    setServerError(null); // 로그인에서 난 서버 에러(비밀번호 틀림 등)가 가입 화면에 남지 않게
    setDone(null);
    resetCode();
  }

  function resetCode() {
    setCode("");
    setCodeSent(null);
    setCodeNotice(null);
    setNeedCode(false);
  }

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  /** 가입: 코드 메일 받기 · 다시 받기 */
  async function sendSignupCode() {
    if (!emailOk) {
      setErrors((x) => ({ ...x, email: email.trim() ? t("emailBad") : t("emailRequired") }));
      return;
    }
    setSending(true);
    setServerError(null);
    setErrors((x) => ({ ...x, email: undefined, code: undefined }));
    try {
      await auth.signupCode(email.trim(), locale);
      setCodeSent(email.trim());
      setCooldown(RESEND_SECONDS);
      setCodeNotice(
        USE_MOCK
          ? "목업 모드예요. 아무 6자리 숫자나 넣으면 돼요."
          : t("codeSent", { email: email.trim() })
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_TAKEN") setErrors((x) => ({ ...x, email: err.message }));
      else if (err instanceof ApiError) setServerError(err.message);
      else setServerError(t("network"));
    } finally {
      setSending(false);
    }
  }

  /** 로그인: 코드 다시 받기 — 코드 없이 로그인하면 서버가 새 코드를 보내고 다시 403 */
  async function resendLoginCode() {
    setSending(true);
    try {
      await auth.login(email, pw);
    } catch {
      // 403 EMAIL_VERIFY_REQUIRED 가 정상 — 메일만 다시 감
    } finally {
      setSending(false);
      setCooldown(RESEND_SECONDS);
      setCodeNotice(t("codeResent", { email: email.trim() }));
    }
  }

  async function submit() {
    const e: Errors = {};
    if (!email.trim()) e.email = t("emailRequired");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = t("emailBad");
    if (!pw) e.pw = t("pwRequired");
    else if (isSignup && pwMsg(pw)) e.pw = pwMsg(pw)!; // 로그인은 예전 비밀번호도 되게 검사 안 함
    if (((isSignup && codeSent) || (!isSignup && needCode)) && !/^\d{6}$/.test(code.trim())) {
      e.code = t("codeRequired");
    }
    if (isSignup) {
      if (pw2 !== pw) e.pw2 = t("pwMismatch");
      if (role === "PLAYER" && !nickname.trim()) e.nickname = t("nicknameRequired");
      if (role === "HOST" && !hostName.trim()) e.hostName = t("hostNameRequired");
      else if (role === "HOST" && hostName.trim().length > 50) e.hostName = t("max50");
      // 구단 이름은 가입 때 직접 — 비우면 서버가 400 ORG_NAME_REQUIRED (#191)
      if (role === "ORG" && !orgName.trim()) e.orgName = t("orgNameRequired");
      else if (role === "ORG" && orgName.trim().length > 50) e.orgName = t("max50");
      if (!agree) e.agree = t("required");
    }
    setErrors(e);
    // 입력을 고쳐 다시 누르면 지난 서버 에러는 지워요 (새 요청 결과로 다시 채움)
    setServerError(null);
    if (Object.keys(e).length > 0) return;

    // 가입은 두 단계 — 입력 검사를 다 통과하면 코드 메일을 보내고 코드 칸을 열어요. 코드를 넣고 다시 누르면 가입
    if (isSignup && !codeSent) {
      await sendSignupCode();
      return;
    }

    // 가입 직전에 역할 확인 창 (역할은 나중에 직접 못 바꿔요, #121)
    if (isSignup && confirmRole !== "email") {
      setConfirmRole("email");
      return;
    }
    setConfirmRole(null);

    // 서버 주소가 없으면(NEXT_PUBLIC_API_BASE_URL 미설정) 화면 확인용 성공 상태만 보여줍니다.
    // 목업 세션도 저장해 헤더 내 메뉴·next 복귀를 확인할 수 있게 합니다.
    // 로그인은 이메일에 "org" 가 들어가면 구단, "host" 면 주최자, 아니면 선수로 취급합니다 (예: org@t1.gg · host@cup.gg).
    if (USE_MOCK) {
      const mockRole = isSignup ? role : /org/i.test(email) ? "ORG" : /host/i.test(email) ? "HOST" : "PLAYER";
      saveSession({
        accessToken: "mock-token",
        role: mockRole,
        user: {
          displayName:
            mockRole === "ORG"
              ? (isSignup && orgName.trim()) || "T1 Overwatch"
              : mockRole === "HOST"
                ? (isSignup && hostName.trim()) || "Weekly Cup"
                : (isSignup && nickname.trim()) || "Haewol",
          email,
        },
      });
      setDone(isSignup ? role : "login");
      window.location.assign(localePath(isSignup && role === "ORG" ? "/me/org/new" : postLoginPath(mockRole, nextPath), locale));
      return;
    }

    setPending(true);
    setServerError(null);
    try {
      const tokens = isSignup
        ? await auth.signup({
            email,
            password: pw,
            role,
            agreedToTerms: agree,
            emailCode: code.trim(),
            locale, // 알림 · 메일 언어 = 지금 화면 언어 (#147)
            // ORG 는 계정 + 구단 이름만 먼저, 나머지 구단 정보는 POST /api/orgs 로 따로 보냅니다
            ...(role === "PLAYER" ? { nickname, mainGameTitle: mainGame } : {}),
            ...(role === "HOST" ? { hostName: hostName.trim() } : {}),
            ...(role === "ORG" ? { orgName: orgName.trim() } : {}),
          })
        : await auth.login(email, pw, needCode ? code.trim() : undefined);

      saveSession(tokens);
      if (isSignup) trackEvent("SIGNUP_DONE"); // 방문 흐름 가입 퍼널 (#161)
      setDone(isSignup ? role : "login");
      // 구단으로 가입했으면 구단 정보 입력으로 이어집니다
      // router.push 는 로그인 전에 그려 둔 화면(연락처 가림 등)을 다시 꺼내 쓸 수 있어서, 페이지를 새로 엽니다
      window.location.assign(
        localePath(isSignup && role === "ORG" ? "/me/org/new" : postLoginPath(tokens.role, nextPath), locale)
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_VERIFY_REQUIRED") {
        // 인증 전에 가입한 이메일 회원 — 서버가 코드 메일을 보냈어요. 코드 칸을 열고 같이 다시 로그인
        setNeedCode(true);
        setCooldown(RESEND_SECONDS);
        setCodeNotice(err.message);
        setServerError(null);
      } else if (err instanceof ApiError && err.code?.startsWith("EMAIL_CODE")) {
        setErrors({ code: err.message });
        setServerError(null);
      } else if (err instanceof ApiError && err.code === "EMAIL_TAKEN") {
        setErrors({ email: err.message });
        setServerError(null);
      } else if (err instanceof ApiError) {
        // 서버가 fields 를 주면 그대로 필드 오류로 흡수합니다.
        if (err.fields) setErrors(err.fields as Errors);
        setConfirmRole(null);
        setServerError(err.fields ? null : err.message);
      } else {
        setServerError(t("network"));
      }
    } finally {
      setPending(false);
    }
  }

  if (done) {
    const copy =
      done === "login"
        ? nextPath
          ? {
              kicker: "POST /api/auth/login",
              title: t("doneLoginTitle"),
              body: t("doneLoginBack", { path: nextPath }),
              cta: t("doneBackCta"),
            }
          : {
              kicker: "POST /api/auth/login",
              title: t("doneLoginTitle"),
              body: t("doneLoginBody"),
              cta: t("doneLoginCta"),
            }
        : done === "HOST"
          ? {
              kicker: "POST /api/auth/signup · HOST",
              title: t("doneHostTitle"),
              body: t("doneHostBody"),
              cta: t("doneHostCta"),
            }
        : done === "PLAYER"
          ? {
              kicker: "POST /api/auth/signup · PLAYER",
              title: t("donePlayerTitle"),
              body: t("donePlayerBody", { game: L(mainGame) }),
              cta: t("donePlayerCta"),
            }
          : {
              kicker: "POST /api/auth/signup · ORG",
              title: t("doneOrgTitle"),
              body: t("doneOrgBody"),
              cta: t("doneOrgCta"),
            };

    return (
      <div className="rounded-card border border-hair bg-surface p-5 sm:p-7" style={{ boxShadow: "var(--shadow-card), 0 24px 60px color-mix(in srgb, var(--accent-fill) 14%, transparent)" }}>
        <Badge tone="accent" className="tabular">
          {copy.kicker}
        </Badge>
        <h2 className="mt-4 text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{copy.title}</h2>
        <p className="mt-2.5 text-[15px] leading-relaxed text-dim">{copy.body}</p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button onClick={() => setDone(null)}>{copy.cta}</Button>
          <Button variant="ghost" onClick={() => setDone(null)}>
            {t("doneAgain")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 흰 알약이 미끄러지고 라벨 색만 바뀝니다 */}
      <div
        className="relative mb-5 flex gap-1 rounded-control p-1"
        style={{ background: "color-mix(in srgb, var(--surface-2) 85%, transparent)" }}
      >
        <span
          className="absolute bottom-1 left-1 top-1 w-[calc(50%-6px)] rounded-control bg-bg shadow-card transition-transform duration-300 ease-lfall dark:shadow-card-dark"
          style={{ transform: isSignup ? "translateX(calc(100% + 4px))" : "translateX(0)" }}
        />
        {(["login", "signup"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => switchMode(m)}
            className={`relative h-9 flex-1 whitespace-nowrap rounded-control text-[15px] font-semibold transition-colors duration-200 ease-lfall ${
              mode === m ? "text-ink" : "text-dim"
            }`}
          >
            {m === "login" ? t("tabLogin") : t("tabSignup")}
          </button>
        ))}
      </div>

      <div
        key={mode}
        className="rounded-card border border-hair bg-surface p-5 sm:p-7"
        style={{
          animation: "lf-fade-a .3s cubic-bezier(0.4,0,0.2,1) both",
          boxShadow: "var(--shadow-card), 0 24px 60px color-mix(in srgb, var(--accent-fill) 14%, transparent)",
        }}
      >
        <h2 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">
          {isSignup ? t("signupTitle") : t("loginTitle")}
        </h2>
        <p className="mb-6 mt-2 text-[15px] leading-relaxed text-dim">
          {isSignup ? t("signupLead") : t("loginLead")}
        </p>

        {isSignup && (
          <div className="mb-5">
            <p className="mb-2 text-[15px] font-semibold text-ink">{t("rolePick")}</p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <RoleOption
                active={role === "PLAYER"}
                onClick={() => setRole("PLAYER")}
                title={t("role.PLAYER")}
                desc={t("roleDesc.PLAYER")}
              />
              <RoleOption
                active={role === "ORG"}
                onClick={() => setRole("ORG")}
                title={t("role.ORG")}
                desc={t("roleDesc.ORG")}
              />
              <RoleOption
                active={role === "HOST"}
                onClick={() => setRole("HOST")}
                title={t("role.HOST")}
                desc={t("roleDesc.HOST")}
              />
            </div>
          </div>
        )}

        {/* 입력칸에서 엔터를 누르면 로그인 · 가입 버튼과 같게 (한글 입력 조합 중 엔터와 체크박스는 빼고) */}
        <div
          className="grid gap-4"
          onKeyDown={(e) => {
            const el = e.target as HTMLElement;
            if (e.key !== "Enter" || e.nativeEvent.isComposing || pending) return;
            if (el instanceof HTMLInputElement && el.type !== "checkbox") {
              e.preventDefault();
              void submit();
            }
          }}
        >
          <Input
            id="email"
            label={t("email")}
            type="email"
            placeholder="name@team.gg"
            value={email}
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              resetCode(); // 이메일을 바꾸면 받은 코드는 못 씀
            }}
          />

          <Input
            id="pw"
            label={t("pw")}
            type="password"
            placeholder={isSignup ? t("pwPlaceholderSignup") : t("pw")}
            value={pw}
            error={errors.pw}
            onChange={(e) => setPw(e.target.value)}
          />
          {isSignup && !errors.pw && <p className="-mt-2.5 text-[13px] text-dim">{t("pwHint")}</p>}

          {isSignup && (
            <Input
              id="pw2"
              label={t("pw2")}
              type="password"
              placeholder={t("pw2Placeholder")}
              value={pw2}
              error={errors.pw2}
              onChange={(e) => setPw2(e.target.value)}
            />
          )}

          {isSignup && role === "PLAYER" && (
            <>
              <Input
                id="nickname"
                label={t("nickname")}
                placeholder={t("nicknamePlaceholder")}
                value={nickname}
                error={errors.nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
              <Select
                id="mainGame"
                label={t("mainGame")}
                value={mainGame}
                onChange={setMainGame}
                options={GAMES.map((g) => ({ value: g, label: L(g) }))}
              />
            </>
          )}

          {isSignup && role === "HOST" && (
            <Input
              id="hostName"
              label={t("hostName")}
              placeholder={t("hostNamePlaceholder")}
              maxLength={50}
              value={hostName}
              error={errors.hostName}
              onChange={(e) => setHostName(e.target.value)}
            />
          )}

          {isSignup && role === "ORG" && (
            <Input
              id="orgName"
              label={t("orgName")}
              placeholder={t("orgNamePlaceholder")}
              maxLength={50}
              value={orgName}
              error={errors.orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
          )}

          {/* 나머지 구단 정보(종목·지역·연락처)는 가입 다음 단계인 /me/org/new 에서 받습니다 */}
          {isSignup && role === "ORG" && (
            <div className="grid gap-3 rounded-control border border-hair bg-surface-2 p-4">
              <div className="flex items-center gap-2">
                <span className="tabular flex-none rounded-badge bg-accent-fill px-2 py-[3px] text-[13px] font-bold text-accent-fill-ink">
                  {t("orgNextBadge")}
                </span>
                <span className="text-[15px] font-bold text-ink">{t("orgNextTitle")}</span>
              </div>
              <p className="m-0 text-[13px] leading-relaxed text-dim">
                {t("orgNextBody")}
              </p>
            </div>
          )}

          {!isSignup && needCode && (
            <CodeField
              code={code}
              onCode={setCode}
              error={errors.code}
              notice={codeNotice}
              sent
              cooldown={cooldown}
              busy={sending}
              onSend={resendLoginCode}
            />
          )}

          {!isSignup && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[15px] text-dim">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 accent-accent-fill"
                />
                {t("remember")}
              </label>
              <Link href="/forgot" className="ml-auto text-[15px] font-medium text-accent">
                {t("forgot")}
              </Link>
            </div>
          )}

          {isSignup && (
            <label className="flex cursor-pointer items-start gap-2 text-[15px] leading-relaxed text-dim">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => {
                  setAgree(e.target.checked);
                  setErrors((x) => ({ ...x, agree: undefined }));
                }}
                className="mt-0.5 h-4 w-4 accent-accent-fill"
              />
              <span>
                {/* 링크는 새 탭 — 쓰던 가입 내용이 그대로 남습니다 (label 안의 링크를 눌러도 체크는 바뀌지 않음) */}
                {t.rich("agree", {
                  terms: (c) => (
                    <a href={localePath("/terms", locale)} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">
                      {c}
                    </a>
                  ),
                  privacy: (c) => (
                    <a href={localePath("/privacy", locale)} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">
                      {c}
                    </a>
                  ),
                })}{" "}
                {errors.agree && <strong className="text-danger">{errors.agree}</strong>}
              </span>
            </label>
          )}

          {isSignup && codeSent && (
            <CodeField
              code={code}
              onCode={setCode}
              error={errors.code}
              notice={codeNotice}
              sent
              cooldown={cooldown}
              busy={sending}
              onSend={sendSignupCode}
            />
          )}

          {serverError && (
            <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
              <span className="flex-none tabular text-[13px] font-semibold text-danger">!</span>
              <span className="text-[13px] font-medium text-danger">{serverError}</span>
            </div>
          )}

          <Button
            onClick={submit}
            disabled={pending || sending}
            className="h-11 w-full justify-center text-[16px] font-bold"
          >
            {pending || sending
              ? t("working")
              : isSignup && !codeSent
                ? t("getCode")
                : isSignup
                ? role === "ORG"
                  ? t("createOrg")
                  : role === "HOST"
                    ? t("createHost")
                    : t("createPlayer")
                : t("tabLogin")}
          </Button>

          <div>
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-hair" />
              <span className="text-[13px] text-dim">{t("or")}</span>
              <span className="h-px flex-1 bg-hair" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="ghost"
                disabled={socialOff}
                onClick={() => startOAuth("google")}
                className={`h-10 justify-center gap-2 ${socialOff ? "opacity-60" : ""}`}
              >
                <GoogleMark />
                {t("google")}
              </Button>
              <Button
                variant="ghost"
                disabled={socialOff}
                onClick={() => startOAuth("discord")}
                className={`h-10 justify-center gap-2 ${socialOff ? "opacity-60" : ""}`}
              >
                <DiscordMark />
                {t("discord")}
              </Button>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-dim">
              {USE_MOCK ? (
                "목업 모드에서는 소셜 로그인을 쓸 수 없어요."
              ) : (
                // 처음이면 고르는 화면에서 약관에 동의하고 가입해요 (그때가 약관 동의 시각, lftall-api #154)
                t("socialNote")
              )}
            </p>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-[15px] text-dim">
        {isSignup ? t("haveAccount") : t("newHere")}{" "}
        <button
          type="button"
          onClick={() => switchMode(isSignup ? "login" : "signup")}
          className="font-semibold text-accent"
        >
          {isSignup ? t("tabLogin") : t("tabSignup")}
        </button>
      </p>

      {/* 이메일 가입 전 역할 확인 (#121) */}
      {confirmRole && (
        <Dialog onClose={() => setConfirmRole(null)} maxWidth={460} label={t("confirmAria")}>
          <h2 className="text-[20px] font-extrabold tracking-tight text-ink">{t("confirmTitle", { role: t(`role.${role}`) })}</h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-dim">{t(`roleCan.${role}`)}</p>
          <p className="mt-2 text-[15px] font-semibold leading-relaxed text-ink">
            {t("confirmNote")}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button
              onClick={() => void submit()}
              disabled={pending || sending}
            >
              {t("confirmGo", { role: t(`role.${role}`) })}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmRole(null)}>
              {t("confirmBack")}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** 이메일 인증 6자리 칸 + 코드 받기 · 다시 받기 (lftall-api #104) */
function CodeField({
  code,
  onCode,
  error,
  notice,
  sent,
  cooldown,
  busy,
  onSend,
}: {
  code: string;
  onCode: (v: string) => void;
  error?: string;
  notice: string | null;
  sent: boolean;
  cooldown: number;
  busy: boolean;
  onSend: () => void;
}) {
  const t = useTranslations("auth");
  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            id="email-code"
            label={t("codeLabel")}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={t("codePlaceholder")}
            value={code}
            error={error}
            onChange={(e) => onCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="tabular tracking-[0.2em]"
          />
        </div>
        <Button
          variant="ghost"
          onClick={onSend}
          disabled={busy || cooldown > 0}
          className={`h-10 flex-none justify-center whitespace-nowrap ${error ? "mb-[30px]" : ""}`}
        >
          {busy ? t("sending") : cooldown > 0 ? t("resendIn", { s: cooldown }) : sent ? t("resend") : t("sendCode")}
        </Button>
      </div>
      {notice && !error && <p className="mt-1.5 text-[13px] leading-relaxed text-dim">{notice}</p>}
    </div>
  );
}

/** 역할 고르는 칸 — 소셜 첫 가입 화면(SocialSignupForm)에서도 씀 */
export function RoleOption({
  active,
  onClick,
  title,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      // 3칸이 좁아도 제목 한 줄 · 위쪽 맞춤 (#121)
      className={`flex h-full flex-col justify-start rounded-control border p-3.5 text-left transition-[border-color,background-color] duration-200 ease-lfall ${
        active ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg hover:border-accent-fill"
      }`}
    >
      <p className={`whitespace-nowrap text-[16px] font-bold ${active ? "text-accent" : "text-ink"}`}>{title}</p>
      <p className="mt-1 text-[13px] leading-snug text-dim [word-break:keep-all]">{desc}</p>
    </button>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="currentColor" d="M17.6 9.2c0-.6-.05-1.2-.16-1.75H9v3.3h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.66-3.88 2.66-6.53Z" />
      <path fill="currentColor" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.25c-.81.54-1.84.86-3.06.86-2.35 0-4.34-1.58-5.05-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="currentColor" d="M3.95 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l2.99-2.33Z" />
      <path fill="currentColor" d="M9 3.58c1.32 0 2.5.46 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l2.99 2.33C4.66 5.15 6.65 3.58 9 3.58Z" />
    </svg>
  );
}

function DiscordMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20.32 4.94A19.8 19.8 0 0 0 15.43 3.4l-.24.48c-1.99-.3-3.98-.3-5.96 0L8.99 3.4a19.8 19.8 0 0 0-4.9 1.54C1 9.6-.2 14.5.36 19.4a19.9 19.9 0 0 0 6.05 3.07l.7-1.1c-.7-.26-1.36-.58-1.98-.96l.48-.37c3.9 1.83 8.14 1.83 12.02 0l.49.37c-.62.38-1.29.7-1.99.96l.7 1.1a19.9 19.9 0 0 0 6.05-3.07c.66-5.67-1.14-10.53-3.56-14.46ZM8.2 16.1c-1.18 0-2.15-1.09-2.15-2.42S7 11.25 8.2 11.25c1.2 0 2.17 1.1 2.15 2.43 0 1.33-.96 2.42-2.15 2.42Zm7.6 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.43 2.15-2.43 2.17 1.1 2.15 2.43c0 1.33-.95 2.42-2.15 2.42Z"
      />
    </svg>
  );
}
