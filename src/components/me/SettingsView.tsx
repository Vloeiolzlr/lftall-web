"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { FormTitleBand } from "@/components/FormTitleBand";
import { ApiError, deleteAccount, disconnectDiscord, discordConnectUrl, getMySettings, updateAlert, updateMyLocale, USE_MOCK } from "@/lib/api";
import { clearSession, readSession } from "@/lib/session";
import { smoothScrollToEl } from "@/lib/scroll";
import { AccountSettings, ALERTS, AlertChannel, DISCORD_ERROR, mockSettings } from "@/lib/settings";

// 문구는 messages settings.* (L-3a #139) — 알림 종류 이름 · 설명은 settings.alerts.{역할}.{종류}
const SECTIONS = [
  { id: "sec-discord", key: "secDiscord" },
  { id: "sec-alerts", key: "secAlerts" },
  { id: "sec-account", key: "secAccount" },
] as const;

const card = "rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark";
const h2 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";

function Switch({
  on,
  disabled,
  label,
  title,
  onClick,
}: {
  on: boolean;
  disabled?: boolean;
  label: string;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-disabled={disabled}
      title={title}
      onClick={onClick}
      className={`relative block h-6 w-[42px] rounded-full transition-[background-color,opacity] duration-200 ease-lfall ${
        on ? "bg-accent-fill" : "bg-[var(--border)]"
      } ${disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"}`}
    >
      <span
        className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(16,16,16,.25)] transition-[left] duration-200 ease-lfall ${
          on ? "left-[21px]" : "left-[3px]"
        }`}
      />
    </button>
  );
}

export function SettingsView() {
  const sp = useSearchParams();
  const router = useLocaleRouter();
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const [data, setData] = useState<AccountSettings | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"disconnect" | "leave" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dTick, setDTick] = useState(0);
  const [flash, setFlash] = useState(false);
  const toastT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const token = typeof window === "undefined" ? null : readSession()?.accessToken ?? null;

  const say = (msg: string, ms = 1800) => {
    clearTimeout(toastT.current);
    setToast(msg);
    toastT.current = setTimeout(() => setToast(null), ms);
  };

  useEffect(() => {
    const s = readSession();
    // 목업 확인용: ?role=ORG · ?role=HOST · ?login=DISCORD
    const pick = sp.get("role") ?? s?.role;
    const role: "PLAYER" | "ORG" | "HOST" = pick === "ORG" ? "ORG" : pick === "HOST" ? "HOST" : "PLAYER";
    const load = USE_MOCK
      ? Promise.resolve({ ...mockSettings(role, sp.get("login") === "DISCORD" ? "DISCORD" : "GOOGLE"), locale })
      : getMySettings(s?.accessToken ?? null, role);
    load
      .then((d) => {
        setData(d);
        // 디스코드 연결에서 돌아옴: ?discord=connected | error&code=… — 안내 후 주소에서 지움
        const r = sp.get("discord");
        if (r === "connected") say(t("toastConnected"));
        else if (r === "error") say(t(`discordError.${(sp.get("code") ?? "") in DISCORD_ERROR ? sp.get("code") : "DISCORD_FAILED"}`), 3500);
        if (r) router.replace("/me/settings", { scroll: false });
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 401) return router.replace(`/login?next=${encodeURIComponent(localePath("/me/settings", locale))}`);
        // 관리자 계정은 서버가 404
        setFailed(e instanceof ApiError && e.status === 404 ? t("noSettings") : t("loadFailed"));
      });
    return () => clearTimeout(toastT.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // /me/settings?tab=notifications — 알림 화면의 "알림 설정"에서 오면 알림 칸으로 바로 내려가 잠깐 강조
  useEffect(() => {
    if (!data || sp.get("tab") !== "notifications") return;
    const el = document.getElementById("sec-alerts");
    if (!el) return;
    smoothScrollToEl(el);
    setFlash(true);
    const timer = setTimeout(() => setFlash(false), 1600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (failed) {
    return (
      <main className="mx-auto grid w-full max-w-[1280px] justify-items-start gap-3 px-4 py-16 sm:px-6">
        <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-ink">{t("title")}</h1>
        <p className="text-[15px] text-dim">{failed}</p>
      </main>
    );
  }
  if (!data) {
    return <div className="mx-auto h-[60vh] w-full max-w-[1280px] px-4 sm:px-6" aria-busy />;
  }

  const isOrg = data.role === "ORG";
  const connected = data.discord.connected;
  const defs = ALERTS[data.role];

  const setConnected = (v: boolean) => {
    setData((d) =>
      d && {
        ...d,
        discord: v
          ? { connected: true, displayName: isOrg ? "T1 Overwatch 매니저" : "Sora", handle: isOrg ? "@t1_ow_manager" : "@sora_tank", connectedAt: new Date().toISOString().slice(0, 10) }
          : { connected: false },
        // 해제하면 DM 알림은 서버에서도 모두 꺼집니다
        alerts: v ? d.alerts : Object.fromEntries(Object.entries(d.alerts).map(([k, p]) => [k, { ...p, dm: false }])),
      }
    );
    setDTick((n) => n + 1);
    say(v ? t("toastConnected") : t("toastDisconnected"));
  };

  const connect = () => {
    if (USE_MOCK) setConnected(true);
    else window.location.href = discordConnectUrl();
  };

  /** 알림 언어 (#147) — 화면 언어는 그대로, 알림 · DM · 이메일 언어만 바꿈. 실패하면 되돌림 */
  const setAlertLang = (next: Locale) => {
    const prev = data.locale ?? locale;
    if (next === prev) return;
    setData((d) => d && { ...d, locale: next });
    updateMyLocale(token, next)
      .then(() => say(t("toastLang", { lang: next === "ko" ? tc("korean") : tc("english") })))
      .catch(() => {
        setData((d) => d && { ...d, locale: prev });
        say(t("saveFailed"));
      });
  };

  const flip = (id: string, label: string, ch: AlertChannel) => {
    if (ch === "dm" && !connected) return say(t("connectFirst"));
    const next = !data.alerts[id]?.[ch];
    setData((d) => d && { ...d, alerts: { ...d.alerts, [id]: { ...d.alerts[id], [ch]: next } } });
    updateAlert(token, id, ch, next)
      .then(() => say(t(next ? "toastOn" : "toastOff", { label, channel: ch === "email" ? t("email") : t("dm") })))
      .catch(() => {
        // 실패하면 되돌립니다
        setData((d) => d && { ...d, alerts: { ...d.alerts, [id]: { ...d.alerts[id], [ch]: !next } } });
        say(t("saveFailed"));
      });
  };

  const applyConfirm = async () => {
    const c = confirm;
    setConfirm(null);
    try {
      if (c === "disconnect") {
        await disconnectDiscord(token);
        setConnected(false);
      } else if (c === "leave") {
        if (USE_MOCK) return say("목업에서는 탈퇴가 실행되지 않습니다");
        await deleteAccount(token);
        // 서버가 세션 · 쿠키를 지웠으니 브라우저에 남은 로그인 정보도 지우고 첫 화면으로
        clearSession();
        window.location.assign(localePath("/", locale));
      }
    } catch (e) {
      // 409 CLAN_LEADER (클랜장은 넘기거나 해체 후) · DISCORD_LOGIN_ACCOUNT 등은 서버 문구 그대로
      say(e instanceof ApiError && e.code ? e.message : t("actionFailed"), 3500);
    }
  };

  const since =
    locale === "en" && data.discord.connectedAt
      ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${data.discord.connectedAt}T00:00:00`))
      : data.discord.connectedAt?.replaceAll("-", ".");
  const alertText = (id: string) => ({ label: t(`alerts.${data.role}.${id}.label`), desc: t(`alerts.${data.role}.${id}.desc`) });
  const panelAnim = { animation: `${dTick % 2 ? "lf-fade-b" : "lf-fade-a"} .3s cubic-bezier(0.4,0,0.2,1) both` };

  return (
    <>
      <FormTitleBand>
        <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{t("title")}</h1>
        <p className="mt-1.5 text-[15px] text-dim">{t("subtitle")}</p>
      </FormTitleBand>

      <main className="mx-auto grid w-full max-w-[1280px] grid-cols-1 items-start gap-8 px-4 pb-24 pt-7 sm:px-6 md:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label={t("navAria")} className="flex flex-wrap gap-1 md:sticky md:top-[88px] md:flex-col">
          {SECTIONS.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className="flex h-10 items-center rounded-control px-3 text-[15px] font-semibold text-dim transition-[background-color,color] duration-200 ease-lfall hover:bg-surface-2 hover:text-ink"
            >
              {t(n.key)}
            </a>
          ))}
        </nav>

        <div className="grid min-w-0 gap-6">
          {/* 디스코드 연결 */}
          <section id="sec-discord" className={`${card} scroll-mt-24`}>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className={h2}>{t("secDiscord")}</h2>
              <span
                className={`rounded-badge px-2 py-[3px] text-[13px] font-semibold ${
                  connected ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"
                }`}
              >
                {connected ? t("connected") : t("notConnected")}
              </span>
            </div>
            <p className="mt-1.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
              {t(`discordLead.${data.role}`)}
            </p>

            {connected ? (
              <div key={dTick} style={panelAnim} className="mt-[18px] flex flex-wrap items-center gap-3.5 rounded-control border border-hair bg-bg px-4 py-3.5">
                <span className="tabular flex h-11 w-11 flex-none items-center justify-center rounded-full bg-accent-soft text-[15px] font-bold text-accent">
                  {(data.discord.displayName ?? "?").slice(0, isOrg ? 2 : 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-ink">{data.discord.displayName}</div>
                  <div className="mt-0.5 text-[13px] text-dim">
                    {data.discord.handle} · {t("connectedOn", { date: since ?? "" })}
                  </div>
                </div>
                {data.loginMethod === "DISCORD" ? (
                  <span className="text-[13px] text-dim">{t("cantDisconnect")}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirm("disconnect")}
                    className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-danger hover:text-danger"
                  >
                    {t("disconnect")}
                  </button>
                )}
              </div>
            ) : (
              <div key={dTick} style={panelAnim} className="mt-[18px] flex flex-wrap items-center gap-3.5 rounded-control border border-dashed border-hair px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-ink">{t("noAccount")}</div>
                  <div className="mt-0.5 text-[13px] text-dim">
                    {t(`connectHint.${data.role}`)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={connect}
                  className="inline-flex h-11 items-center justify-center rounded-control max-sm:w-full bg-accent-fill px-[18px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                  style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
                >
                  {t("connect")}
                </button>
              </div>
            )}
          </section>

          {/* 알림 받기 */}
          <section
            id="sec-alerts"
            className={`${card} scroll-mt-24 transition-[box-shadow,border-color] duration-500 ease-lfall ${flash ? "!border-accent-fill shadow-[0_0_0_4px_var(--accent-soft)]" : ""}`}
          >
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className={h2}>{t("secAlerts")}</h2>
              <Link href="/notifications" className="ml-auto text-[13px] font-bold text-accent">
                {t("seeNotifications")}
              </Link>
            </div>
            <p className="mt-1.5 text-[15px] leading-[1.65] text-dim">
              {t.rich("alertsLead", { b: (c) => <strong className="font-semibold text-ink">{c}</strong> })}
            </p>

            <div className="mt-[18px] overflow-hidden rounded-control border border-hair bg-bg">
              <div className="grid grid-cols-[minmax(0,1fr)_52px_52px] items-center gap-2 border-b border-hair bg-surface-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_88px_88px] sm:gap-3 sm:px-4 text-[13px] font-semibold text-dim">
                <span>{t("colAlert")}</span>
                <span className="text-center">{t("email")}</span>
                <span className={`text-center ${connected ? "" : "opacity-60"}`}>{t("dm")}</span>
              </div>
              {defs.map((d) => {
                const p = data.alerts[d.id] ?? { email: false, dm: false };
                const tx = alertText(d.id);
                return (
                  <div key={d.id} className="grid grid-cols-[minmax(0,1fr)_52px_52px] items-center gap-2 border-b border-hair px-3 py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_88px_88px] sm:gap-3 sm:px-4">
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-ink">{tx.label}</div>
                      <div className="mt-0.5 text-[13px] leading-normal text-dim [text-wrap:pretty]">{tx.desc}</div>
                    </div>
                    <div className="flex justify-center">
                      <Switch on={p.email} label={t("switchEmail", { label: tx.label })} onClick={() => flip(d.id, tx.label, "email")} />
                    </div>
                    <div className="flex justify-center">
                      <Switch
                        on={connected && p.dm}
                        disabled={!connected}
                        title={connected ? undefined : t("dmNeedsConnect")}
                        label={t("switchDm", { label: tx.label })}
                        onClick={() => flip(d.id, tx.label, "dm")}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {!connected && (
              <div className="mt-3 flex flex-wrap items-center gap-2.5 rounded-control bg-accent-soft px-3.5 py-2.5">
                <span className="text-[13px] font-semibold text-accent">{t("dmAfterConnect")}</span>
                <button type="button" onClick={connect} className="ml-auto text-[13px] font-bold text-accent">
                  {t("connectShort")}
                </button>
              </div>
            )}

            {/* 알림 언어 (#147) */}
            <div className="mt-[18px] flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-control border border-hair bg-bg px-3 py-3.5 sm:px-4">
              <div className="min-w-0 flex-[1_1_240px]">
                <div className="text-[15px] font-semibold text-ink">{t("alertLang")}</div>
                <div className="mt-0.5 text-[13px] leading-normal text-dim [text-wrap:pretty]">{t("alertLangDesc")}</div>
              </div>
              <div role="radiogroup" aria-label={t("alertLang")} className="inline-flex rounded-control border border-hair bg-surface p-0.5">
                {(["ko", "en"] as const).map((l) => {
                  const on = (data.locale ?? locale) === l;
                  return (
                    <button
                      key={l}
                      type="button"
                      role="radio"
                      lang={l}
                      aria-checked={on}
                      onClick={() => setAlertLang(l)}
                      className={`rounded-[6px] px-3 py-1.5 text-[13px] font-semibold transition-colors duration-200 ease-lfall ${on ? "bg-ink text-bg" : "text-dim hover:text-ink"}`}
                    >
                      {l === "ko" ? tc("korean") : tc("english")}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 계정 */}
          <section id="sec-account" className={`${card} scroll-mt-24`}>
            <h2 className={h2}>{t("secAccount")}</h2>
            <dl className="mt-4 grid grid-cols-[88px_minmax(0,1fr)] items-center sm:grid-cols-[120px_minmax(0,1fr)] gap-x-4 gap-y-3.5">
              <dt className="text-[15px] text-dim">{t("loginMethod")}</dt>
              <dd>
                <span className="inline-flex items-center rounded-badge border border-hair bg-bg px-[9px] py-[3px] text-[13px] font-semibold text-ink">
                  {t(`login.${data.loginMethod}`)}
                </span>
              </dd>
              <dt className="text-[15px] text-dim">{t("email")}</dt>
              <dd className="tabular text-[15px] text-ink">{data.email}</dd>
              <dt className="text-[15px] text-dim">{t("role")}</dt>
              {/* 한국어는 서버 문구 그대로 ("구단 (T1 Overwatch 관리자)"), 영어는 역할 이름만 */}
              <dd className="text-[15px] text-ink">{locale === "en" ? t(`roleName.${data.role}`) : data.roleLabel}</dd>
            </dl>
            {/* 역할은 직접 못 바꿔요 — 관리자가 활동이 없을 때만 바꿔 줌 (lftall-api #144) */}
            <p className="mt-3 text-[13px] leading-relaxed text-dim">
              {t.rich("roleWrong", {
                mail: (c) => (
                  <a href="mailto:contact@lftall.com" className="font-semibold text-accent underline underline-offset-2">
                    {c}
                  </a>
                ),
              })}
            </p>
            <div className="mt-[22px] flex flex-wrap items-center gap-3 border-t border-hair pt-[18px]">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold text-ink">{t("leaveTitle")}</div>
                <div className="mt-0.5 text-[13px] text-dim">
                  {t(`leaveHint.${data.role}`)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirm("leave")}
                className="inline-flex h-10 items-center rounded-control border border-hair px-3.5 text-[15px] font-semibold text-danger transition-[border-color,background-color] duration-200 ease-lfall hover:border-danger hover:bg-danger-soft"
              >
                {t("leave")}
              </button>
            </div>
          </section>
        </div>
      </main>

      {confirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
          <div className="fixed inset-0" onClick={() => setConfirm(null)} />
          <div role="dialog" aria-modal className="relative w-full max-w-[440px] rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]">
            <h2 className={h2}>{confirm === "leave" ? t("confirmLeave") : t("confirmDisconnect")}</h2>
            <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
              {confirm === "leave" ? t(`confirmLeaveBody.${data.role}`) : t("confirmDisconnectBody")}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={applyConfirm}
                className="inline-flex h-[42px] items-center rounded-control bg-danger px-[18px] text-[15px] font-bold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90"
              >
                {confirm === "leave" ? t("leave") : t("disconnect")}
              </button>
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="inline-flex h-[42px] items-center rounded-control border border-hair px-[18px] text-[15px] font-semibold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-7 left-1/2 z-[70] -translate-x-1/2">
          <div
            className="flex items-center gap-2 rounded-control bg-ink px-4 py-3 text-[15px] font-semibold text-bg shadow-[0_12px_32px_rgba(16,16,16,.25)]"
            style={{ animation: "lf-fade-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <span className="block h-2 w-2 rounded-full bg-accent-fill" />
            {toast}
          </div>
        </div>
      )}
    </>
  );
}
