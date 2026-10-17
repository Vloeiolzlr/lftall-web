"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, USE_MOCK, apiNavUrl, createClan, verifyClanDiscord } from "@/lib/api";
import {
  ASIA_OF,
  CLAN_MIN_MEMBERS,
  CLAN_SERVERS,
  CLAN_START_RATING,
  ClanServer,
  DiscordServerCheck,
  discordAge,
  isClanTag,
} from "@/lib/clans";
import { GAMES } from "@/lib/postings";
import { GameTitle } from "@/lib/types";
import { gameLogoOf } from "@/components/EntityAvatar";

type TeamType = "ORG" | "CLAN";
type Dc = "idle" | "checking" | "done";
const STEPS = ["유형", "기본 정보", "디스코드 인증", "제출"];
const EASE = "cubic-bezier(0.4,0,0.2,1)";

const chip = (on: boolean) =>
  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill";
const input =
  "h-11 w-full rounded-control border bg-bg px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const card = "grid gap-[18px] rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };

function GameTile({ logo, className = "" }: { logo?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`block flex-none border border-hair bg-white bg-center bg-no-repeat ${className}`}
      style={{ backgroundImage: logo ? `url(${logo})` : undefined }}
    />
  );
}

/** 봇 초대로 디스코드에 다녀오는 동안 적어 둔 내용 (돌아오면 다시 채움) */
const DRAFT_KEY = "lftall-clan-draft";
type Draft = { name: string; tag: string; depts: { game: GameTitle; server: ClanServer }[]; intro: string };

/** 봇 초대 콜백이 돌려준 오류 코드 → 안내 */
const INVITE_ERROR: Record<string, string> = {
  DISCORD_CANCELED: "디스코드에서 봇 초대를 취소했어요. 다시 초대해 주세요.",
  DISCORD_STATE: "초대 시간이 지났어요(10분). 다시 초대해 주세요.",
  DISCORD_FAILED: "디스코드와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
};

/**
 * 목업: mockDiscord 결과로 바로 확인.
 * 서버: "봇 초대하기" → 서버가 디스코드 초대 화면으로 보냄 → /me/clan/new?discord=invited (또는 error&code=…) 로 돌아옴.
 * 돌아오면 invite 로 받은 결과를 보고, 적어 둔 내용을 다시 채운 뒤 디스코드 단계에서 서버 확인을 이어갑니다.
 */
