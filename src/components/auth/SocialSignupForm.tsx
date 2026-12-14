"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localePath, type Locale } from "@/i18n/config";
import { useLabel } from "@/i18n/labels";
import { ApiError, OAuthSignupInfo, auth } from "@/lib/api";
import { postLoginPath, saveSession } from "@/lib/session";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { GAMES, Role, RoleOption } from "@/components/auth/AuthForm";
import { trackEvent } from "@/lib/visit";

// 소셜 첫 가입 — 회원 종류 · 이름 · 약관 (lftall-api #154)
// GET /api/auth/oauth/signup 으로 미리 채우고 POST 로 가입. 대기가 없거나 30분이 지났으면 다시 시작 안내.
// 구단은 이메일 가입처럼 계정만 만들고 /me/org/new 에서 구단 정보를 받습니다.

const PROVIDER_KEY = { GOOGLE: "google", DISCORD: "discord" } as const;

type Errors = Partial<Record<"nickname" | "hostName" | "orgName" | "agree", string>>;

export function SocialSignupForm() {
  const t = useTranslations("auth");
  const locale = useLocale() as Locale;
  const L = useLabel();
  const next = useSearchParams().get("next");
  const [info, setInfo] = useState<OAuthSignupInfo | null>(null);
  const [expired, setExpired] = useState(false);
  const [role, setRole] = useState<Role>("PLAYER");
  const [nickname, setNickname] = useState("");
  const [mainGame, setMainGame] = useState(GAMES[0]);
  const [hostName, setHostName] = useState("");
  const [orgName, setOrgName] = useState(""); // 소셜 이름(사람 이름)으로 채우지 않음 (#191)
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    auth
      .oauthSignupInfo()
      .then((i) => {
        setInfo(i);
        if (i.role) setRole(i.role);
        const name = (i.name ?? "").trim();
        setNickname(name.slice(0, 30)); // 선수 닉네임 30자
        setHostName(name.slice(0, 50)); // 주최 이름 50자
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 404) setExpired(true);
        else setServerError(t("network"));
      });
  }, [t]);

  async function submit() {
    const errs: Errors = {};
    if (role === "PLAYER" && !nickname.trim()) errs.nickname = t("nicknameRequired");
    if (role === "HOST" && !hostName.trim()) errs.hostName = t("hostNameRequired");
    if (role === "ORG" && !orgName.trim()) errs.orgName = t("orgNameRequired");
    if (!agree) errs.agree = t("agreeRequired");
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setPending(true);
    setServerError(null);
    try {
      const tokens = await auth.oauthSignup({
        role,
        agreedToTerms: true,
        locale, // 알림 · 메일 언어 = 지금 화면 언어 (#147)
        ...(role === "PLAYER" ? { nickname: nickname.trim(), mainGameTitle: mainGame } : {}),
        ...(role === "HOST" ? { hostName: hostName.trim() } : {}),
        ...(role === "ORG" ? { orgName: orgName.trim() } : {}),
      });
      saveSession(tokens);
      // 구단은 이어서 구단 정보 입력. 페이지를 새로 열어 로그인한 화면으로 그립니다
      trackEvent("SIGNUP_DONE"); // 방문 흐름 가입 퍼널 (#161)
      window.location.assign(localePath(role === "ORG" ? "/me/org/new" : postLoginPath(tokens.role, next), locale));
    } catch (e) {
      if (e instanceof ApiError && e.code === "OAUTH_SIGNUP_EXPIRED") setExpired(true);
      else if (e instanceof ApiError && e.code === "NICKNAME_TAKEN") setErrors({ nickname: e.message });
      else if (e instanceof ApiError) setServerError(e.message);
      else setServerError(t("network"));
    } finally {
      setPending(false);
    }
  }

  const card = "rounded-card border border-hair bg-surface p-5 sm:p-7";
  const cardShadow = { boxShadow: "var(--shadow-card), 0 24px 60px color-mix(in srgb, var(--accent-fill) 14%, transparent)" };

  if (expired) {
    return (
      <div className={card} style={cardShadow}>
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{t("socialExpiredTitle")}</h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-dim">
          {t("socialExpiredBody")}
        </p>
        <div className="mt-6">
          <Button onClick={() => window.location.assign(localePath(next ? `/signup?next=${encodeURIComponent(next)}` : "/signup", locale))}>
            {t("socialRestart")}
          </Button>
        </div>
      </div>
    );
  }

  if (!info) {
    return (
      <div className={card} style={cardShadow}>
        {serverError ? (
          <p className="text-[15px] font-medium text-danger">{serverError}</p>
        ) : (
          <p className="text-[15px] text-dim">{t("loading")}</p>
        )}
      </div>
    );
  }

  return (
    <div className={card} style={cardShadow}>
      <Badge tone="accent">{t("socialVia", { provider: t(PROVIDER_KEY[info.provider]) })}</Badge>
      <h1 className="mt-4 text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{t("socialTitle")}</h1>
      <p className="mb-6 mt-2 break-all text-[15px] leading-relaxed text-dim">{info.email}</p>

      <div className="mb-5">
        <p className="mb-2 text-[15px] font-semibold text-ink">{t("rolePick")}</p>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {(["PLAYER", "ORG", "HOST"] as const).map((r) => (
            <RoleOption key={r} active={role === r} onClick={() => setRole(r)} title={t(`role.${r}`)} desc={t(`roleDesc.${r}`)} />
          ))}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-dim">{t(`roleCan.${role}`)}</p>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink">
          {t("confirmNote")}
        </p>
      </div>

      <div className="grid gap-4">
        {role === "PLAYER" && (
          <>
            <Input
              id="nickname"
              label={t("nickname")}
              placeholder={t("nicknamePlaceholder")}
              maxLength={30}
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

        {role === "HOST" && (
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

        {role === "ORG" && (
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

        {/* 나머지 구단 정보(종목 · 지역 · 연락처)는 이메일 가입과 같이 다음 화면 /me/org/new 에서 받습니다 */}
        {role === "ORG" && (
          <div className="grid gap-3 rounded-control border border-hair bg-surface-2 p-4">
            <div className="flex items-center gap-2">
              <span className="tabular flex-none rounded-badge bg-accent-fill px-2 py-[3px] text-[13px] font-bold text-accent-fill-ink">
                {t("orgNextBadge")}
              </span>
              <span className="text-[15px] font-bold text-ink">{t("orgNextTitle")}</span>
            </div>
            <p className="m-0 text-[13px] leading-relaxed text-dim">
              {t("socialOrgNext")}
            </p>
          </div>
        )}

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

        {serverError && (
          <div className="flex items-center gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2.5">
            <span className="flex-none tabular text-[13px] font-semibold text-danger">!</span>
            <span className="text-[13px] font-medium text-danger">{serverError}</span>
          </div>
        )}

        <Button onClick={() => void submit()} disabled={pending} className="h-11 w-full justify-center text-[16px] font-bold">
          {pending
            ? t("working")
            : role === "ORG"
              ? t("createOrg")
              : role === "HOST"
                ? t("createHost")
                : t("createPlayer")}
        </Button>
      </div>
    </div>
  );
}
