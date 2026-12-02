"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ApiError, OAuthSignupInfo, auth } from "@/lib/api";
import { postLoginPath, saveSession } from "@/lib/session";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { GAMES, ROLE_CAN, ROLE_NAME, Role, RoleOption } from "@/components/auth/AuthForm";

// 소셜 첫 가입 — 회원 종류 · 이름 · 약관 (lftall-api #154)
// GET /api/auth/oauth/signup 으로 미리 채우고 POST 로 가입. 대기가 없거나 30분이 지났으면 다시 시작 안내.
// 구단은 이메일 가입처럼 계정만 만들고 /me/org/new 에서 구단 정보를 받습니다.

const PROVIDER_NAME = { GOOGLE: "구글", DISCORD: "디스코드" } as const;

type Errors = Partial<Record<"nickname" | "hostName" | "agree", string>>;

export function SocialSignupForm() {
  const next = useSearchParams().get("next");
  const [info, setInfo] = useState<OAuthSignupInfo | null>(null);
  const [expired, setExpired] = useState(false);
  const [role, setRole] = useState<Role>("PLAYER");
  const [nickname, setNickname] = useState("");
  const [mainGame, setMainGame] = useState(GAMES[0]);
  const [hostName, setHostName] = useState("");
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
        else setServerError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
      });
  }, []);

  async function submit() {
    const errs: Errors = {};
    if (role === "PLAYER" && !nickname.trim()) errs.nickname = "닉네임을 입력하세요";
    if (role === "HOST" && !hostName.trim()) errs.hostName = "주최 이름을 입력하세요";
    if (!agree) errs.agree = "약관에 동의해 주세요";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setPending(true);
    setServerError(null);
    try {
      const tokens = await auth.oauthSignup({
        role,
        agreedToTerms: true,
        ...(role === "PLAYER" ? { nickname: nickname.trim(), mainGameTitle: mainGame } : {}),
        ...(role === "HOST" ? { hostName: hostName.trim() } : {}),
      });
      saveSession(tokens);
      // 구단은 이어서 구단 정보 입력. 페이지를 새로 열어 로그인한 화면으로 그립니다
      window.location.assign(role === "ORG" ? "/me/org/new" : postLoginPath(tokens.role, next));
    } catch (e) {
      if (e instanceof ApiError && e.code === "OAUTH_SIGNUP_EXPIRED") setExpired(true);
      else if (e instanceof ApiError && e.code === "NICKNAME_TAKEN") setErrors({ nickname: e.message });
      else if (e instanceof ApiError) setServerError(e.message);
      else setServerError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setPending(false);
    }
  }

  const card = "rounded-card border border-hair bg-surface p-5 sm:p-7";
  const cardShadow = { boxShadow: "var(--shadow-card), 0 24px 60px color-mix(in srgb, var(--accent-fill) 14%, transparent)" };

  if (expired) {
    return (
      <div className={card} style={cardShadow}>
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">가입 시간이 지났어요</h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-dim">
          구글 · 디스코드로 로그인한 뒤 30분 안에 가입을 마쳐야 해요. 다시 시작해 주세요.
        </p>
        <div className="mt-6">
          <Button onClick={() => window.location.assign(next ? `/signup?next=${encodeURIComponent(next)}` : "/signup")}>
            다시 시작하기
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
          <p className="text-[15px] text-dim">불러오는 중…</p>
        )}
      </div>
    );
  }

  return (
    <div className={card} style={cardShadow}>
      <Badge tone="accent">{PROVIDER_NAME[info.provider]}로 가입</Badge>
      <h1 className="mt-4 text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">어떤 회원으로 가입할까요?</h1>
      <p className="mb-6 mt-2 break-all text-[15px] leading-relaxed text-dim">{info.email}</p>

      <div className="mb-5">
        <p className="mb-2 text-[15px] font-semibold text-ink">역할 선택</p>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <RoleOption active={role === "PLAYER"} onClick={() => setRole("PLAYER")} title="선수" desc="프로필 · 공고 지원 · 클랜 만들기·가입" />
          <RoleOption active={role === "ORG"} onClick={() => setRole("ORG")} title="구단" desc="공고 등록 · 선수 영입" />
          <RoleOption active={role === "HOST"} onClick={() => setRole("HOST")} title="주최자" desc="대회 정보 올리기" />
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-dim">{ROLE_CAN[role]}</p>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink">
          가입한 뒤에는 역할을 직접 바꿀 수 없어요. 잘못 골랐다면 contact@lftall.com 으로 알려 주세요.
        </p>
      </div>

      <div className="grid gap-4">
        {role === "PLAYER" && (
          <>
            <Input
              id="nickname"
              label="활동 닉네임"
              placeholder="인게임에서 쓰는 닉네임"
              maxLength={30}
              value={nickname}
              error={errors.nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            <Select
              id="mainGame"
              label="주 게임 타이틀"
              value={mainGame}
              onChange={setMainGame}
              options={GAMES.map((g) => ({ value: g, label: g }))}
            />
          </>
        )}

        {role === "HOST" && (
          <Input
            id="hostName"
            label="주최 이름"
            placeholder="대회를 여는 팀 · 단체 · 개인 이름"
            maxLength={50}
            value={hostName}
            error={errors.hostName}
            onChange={(e) => setHostName(e.target.value)}
          />
        )}

        {/* 구단 정보(구단명 · 종목 · 지역)는 이메일 가입과 같이 다음 화면 /me/org/new 에서 받습니다 */}
        {role === "ORG" && (
          <div className="grid gap-3 rounded-control border border-hair bg-surface-2 p-4">
            <div className="flex items-center gap-2">
              <span className="tabular flex-none rounded-badge bg-accent-fill px-2 py-[3px] text-[13px] font-bold text-accent-fill-ink">
                다음
              </span>
              <span className="text-[15px] font-bold text-ink">가입 후 구단 정보를 입력합니다</span>
            </div>
            <p className="m-0 text-[13px] leading-relaxed text-dim">
              계정을 먼저 만들고, 이어지는 화면에서 구단명 · 주 종목 · 활동 지역과 연락 채널을 등록합니다.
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
            <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">
              이용약관
            </a>{" "}
            및{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">
              개인정보처리방침
            </a>
            에 동의하며, 만 14세 이상입니다. {errors.agree && <strong className="text-danger">{errors.agree}</strong>}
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
            ? "처리 중…"
            : role === "ORG"
              ? "계정 만들고 구단 정보 입력"
              : `${ROLE_NAME[role]} 계정 만들기`}
        </Button>
      </div>
    </div>
  );
}