export function ClanOnboardingForm({
  mockDiscord,
  invite,
}: {
  mockDiscord?: "pass" | "fewMembers" | "notAdmin";
  invite?: { ok: true } | { ok: false; code: string };
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [tick, setTick] = useState(0);
  const [type, setType] = useState<TeamType>("CLAN");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  // 게임 팀 — 여러 개, 팀마다 서버를 따로 정합니다
  const [depts, setDepts] = useState<{ game: GameTitle; server: ClanServer }[]>([{ game: "오버워치 2", server: "KR" }]);
  const [deptTick, setDeptTick] = useState(0);
  const [intro, setIntro] = useState("");
  const [tried, setTried] = useState(false);
  const [dc, setDc] = useState<Dc>("idle");
  const [sv, setSv] = useState<DiscordServerCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wide, setWide] = useState(true);
  const [clanId, setClanId] = useState<string | null>(null);

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 1000);
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);

  const go = (n: number) => {
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    setTick((t) => t + 1);
    setTried(false);
    window.scrollTo(0, 0);
  };

  const nameOk = name.trim().length >= 2;
  const tagOk = isClanTag(tag);
  const infoOk = nameOk && tagOk;
  const memberOk = !!sv && sv.members >= CLAN_MIN_MEMBERS;
  const adminOk = !!sv && sv.inviterIsAdmin;
  const dcPass = dc === "done" && memberOk && adminOk;
  const canNext = step === 0 ? true : step === 1 ? true : step === 2 ? dcPass && !busy : false;
  const deptOk = depts.length > 0;
  // 클랜 로고를 올리지 않으면 첫 번째 팀의 게임 로고
  const logo = gameLogoOf(depts[0]?.game ?? "오버워치 2");
  const toggleDept = (g: GameTitle) => {
    setDepts((xs) => (xs.some((x) => x.game === g) ? xs.filter((x) => x.game !== g) : [...xs, { game: g, server: CLAN_SERVERS[0] }]));
    setDeptTick((t) => t + 1);
  };

  // 서버 확인 — 서버는 30분 안에 내가 봇을 초대한 서버를 봅니다
  const check = async () => {
    setDc("checking");
    setError(null);
    try {
      const r = await verifyClanDiscord(null, mockDiscord ?? "pass");
      setSv(r);
      setDc("done");
    } catch (e) {
      setDc("idle");
      setError(e instanceof ApiError ? e.message : "디스코드 서버를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };

  const connect = () => {
    if (USE_MOCK) {
      check();
      return;
    }
    // 디스코드에 다녀오면 화면이 새로 열리므로, 적은 내용을 잠깐 저장해 둡니다
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name, tag, depts, intro } satisfies Draft));
    } catch {
      /* 저장이 막혀 있으면 돌아와서 다시 적기 */
    }
    window.location.assign(apiNavUrl(`/api/clans/discord/invite?redirect=${encodeURIComponent("/me/clan/new")}`));
  };

  // 봇 초대에서 돌아왔을 때 — 적어 둔 내용 채우기 → 디스코드 단계 → 서버 확인
  useEffect(() => {
    if (!invite) return;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Draft;
        setName(d.name ?? "");
        setTag(d.tag ?? "");
        if (Array.isArray(d.depts) && d.depts.length) setDepts(d.depts);
        setIntro(d.intro ?? "");
      }
    } catch {
      /* 없으면 빈 칸 */
    }
    setStep(2);
    setMaxStep(2);
    window.history.replaceState(null, "", "/me/clan/new"); // 새로고침해도 다시 확인하지 않게
    if (invite.ok) check();
    else setError(INVITE_ERROR[invite.code] ?? "봇 초대를 마치지 못했어요. 다시 초대해 주세요.");
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const next = async () => {
    if (step === 0 && type === "ORG") {
      router.push("/me/org/new");
      return;
    }
    if (step === 1 && !(infoOk && deptOk)) {
      setTried(true);
      return;
    }
    if (!canNext) return;
    if (step === 2 && sv) {
      setBusy(true);
      setError(null);
      try {
        const r = await createClan(null, { name: name.trim(), tag: tag.trim(), divisions: depts, intro: intro.trim(), discordServerId: sv.serverId });
        setClanId(r.clanId);
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          /* 무시 */
        }
        go(3);
      } catch (e) {
        // 409 CLAN_TAG_TAKEN · DISCORD_SERVER_TAKEN · ALREADY_CLAN_STAFF · ALREADY_IN_CLAN_GAME 등은 서버 문구 그대로
        setError(e instanceof ApiError ? e.message : "심사 신청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.");
      } finally {
        setBusy(false);
      }
      return;
    }
    go(step + 1);
  };

  const checks = sv
    ? [
        { ok: true, warn: false, label: "봇이 서버에 들어왔어요", note: "필요한 최소 권한만 받았어요" },
        { ok: adminOk, warn: false, label: "클랜장이 서버 주인·관리자예요", note: adminOk ? "서버 관리 권한 확인" : "초대한 계정에 서버 관리 권한이 없어요" },
        { ok: memberOk, warn: false, label: `클랜원 ${CLAN_MIN_MEMBERS}명 이상`, note: `서버 멤버 ${sv.members}명 (봇 제외)` },
        {
          ok: true,
          warn: sv.isNew,
          label: "서버 활동",
          note: sv.isNew
            ? `생성 ${discordAge(sv.createdAt)} — 운영팀이 활동 기록을 함께 봐요`
            : `생성 ${discordAge(sv.createdAt)}${sv.recentActivity ? " · 최근 7일 메시지 있음" : ""}`,
        },
      ]
    : [];
  const failHelp = !adminOk
    ? "봇을 초대한 계정이 이 서버의 주인이거나 '서버 관리' 권한을 가진 관리자여야 해요. 클랜장 계정으로 다시 초대해 주세요."
    : `클랜원이 ${CLAN_MIN_MEMBERS}명 이상인 서버여야 해요. 지금 ${sv?.members ?? 0}명 — 클랜원을 서버에 초대한 뒤 "다른 서버 연결"로 다시 확인하세요.`;

  const navNote =
    step === 2
      ? dc === "done"
        ? dcPass
          ? "확인 완료 — 제출하면 운영팀 승인 대기로 넘어가요"
          : "확인 항목을 모두 통과해야 제출할 수 있어요"
        : "봇을 초대하면 자동으로 확인해요"
      : step === 1
        ? "이름·태그는 승인 후에도 바꿀 수 있어요 (월 1회)"
        : "";
  const tagShow = tag || "TAG";
  const done = step === 3;

  return (
    <>
      {/* 단계 표시 */}
      <ol className="-mt-1 mb-6 flex list-none flex-wrap gap-2 p-0">
        {STEPS.map((label, i) => {
          const cur = i === step;
          const passed = i < step || (done && i === 3);
          const reach = i <= maxStep && !done && !cur;
          return (
            <li key={label} className="flex items-center gap-2">
              <button
                type="button"
                aria-current={cur ? "step" : undefined}
                onClick={() => reach && go(i)}
                className={`inline-flex h-9 items-center gap-2 rounded-full border py-0 pl-1.5 pr-3.5 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  cur ? "border-accent-fill bg-accent-soft text-ink" : `border-hair bg-bg ${passed ? "text-ink" : "text-dim"}`
                } ${reach ? "cursor-pointer" : "cursor-default"} ${cur ? "" : "max-sm:pr-1.5"}`}
              >
                <span
                  className={`tabular flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-extrabold transition-colors duration-200 ${
                    cur || passed ? "bg-accent-fill text-accent-fill-ink" : "bg-surface-2 text-dim"
                  }`}
                >
                  {passed && !cur ? "✓" : i + 1}
                </span>
                {/* 640 미만: 지금 단계만 이름을 보이고 나머지는 번호만 */}
                <span className={cur ? "" : "max-sm:hidden"}>{label}</span>
              </button>
              {i < STEPS.length - 1 && <span aria-hidden className="h-px w-3 bg-[var(--border)] sm:w-5" />}
            </li>
          );
        })}
      </ol>

      <div className={`grid items-start gap-6 ${wide ? "grid-cols-[minmax(0,1fr)_360px]" : "grid-cols-1"}`}>
        <div key={tick} className="min-w-0" style={{ animation: `lf-in-a .3s ${EASE} both` }}>
          {/* 1. 유형 */}
          {step === 0 && (
            <section className="grid gap-3.5">
              <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">어떤 팀인가요?</h2>
              <p className="-mt-1.5 text-[15px] text-dim">유형에 따라 인증 방법과 화면 이름이 달라져요. 등록 후에도 운영팀 문의로 바꿀 수 있습니다.</p>
              <div role="radiogroup" className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
                {(
                  [
                    ["ORG", "구단", "프로", "프로 리그·대회에 나가는 팀이에요. 로스터 영입과 코칭스태프 채용 공고를 올려요.", ["사업자등록증 · 리그 참가 서류로 인증", "인증 구단 배지", "선수 · 스태프 공고"]],
                    ["CLAN", "클랜", "아마추어", "함께 게임하고 대회·내전을 나가는 아마추어 팀이에요. 클랜원을 모으고 클랜대전으로 실력을 겨뤄요.", ["디스코드 서버 확인 + 운영팀 승인", "클랜원 명단 · 가입 신청", "클랜대전 · 게임별 순위표"]],
                  ] as const
                ).map(([v, label, tagLabel, desc, points]) => {
                  const on = type === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setType(v)}
                      className={`grid gap-3 rounded-card border bg-surface p-5 text-left transition-[border-color,box-shadow,transform] duration-200 ease-lfall hover:-translate-y-0.5 hover:border-accent-fill ${
                        on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair shadow-card dark:shadow-card-dark"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className={`relative block h-5 w-5 flex-none rounded-full border-2 transition-[border-color] duration-200 ${on ? "border-accent-fill" : "border-hair"}`}>
                          <span className={`absolute inset-[3px] rounded-full bg-accent-fill transition-transform duration-200 ease-lfall ${on ? "scale-100" : "scale-0"}`} />
                        </span>
                        <strong className="text-[17px] font-extrabold text-ink">{label}</strong>
                        <span className={`ml-auto rounded-badge px-2 py-0.5 text-[13px] font-bold ${v === "ORG" ? "bg-ink text-bg" : "bg-accent-soft text-accent"}`}>{tagLabel}</span>
                      </span>
                      <span className="text-[15px] leading-relaxed text-dim [text-wrap:pretty]">{desc}</span>
                      <span className="grid gap-1.5 border-t border-hair pt-3">
                        {points.map((pt) => (
                          <span key={pt} className="flex gap-2 text-[13px] text-ink">
                            <span className="font-extrabold text-accent">✓</span>
                            {pt}
                          </span>
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
              {type === "ORG" && (
                <p className="rounded-control bg-surface-2 px-3.5 py-3 text-[13px] text-ink">
                  구단은 사업자·리그 서류 인증을 거치는{" "}
                  <Link href="/me/org/new" className="font-bold text-accent">
                    구단 등록 화면
                  </Link>
                  으로 이어집니다.
                </p>
              )}
            </section>
          )}

          {/* 2. 기본 정보 */}
          {step === 1 && (
            <section className={card}>
              <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">클랜 기본 정보</h2>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-ink">클랜 이름</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={24}
                    placeholder="예) Busan Barrier"
                    className={`${input} ${tried && !nameOk ? "border-danger" : "border-hair"}`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-ink">태그</span>
                  <input
                    value={tag}
                    onChange={(e) => setTag(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 5))}
                    maxLength={5}
                    placeholder="BSB"
                    className={`${input} tabular font-extrabold tracking-[.04em] ${tried && !tagOk ? "border-danger" : "border-hair"}`}
                  />
                </label>
              </div>
              {tried && !infoOk && (
                <p className="-mt-2.5 text-[13px] font-semibold text-danger">
                  {!nameOk ? "클랜 이름을 2자 이상 입력해 주세요." : "태그는 영문·숫자 2~5자로 입력해 주세요."}
                </p>
              )}
              <p className="-mt-2.5 text-[13px] text-dim">태그는 영문·숫자 2~5자, 클랜대전 대진표와 순위표에 [{tagShow}]처럼 표시돼요.</p>

              <div>
                <div className="mb-1.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">게임 팀</span>
                  <span className="text-[13px] text-dim">하나 이상 · 여러 게임을 하는 종합 클랜이면 모두 골라요</span>
                </div>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))]">
                  {GAMES.map((g) => {
                    const on = depts.some((x) => x.game === g);
                    return (
                      <button
                        key={g}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggleDept(g)}
                        className={`flex items-center gap-2.5 rounded-control border px-3 py-2.5 text-left transition-[border-color,background-color] duration-200 ease-lfall ${
                          on ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg hover:border-accent-fill"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[13px] font-extrabold text-accent-fill-ink ${
                            on ? "border-accent-fill bg-accent-fill" : "border-hair bg-bg"
                          }`}
                        >
                          {on ? "✓" : ""}
                        </span>
                        <GameTile logo={gameLogoOf(g)} className="h-8 w-8 rounded-md bg-[length:80%]" />
                        <span className="min-w-0 flex-1 text-[15px] font-bold text-ink">{g}</span>
                      </button>
                    );
                  })}
                </div>
                {tried && !deptOk && <p className="mt-2 text-[13px] font-semibold text-danger">게임 팀을 하나 이상 골라 주세요.</p>}

                {depts.length > 0 && (
                  <div className="mt-3 grid gap-2">
                    {depts.map((d) => (
                      <div
                        key={`${d.game}-${deptTick}`}
                        className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-control border border-hair bg-bg px-3 py-2.5"
                        style={{ animation: `${deptTick % 2 ? "lf-in-b" : "lf-in-a"} .25s cubic-bezier(0.4,0,0.2,1) both` }}
                      >
                        <GameTile logo={gameLogoOf(d.game)} className="h-7 w-7 rounded-md bg-[length:80%]" />
                        <span className="min-w-[120px] flex-1">
                          <span className="block text-[15px] font-bold text-ink">{d.game} 팀</span>
                          <span className="block text-[13px] text-dim">팀장 · 나 (클랜장) — 나중에 바꿀 수 있어요</span>
                        </span>
                        <span className="text-[13px] font-semibold text-dim">서버</span>
                        <div className="flex gap-1">
                          {CLAN_SERVERS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              aria-pressed={d.server === r}
                              title={r === "ASIA" ? `${d.game} ${ASIA_OF[d.game]}` : undefined}
                              onClick={() => setDepts((xs) => xs.map((x) => (x.game === d.game ? { ...x, server: r } : x)))}
                              className={`tabular inline-flex h-8 items-center rounded-control border px-2.5 text-[13px] font-bold tracking-[.02em] transition-[border-color,background-color,color] duration-200 ease-lfall ${chip(d.server === r)}`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-[13px] leading-relaxed text-dim">
                  레이팅 · 리그 · 클랜원 명단은 팀마다 따로예요. 같은 서버 클랜끼리 대전하고, ASIA는 각 게임의 아시아 서버를 묶어요. 팀은 클랜 관리에서 언제든 더 추가할 수 있어요.
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 flex items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">한 줄 소개</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{intro.length} / 60</span>
                </span>
                <input
                  value={intro}
                  onChange={(e) => setIntro(e.target.value.slice(0, 60))}
                  placeholder="예) 매주 화·목 정기 내전, 다이아 이상 환영"
                  className={`${input} border-hair`}
                />
              </label>

              <div className="flex items-center gap-3.5">
                <GameTile logo={logo} className="h-16 w-16 rounded-card bg-[length:70%]" />
                <div className="min-w-0">
                  <span className="block text-[15px] font-semibold text-ink">
                    클랜 로고 <span className="font-medium text-dim">(선택)</span>
                  </span>
                  <span className="mt-0.5 block text-[13px] text-dim">올리지 않으면 첫 번째 게임 팀의 로고가 기본으로 보여요 · 정사각형 PNG·JPG 1MB 이하</span>
                </div>
                {/* 클랜 로고는 서버에 저장할 칸이 아직 없어 목업에서만 버튼을 보여요 */}
                {USE_MOCK && (
                  <button
                    type="button"
                    className="ml-auto inline-flex h-10 flex-none items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                  >
                    이미지 선택
                  </button>
                )}
              </div>
            </section>
          )}

          {/* 3. 디스코드 인증 */}
          {step === 2 && (
            <section className={card}>
              <div>
                <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">디스코드 서버 인증</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
                  클랜이 실제로 운영되는 디스코드 서버에 LFTALL 봇을 초대하면, 서버 주인·멤버 수를 자동으로 확인해요. 확인이 끝나면 운영팀이 한 번 더 보고 승인합니다.
                </p>
              </div>

              {dc === "idle" && (
                <div className="grid gap-3.5 rounded-card border border-dashed border-hair bg-bg p-[22px]">
                  <div className="grid gap-2">
                    {(
                      [
                        ["✓", true, "서버 이름 · 멤버 수 · 서버 주인 확인"],
                        ["✓", true, "클랜대전 일정 · 지원 알림을 지정한 채널에 보내기"],
                        ["—", false, "메시지 읽기 · 멤버 관리 권한은 요청하지 않아요"],
                      ] as const
                    ).map(([mark, on, text]) => (
                      <div key={text} className="flex gap-2.5 text-[15px] text-ink">
                        <span className={`w-5 flex-none text-center font-extrabold ${on ? "text-accent" : "text-dim"}`}>{mark}</span>
                        <span>{text}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={connect}
                    className="inline-flex h-12 items-center gap-2.5 justify-self-start rounded-control bg-[#5865F2] px-5 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-110"
                  >
                    디스코드에서 봇 초대하기
                  </button>
                  <span className="text-[13px] text-dim">디스코드에서 서버를 고르고 승인하면 이 화면으로 돌아와요. 적은 내용은 그대로 남아 있어요.</span>
                </div>
              )}

              {dc === "checking" && (
                <div className="flex items-center gap-3 rounded-card border border-hair bg-bg p-[22px]">
                  <span aria-hidden className="block h-5 w-5 flex-none animate-spin rounded-full border-2 border-hair border-t-accent-fill" />
                  <span className="text-[15px] font-semibold text-ink">서버 정보를 확인하고 있어요…</span>
                </div>
              )}

              {dc === "done" && sv && (
                <div className="grid gap-3.5" style={{ animation: `lf-in-a .3s ${EASE} both` }}>
                  <div className="flex flex-wrap items-center gap-3.5 rounded-card border border-hair bg-bg px-[18px] py-4">
                    <span className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-2xl bg-[#5865F2] text-[17px] font-extrabold text-white">
                      {sv.name.replace(/[^A-Za-z가-힣]/g, "").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[17px] font-extrabold text-ink">{sv.name}</div>
                      <div className="tabular mt-0.5 text-[13px] text-dim">
                        멤버 {sv.members}명 · 생성 {discordAge(sv.createdAt)} · 서버 ID {sv.serverId}
                      </div>
                    </div>
                    <button type="button" onClick={() => setDc("idle")} className="flex-none text-[13px] font-bold text-accent">
                      다른 서버 연결
                    </button>
                  </div>

                  <div className="grid overflow-hidden rounded-card border border-hair bg-bg">
                    {checks.map((c, i) => (
                      <div
                        key={c.label}
                        className={`flex items-start gap-3 px-4 py-[13px] ${i ? "border-t border-hair" : ""}`}
                        style={{ animation: `lf-in-a .3s ${EASE} both`, animationDelay: `${i * 90}ms` }}
                      >
                        <span
                          className={`flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full text-[13px] font-extrabold ${
                            !c.ok ? "bg-danger-soft text-danger" : c.warn ? "bg-surface-2 text-ink" : "bg-accent-soft text-accent"
                          }`}
                        >
                          {!c.ok ? "×" : c.warn ? "!" : "✓"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] font-semibold text-ink">{c.label}</div>
                          <div className={`tabular mt-0.5 text-[13px] ${c.ok ? "text-dim" : "text-danger"}`}>{c.note}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {!dcPass && (
                    <div className="grid gap-1 rounded-control border border-danger bg-danger-soft px-3.5 py-3">
                      <strong className="text-[15px] font-extrabold text-danger">아직 제출할 수 없어요</strong>
                      <span className="text-[13px] leading-relaxed text-ink">{failHelp}</span>
                    </div>
                  )}
                </div>
              )}
              {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}
            </section>
          )}

          {/* 4. 제출 완료 */}
          {done && (
            <section className={`${card} !gap-5 !p-7`}>
              <div>
                <span className="inline-flex rounded-badge bg-accent-soft px-[9px] py-[3px] text-[13px] font-bold text-accent">심사 신청 완료</span>
                <h2 className="mt-3 text-[26px] font-extrabold tracking-[-0.02em] text-ink">
                  [{tagShow}] {name.trim()} 클랜을 만들었어요
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-dim">운영팀 승인이 나면 이메일과 디스코드 DM으로 알려드려요. 보통 1~2일 걸립니다.</p>
              </div>
              <ol className="m-0 grid list-none p-0">
                {(
                  [
                    ["done", "디스코드 서버 확인", `${sv?.name ?? ""} · 멤버 ${sv?.members ?? 0}명`],
                    ["now", "운영팀 승인 대기", "보통 1~2일 · 클랜 이름·소개와 서버 활동을 확인해요"],
                    ["todo", "인증 클랜", "클랜대전 · 순위표 참여가 열려요"],
                  ] as const
                ).map(([st, label, note], i, arr) => (
                  <li key={label} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
                    <span className="grid justify-items-center">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border text-[13px] font-extrabold ${
                          st === "done"
                            ? "border-transparent bg-accent-fill text-accent-fill-ink"
                            : st === "now"
                              ? "border-transparent bg-accent-soft text-accent"
                              : "border-hair bg-bg text-dim"
                        }`}
                      >
                        {st === "done" ? "✓" : st === "now" ? "•" : i + 1}
                      </span>
                      {i < arr.length - 1 && <span className="block min-h-5 w-0.5 flex-1 bg-[var(--border)]" />}
                    </span>
                    <span className="pb-4">
                      <span className="block text-[15px] font-bold text-ink">{label}</span>
                      <span className="tabular mt-0.5 block text-[13px] text-dim">{note}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="grid gap-2 rounded-control bg-surface-2 px-4 py-3.5">
                <strong className="text-[15px] font-extrabold text-ink">승인 전에 할 수 있는 것</strong>
                <span className="text-[15px] text-ink">· 클랜 페이지 확인 — 승인 전에는 클랜장에게만 보여요</span>
                <span className="text-[15px] text-dim">· 클랜 관리 · 클랜원 모집 글 · 클랜대전은 승인 후부터</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {/* 심사 중인 클랜은 클랜장만 볼 수 있어요 (서버: 다른 사람에겐 404) */}
                <Link
                  href={!USE_MOCK && clanId ? `/clans/${clanId}` : "/clans"}
                  className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink"
                  style={primaryShadow}
                >
                  클랜 페이지 보기
                </Link>
                <Link
                  href="/clans"
                  className="inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  클랜 둘러보기
                </Link>
              </div>
            </section>
          )}

          {!done && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => go(step - 1)}
                  className="inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
                >
                  이전
                </button>
              )}
              <span className="flex-1 text-[13px] text-dim">{navNote}</span>
              <button
                type="button"
                onClick={next}
                aria-disabled={!canNext}
                className={`inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 ${
                  canNext ? "" : "cursor-not-allowed opacity-45"
                }`}
                style={primaryShadow}
              >
                {busy ? "보내는 중…" : step === 2 ? "심사 신청" : step === 0 && type === "ORG" ? "구단 등록으로" : "다음"}
              </button>
            </div>
          )}
        </div>

        {/* 미리보기 */}
        <aside className={`grid gap-3 ${wide ? "sticky top-[88px]" : ""}`}>
          <div className="flex items-baseline gap-2">
            <h2 className="text-[17px] font-extrabold text-ink">미리보기</h2>
            <span className="text-[13px] text-dim">클랜 찾기 · 공고에 이렇게 보여요</span>
          </div>
          <div className="grid gap-3.5 rounded-card border border-hair bg-surface p-[18px] shadow-card dark:shadow-card-dark">
            <div className="flex gap-3.5">
              <GameTile logo={logo} className="h-14 w-14 rounded-card bg-[length:70%]" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{tagShow}]</span>
                  <strong className="min-w-0 truncate text-[17px] font-extrabold text-ink">{name.trim() || "클랜 이름"}</strong>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${done ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>
                    {done ? "인증 대기" : "미인증"}
                  </span>
                  <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink">클랜</span>
                  <span className="tabular rounded-badge border border-hair px-2 py-px text-[13px] font-semibold text-dim">게임 {depts.length}개</span>
                </div>
              </div>
            </div>
            <p className={`text-[15px] leading-relaxed ${intro.trim() ? "text-ink" : "text-dim"}`}>{intro.trim() || "한 줄 소개를 입력하면 여기에 보여요."}</p>
            <div className="tabular flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px]">
              <span className="text-dim">클랜원</span>
              <strong className={`text-[15px] font-extrabold ${dc === "done" && sv ? "text-ink" : "text-dim"}`}>{dc === "done" && sv ? `${sv.members}명` : "—"}</strong>
              <span className="ml-auto text-dim">디스코드 서버 기준</span>
            </div>
            <div className="grid border-t border-hair">
              {(depts.length ? depts : [null]).map((d, i) => (
                <div key={d?.game ?? i} className="tabular grid grid-cols-[28px_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b border-hair py-2.5">
                  <GameTile logo={d ? gameLogoOf(d.game) : undefined} className="h-7 w-7 rounded-md bg-[length:80%]" />
                  <span className={`truncate text-[15px] font-bold ${d ? "text-ink" : "text-dim"}`}>{d?.game ?? "게임 팀을 골라요"}</span>
                  <span className="rounded-badge border border-hair px-1.5 text-[13px] font-bold text-dim">{d?.server ?? "—"}</span>
                  <span className="text-[13px] text-dim">레이팅 — · 0전</span>
                </div>
              ))}
            </div>
            <span className="text-[13px] text-dim">레이팅은 승인 후 팀마다 첫 클랜대전부터 {CLAN_START_RATING.toLocaleString("ko-KR")}점으로 시작해요.</span>
          </div>
        </aside>
      </div>
    </>
  );
}
