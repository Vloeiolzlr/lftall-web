"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { localePath, type Locale } from "@/i18n/config";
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
import { ClanLogoPicker, ClanLogoTile } from "@/components/clans/ClanLogoPicker";

type TeamType = "ORG" | "CLAN";
type Dc = "idle" | "checking" | "done";
const STEPS = ["type", "info", "discord", "submit"] as const;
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
type Draft = { name: string; tag: string; depts: { game: GameTitle; server: ClanServer }[]; intro: string; logoUrl?: string | null };

/** 봇 초대 콜백이 돌려준 오류 코드 → 안내 (문구는 messages clanForm.inviteError.*) */
const INVITE_ERROR = ["DISCORD_CANCELED", "DISCORD_STATE", "DISCORD_FAILED"];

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
  const t = useTranslations("clanForm");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const router = useLocaleRouter();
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
  /** 올린 클랜 로고 주소 (고르면 바로 CLAN_LOGO 로 올림) */
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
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
  const logoGame = depts[0]?.game ?? "오버워치 2";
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
      setError(e instanceof ApiError ? e.message : t("err.checkFailed"));
    }
  };

  const connect = () => {
    if (USE_MOCK) {
      check();
      return;
    }
    // 디스코드에 다녀오면 화면이 새로 열리므로, 적은 내용을 잠깐 저장해 둡니다
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name, tag, depts, intro, logoUrl } satisfies Draft));
    } catch {
      /* 저장이 막혀 있으면 돌아와서 다시 적기 */
    }
    window.location.assign(apiNavUrl(`/api/clans/discord/invite?redirect=${encodeURIComponent(localePath("/me/clan/new", locale))}`));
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
        setLogoUrl(d.logoUrl ?? null);
      }
    } catch {
      /* 없으면 빈 칸 */
    }
    setStep(2);
    setMaxStep(2);
    window.history.replaceState(null, "", localePath("/me/clan/new", locale)); // 새로고침해도 다시 확인하지 않게
    if (invite.ok) check();
    else setError(INVITE_ERROR.includes(invite.code) ? t(`inviteError.${invite.code}`) : t("inviteError.other"));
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
        const r = await createClan(null, { name: name.trim(), tag: tag.trim(), divisions: depts, intro: intro.trim(), discordServerId: sv.serverId, logoUrl: logoUrl ?? undefined });
        setClanId(r.clanId);
        try {
          sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          /* 무시 */
        }
        go(3);
      } catch (e) {
        // 409 CLAN_TAG_TAKEN · DISCORD_SERVER_TAKEN · ALREADY_CLAN_STAFF · ALREADY_IN_CLAN_GAME 등은 서버 문구 그대로
        setError(e instanceof ApiError ? e.message : t("err.submitFailed"));
      } finally {
        setBusy(false);
      }
      return;
    }
    go(step + 1);
  };

  const checks = sv
    ? [
        { ok: true, warn: false, label: t("check.botIn"), note: t("check.botInNote") },
        { ok: adminOk, warn: false, label: t("check.admin"), note: adminOk ? t("check.adminOk") : t("check.adminNo") },
        { ok: memberOk, warn: false, label: t("check.members", { n: CLAN_MIN_MEMBERS }), note: t("check.membersNote", { n: sv.members }) },
        {
          ok: true,
          warn: sv.isNew,
          label: t("check.activity"),
          note: sv.isNew
            ? t("check.activityNew", { age: discordAge(sv.createdAt, undefined, locale) })
            : t("check.activityOld", { age: discordAge(sv.createdAt, undefined, locale) }) + (sv.recentActivity ? t("check.recent") : ""),
        },
      ]
    : [];
  const failHelp = !adminOk
    ? t("fail.admin")
    : t("fail.members", { min: CLAN_MIN_MEMBERS, n: sv?.members ?? 0 });

  const navNote =
    step === 2
      ? dc === "done"
        ? dcPass
          ? t("nav.passed")
          : t("nav.notPassed")
        : t("nav.invite")
      : step === 1
        ? t("nav.info")
        : "";
  const tagShow = tag || "TAG";
  const done = step === 3;

  return (
    <>
      {/* 단계 표시 */}
      <ol className="-mt-1 mb-6 flex list-none flex-wrap gap-2 p-0">
        {STEPS.map((sk, i) => {
          const label = t(`steps.${sk}`);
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
              <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">{t("typeTitle")}</h2>
              <p className="-mt-1.5 text-[15px] text-dim">{t("typeDesc")}</p>
              <div role="radiogroup" className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
                {(["ORG", "CLAN"] as const).map((v) => {
                  const label = t(`type.${v}.name`);
                  const tagLabel = t(`type.${v}.tag`);
                  const desc = t(`type.${v}.desc`);
                  const points = [t(`type.${v}.p1`), t(`type.${v}.p2`), t(`type.${v}.p3`)];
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
                  {t.rich("orgNext", {
                    link: (c) => (
                      <Link href="/me/org/new" className="font-bold text-accent">
                        {c}
                      </Link>
                    ),
                  })}
                </p>
              )}
            </section>
          )}

          {/* 2. 기본 정보 */}
          {step === 1 && (
            <section className={card}>
              <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">{t("infoTitle")}</h2>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-ink">{t("name")}</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={24}
                    placeholder={t("namePh")}
                    className={`${input} ${tried && !nameOk ? "border-danger" : "border-hair"}`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-ink">{t("tag")}</span>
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
                  {!nameOk ? t("err.name") : t("err.tag")}
                </p>
              )}
              <p className="-mt-2.5 text-[13px] text-dim">{t("tagHint", { tag: tagShow })}</p>

              <div>
                <div className="mb-1.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">{t("teams")}</span>
                  <span className="text-[13px] text-dim">{t("teamsHint")}</span>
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
                        <span className="min-w-0 flex-1 text-[15px] font-bold text-ink">{L(g)}</span>
                      </button>
                    );
                  })}
                </div>
                {tried && !deptOk && <p className="mt-2 text-[13px] font-semibold text-danger">{t("err.teams")}</p>}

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
                          <span className="block text-[15px] font-bold text-ink">{t("teamOf", { game: L(d.game) })}</span>
                          <span className="block text-[13px] text-dim">{t("teamLead")}</span>
                        </span>
                        <span className="text-[13px] font-semibold text-dim">{t("server")}</span>
                        <div className="flex gap-1">
                          {CLAN_SERVERS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              aria-pressed={d.server === r}
                              title={r === "ASIA" ? `${L(d.game)} ${L(ASIA_OF[d.game])}` : undefined}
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
                  {t("teamsNote")}
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 flex items-baseline gap-2">
                  <span className="text-[15px] font-semibold text-ink">{t("intro")}</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{intro.length} / 60</span>
                </span>
                <input
                  value={intro}
                  onChange={(e) => setIntro(e.target.value.slice(0, 60))}
                  placeholder={t("introPh")}
                  className={`${input} border-hair`}
                />
              </label>

              <ClanLogoPicker value={logoUrl} onChange={setLogoUrl} game={logoGame} tag={tagShow} hint={t("logoHint")} />
            </section>
          )}

          {/* 3. 디스코드 인증 */}
          {step === 2 && (
            <section className={card}>
              <div>
                <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">{t("discordTitle")}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-dim [text-wrap:pretty]">
                  {t("discordDesc")}
                </p>
              </div>

              {dc === "idle" && (
                <div className="grid gap-3.5 rounded-card border border-dashed border-hair bg-bg p-[22px]">
                  <div className="grid gap-2">
                    {(
                      [
                        ["✓", true, t("perm.read")],
                        ["✓", true, t("perm.send")],
                        ["—", false, t("perm.no")],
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
                    {t("inviteBot")}
                  </button>
                  <span className="text-[13px] text-dim">{t("inviteNote")}</span>
                </div>
              )}

              {dc === "checking" && (
                <div className="flex items-center gap-3 rounded-card border border-hair bg-bg p-[22px]">
                  <span aria-hidden className="block h-5 w-5 flex-none animate-spin rounded-full border-2 border-hair border-t-accent-fill" />
                  <span className="text-[15px] font-semibold text-ink">{t("checking")}</span>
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
                        {t("serverMeta", { n: sv.members, age: discordAge(sv.createdAt, undefined, locale), id: sv.serverId })}
                      </div>
                    </div>
                    <button type="button" onClick={() => setDc("idle")} className="flex-none text-[13px] font-bold text-accent">
                      {t("otherServer")}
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
                      <strong className="text-[15px] font-extrabold text-danger">{t("cantSubmit")}</strong>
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
                <span className="inline-flex rounded-badge bg-accent-soft px-[9px] py-[3px] text-[13px] font-bold text-accent">{t("done.badge")}</span>
                <h2 className="mt-3 text-[26px] font-extrabold tracking-[-0.02em] text-ink">
                  {t("done.title", { tag: tagShow, name: name.trim() })}
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-dim">{t("done.desc")}</p>
              </div>
              <ol className="m-0 grid list-none p-0">
                {(
                  [
                    ["done", t("done.s1"), t("done.s1Note", { name: sv?.name ?? "", n: sv?.members ?? 0 })],
                    ["now", t("done.s2"), t("done.s2Note")],
                    ["todo", t("done.s3"), t("done.s3Note")],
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
                <strong className="text-[15px] font-extrabold text-ink">{t("done.before")}</strong>
                <span className="text-[15px] text-ink">{t("done.before1")}</span>
                <span className="text-[15px] text-dim">{t("done.before2")}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {/* 심사 중인 클랜은 클랜장만 볼 수 있어요 (서버: 다른 사람에겐 404) */}
                <Link
                  href={!USE_MOCK && clanId ? `/clans/${clanId}` : "/clans"}
                  className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink"
                  style={primaryShadow}
                >
                  {t("done.viewClan")}
                </Link>
                <Link
                  href="/clans"
                  className="inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
                >
                  {t("done.browse")}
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
                  {t("prev")}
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
                {busy ? t("sending") : step === 2 ? t("submit") : step === 0 && type === "ORG" ? t("toOrg") : t("next")}
              </button>
            </div>
          )}
        </div>

        {/* 미리보기 */}
        <aside className={`grid gap-3 ${wide ? "sticky top-[88px]" : ""}`}>
          <div className="flex items-baseline gap-2">
            <h2 className="text-[17px] font-extrabold text-ink">{t("preview.title")}</h2>
            <span className="text-[13px] text-dim">{t("preview.desc")}</span>
          </div>
          <div className="grid gap-3.5 rounded-card border border-hair bg-surface p-[18px] shadow-card dark:shadow-card-dark">
            <div className="flex gap-3.5">
              <ClanLogoTile url={logoUrl} game={logoGame} tag={tagShow} className="h-14 w-14 rounded-card" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="tabular text-[13px] font-extrabold tracking-[.04em] text-dim">[{tagShow}]</span>
                  <strong className="min-w-0 truncate text-[17px] font-extrabold text-ink">{name.trim() || t("name")}</strong>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className={`rounded-badge px-2 py-0.5 text-[13px] font-bold ${done ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>
                    {done ? t("preview.pending") : t("preview.unverified")}
                  </span>
                  <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink">{t("type.CLAN.name")}</span>
                  <span className="tabular rounded-badge border border-hair px-2 py-px text-[13px] font-semibold text-dim">{t("preview.games", { n: depts.length })}</span>
                </div>
              </div>
            </div>
            <p className={`text-[15px] leading-relaxed ${intro.trim() ? "text-ink" : "text-dim"}`}>{intro.trim() || t("preview.introPh")}</p>
            <div className="tabular flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2.5 text-[13px]">
              <span className="text-dim">{t("preview.members")}</span>
              <strong className={`text-[15px] font-extrabold ${dc === "done" && sv ? "text-ink" : "text-dim"}`}>{dc === "done" && sv ? t("preview.memberCount", { n: sv.members }) : "—"}</strong>
              <span className="ml-auto text-dim">{t("preview.byDiscord")}</span>
            </div>
            <div className="grid border-t border-hair">
              {(depts.length ? depts : [null]).map((d, i) => (
                <div key={d?.game ?? i} className="tabular grid grid-cols-[28px_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b border-hair py-2.5">
                  <GameTile logo={d ? gameLogoOf(d.game) : undefined} className="h-7 w-7 rounded-md bg-[length:80%]" />
                  <span className={`truncate text-[15px] font-bold ${d ? "text-ink" : "text-dim"}`}>{d ? L(d.game) : t("preview.pickTeam")}</span>
                  <span className="rounded-badge border border-hair px-1.5 text-[13px] font-bold text-dim">{d?.server ?? "—"}</span>
                  <span className="text-[13px] text-dim">{t("preview.noGames")}</span>
                </div>
              ))}
            </div>
            <span className="text-[13px] text-dim">{t("preview.ratingNote", { n: CLAN_START_RATING.toLocaleString(locale === "en" ? "en-US" : "ko-KR") })}</span>
          </div>
        </aside>
      </div>
    </>
  );
}
