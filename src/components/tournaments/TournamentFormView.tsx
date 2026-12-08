"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { localePath, type Locale } from "@/i18n/config";
import { ApiError, tournaments, uploadFile, USE_MOCK } from "@/lib/api";
import { readSession } from "@/lib/session";
import { richLength } from "@/lib/rich-text";
import { BADGE_LABEL, GAME_LABEL, GAME_OF, gameNameOf, imagesOf, TournamentBadge, TournamentDetail, TournamentForm, TournamentGame, TOURNAMENT_ERRORS, TOURNAMENT_GAMES, TOURNAMENT_IMAGES_MAX, TOURNAMENT_MAX } from "@/lib/tournaments";
import { RichTextEditor } from "@/components/RichTextEditor";
import { EntityAvatar } from "@/components/EntityAvatar";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import { BadgeTag, DeadlineTag, periodOf, shortDate } from "./TournamentList";
import { DateTimeField, timeValid } from "@/components/ui/DateTimeField";

// 대회 올리기 · 수정 (#122, 서버 lftall-api #146). 시간은 보는 사람 시간대로 고르고 서버에는 UTC ISO 로 보내요
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const IMAGE_MAX = 10 * 1024 * 1024;

type Values = {
  title: string;
  game: TournamentGame | "";
  gameName: string;
  hostName: string;
  organizerName: string;
  sponsorName: string;
  sourceUrl: string;
  signupUrl: string;
  /** "YYYY-MM-DDTHH:mm" (보는 사람 시간대), 비우면 "" */
  signupEndsAt: string;
  startsAt: string;
  endsAt: string;
  prize: string;
  conditions: string;
  body: string;
};
type Field = keyof Values | "images";
type Errors = Partial<Record<Field, string>>;

/** 화면 위에서 아래 순서 — 막히면 첫 칸으로 부드럽게 올라가요 */
const FIELD_ORDER: Field[] = ["title", "game", "gameName", "hostName", "organizerName", "sponsorName", "sourceUrl", "signupUrl", "signupEndsAt", "startsAt", "endsAt", "prize", "conditions", "body", "images"];
const TEXT_FIELDS: Field[] = ["title", "gameName", "hostName", "organizerName", "sponsorName", "sourceUrl", "signupUrl"];

function scrollToFirst(e: Errors) {
  const k = FIELD_ORDER.find((f) => e[f]);
  if (!k) return;
  requestAnimationFrame(() => {
    const box = document.querySelector<HTMLElement>(`[data-f~="${k}"]`);
    if (!box) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    if (TEXT_FIELDS.includes(k)) document.getElementById(`t-${k}`)?.focus({ preventScroll: true });
  });
}

/** ISO → 날짜 칸 값 (보는 사람 시간대) */
function toLocal(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
/** 날짜 칸 값 → UTC ISO (빈 값 · 입력 중인 시각 "23:5" 같은 덜 된 값은 undefined) */
// 시각을 치는 도중에도 미리보기가 매번 그려져서, 덜 된 값에 toISOString 을 부르면 RangeError 로 화면이 깨졌다
function toIso(v: string) {
  if (!v || !timeValid(v)) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}
const isHttps = (v: string) => /^https:\/\/[^\s]+\.[^\s]+$/i.test(v.trim());

function valuesOf(t?: TournamentDetail): Values {
  return {
    title: t?.title ?? "",
    game: t?.game ?? "",
    gameName: t?.gameName ?? "",
    hostName: t?.hostName ?? "",
    organizerName: t?.organizerName ?? "",
    sponsorName: t?.sponsorName ?? "",
    sourceUrl: t?.sourceUrl ?? "",
    signupUrl: t?.signupUrl ?? "",
    signupEndsAt: toLocal(t?.signupEndsAt),
    startsAt: toLocal(t?.startsAt),
    endsAt: toLocal(t?.endsAt),
    prize: t?.prize ?? "",
    conditions: t?.conditions ?? "",
    body: t?.body ?? "",
  };
}

const field =
  "w-full rounded-control border bg-bg px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const label = "mb-1.5 flex items-baseline justify-between gap-2 text-[15px] font-semibold text-ink";
const hint = "mt-1.5 text-[13px] leading-relaxed text-dim";
const err = "mt-1.5 text-[13px] font-semibold text-danger";

/** 관리자가 「공유된 대회」로 글을 쓸 때 (#125) — 원문 · 게임을 채우고 올릴 때 tipId 를 함께 보내요 */
export type TipPrefill = { id: string; sourceUrl: string; game?: TournamentGame; memo?: string };

export function TournamentFormView({ initial, tip }: { initial?: TournamentDetail; tip?: TipPrefill }) {
  const editing = !!initial;
  const t = useTranslations("tournamentForm");
  const L = useLabel();
  const locale = useLocale() as Locale;
  const [v, setV] = useState<Values>(() => (tip && !initial ? { ...valuesOf(), sourceUrl: tip.sourceUrl, game: tip.game ?? "" } : valuesOf(initial)));
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 이미지 0~3장, 순서대로 · 첫 장이 목록 대표 (#148)
  const [images, setImages] = useState<string[]>(() => (initial ? imagesOf(initial) : []));
  const [done, setDone] = useState<{ id: string } | null>(null);
  // 배지 미리보기 — 주최자 계정은 배지 없음, 그 밖은 「회원 등록」 (수정은 원래 배지). 세션은 화면이 뜬 뒤 읽어요
  // 주최 칸은 비워 둬요 — 계정 이름을 채우면 올린 사람이 주최처럼 보였어요 (#159)
  const [role, setRole] = useState<string | null>(null);
  const badge: TournamentBadge = initial?.badge ?? (role === "HOST" ? "HOST" : "REPORT");
  useEffect(() => {
    const s = readSession();
    setRole(s?.role ?? null);
  }, []);

  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  // 공개된 글의 원문 · 신청 링크를 바꾸면 다시 승인 대기 (반려 글은 고치면 늘 다시 대기)
  const linksChanged = editing && (v.sourceUrl.trim() !== (initial.sourceUrl ?? "") || v.signupUrl.trim() !== (initial.signupUrl ?? ""));

  // 여러 장을 한 번에 골라도 남은 칸만큼만, 하나씩 올려요
  const pickImages = async (files: File[]) => {
    const room = TOURNAMENT_IMAGES_MAX - images.length;
    if (!files.length || room <= 0) return;
    const bad = files.find((f) => !IMAGE_TYPES.includes(f.type) || f.size > IMAGE_MAX);
    if (bad) {
      setErrors((e) => ({ ...e, images: IMAGE_TYPES.includes(bad.type) ? t("e.tooBig") : t("e.badType") }));
      return;
    }
    setErrors((e) => ({ ...e, images: files.length > room ? t("e.tooMany", { max: TOURNAMENT_IMAGES_MAX, n: room }) : undefined }));
    setUploading(true);
    try {
      const token = readSession()?.accessToken ?? null;
      for (const f of files.slice(0, room)) {
        const url = await uploadFile(token, f, "TOURNAMENT_POSTER");
        setImages((x) => (x.length < TOURNAMENT_IMAGES_MAX ? [...x, url] : x));
      }
    } catch (e) {
      setErrors((x) => ({ ...x, images: e instanceof ApiError ? e.message : t("e.upload") }));
    } finally {
      setUploading(false);
    }
  };
  /** i 번째를 앞(-1) · 뒤(+1)로 */
  const moveImage = (i: number, d: -1 | 1) =>
    setImages((x) => {
      const j = i + d;
      if (j < 0 || j >= x.length) return x;
      const next = [...x];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  function check(): Errors {
    const e: Errors = {};
    const need = (k: keyof Values, msg: string) => !String(v[k]).trim() && (e[k] = msg);
    need("title", t("e.title"));
    if (!v.game) e.game = t("e.game");
    if (v.game === "ETC") need("gameName", t("e.gameName"));
    need("hostName", t("e.host"));
    if (!v.sourceUrl.trim()) e.sourceUrl = t("e.source");
    else if (!isHttps(v.sourceUrl)) e.sourceUrl = t("e.https");
    if (v.signupUrl.trim() && !isHttps(v.signupUrl)) e.signupUrl = t("e.https");
    if (!v.signupEndsAt) e.signupEndsAt = t("e.signupEnds");
    else if (!timeValid(v.signupEndsAt)) e.signupEndsAt = t("e.time2359");
    else if ((!editing || v.signupEndsAt !== toLocal(initial.signupEndsAt)) && new Date(v.signupEndsAt) <= new Date()) e.signupEndsAt = t("e.future");
    if (!timeValid(v.startsAt)) e.startsAt = t("e.time1900");
    if (!timeValid(v.endsAt)) e.endsAt = t("e.time1900");
    else if (v.startsAt && v.endsAt && new Date(v.endsAt) < new Date(v.startsAt)) e.endsAt = t("e.endAfter");
    if (richLength(v.prize) > TOURNAMENT_MAX.prize) e.prize = t("e.prize", { max: TOURNAMENT_MAX.prize });
    if (richLength(v.conditions) > TOURNAMENT_MAX.conditions) e.conditions = t("e.conditions", { max: TOURNAMENT_MAX.conditions });
    if (richLength(v.body) > TOURNAMENT_MAX.body) e.body = t("e.body", { max: TOURNAMENT_MAX.body });
    return e;
  }

  const submit = async () => {
    const e = check();
    setErrors(e);
    setServerError(null);
    if (Object.values(e).some(Boolean)) return scrollToFirst(e);
    const form: TournamentForm = {
      title: v.title.trim(),
      game: v.game as TournamentGame,
      gameName: v.game === "ETC" ? v.gameName.trim() : undefined,
      hostName: v.hostName.trim(),
      // 빈 값도 보내야 수정 때 지워져요 (서버가 빈 값 = 비움)
      organizerName: v.organizerName.trim(),
      sponsorName: v.sponsorName.trim(),
      sourceUrl: v.sourceUrl.trim(),
      signupUrl: v.signupUrl.trim() || undefined,
      signupEndsAt: toIso(v.signupEndsAt)!,
      startsAt: toIso(v.startsAt),
      endsAt: toIso(v.endsAt),
      prize: richLength(v.prize) ? v.prize : undefined,
      conditions: richLength(v.conditions) ? v.conditions : undefined,
      body: v.body || undefined,
      images,
      tipId: tip && !editing ? tip.id : undefined,
    };
    setBusy(true);
    try {
      const token = readSession()?.accessToken ?? null;
      if (editing) {
        await tournaments.update(token, initial.id, form);
        window.location.assign(localePath(`/tournaments/${initial.id}`, locale));
        return;
      }
      setDone(await tournaments.create(token, form));
    } catch (x) {
      // 영어 화면은 ApiError 가 이미 영어 문구로 바꿔 둬요
      if (x instanceof ApiError) setServerError((locale === "ko" ? TOURNAMENT_ERRORS[x.code ?? ""] : undefined) ?? x.message);
      else setServerError(t("e.network"));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const admin = readSession()?.role === "ADMIN";
    return (
      <main className="mx-auto grid w-full max-w-[720px] gap-4 px-4 pb-24 pt-10 sm:px-6">
        <div className="rounded-card border border-hair bg-surface p-6">
          <h1 className="text-[22px] font-extrabold tracking-tight text-ink">{admin ? t("done.admin") : t("done.member")}</h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-dim">
            {admin
              ? t("done.adminDesc")
              : t("done.memberDesc")}
            {USE_MOCK && t("done.mock")}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {!USE_MOCK && (
              <Link href={`/tournaments/${done.id}`} className="inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink">
                {t("done.view")}
              </Link>
            )}
            <Link href="/tournaments" className="inline-flex h-11 items-center rounded-control border border-hair bg-bg px-5 text-[15px] font-bold text-ink">
              {t("done.list")}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const text = (k: keyof Values, max: number, placeholder: string, type = "text") => (
    <>
      <input
        id={`t-${k}`}
        type={type}
        value={v[k]}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => set(k, e.target.value)}
        className={`${field} h-11 ${errors[k] ? "border-danger" : "border-hair"}`}
      />
      {errors[k] && <p className={err}>{errors[k]}</p>}
    </>
  );
  const count = (k: keyof Values, max: number) => (
    <span className="tabular text-[13px] font-normal text-dim">
      {v[k].length}/{max}
    </span>
  );

  const previewImage = imagesOf({ images })[0];
  const previewEnds = toIso(v.signupEndsAt);
  const previewPeriod = periodOf({ startsAt: toIso(v.startsAt), endsAt: toIso(v.endsAt) }, locale);
  const previewPrize = v.prize.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const checklist = [
    { label: t("c.title"), ok: !!v.title.trim() },
    { label: t("c.game"), ok: !!v.game && (v.game !== "ETC" || !!v.gameName.trim()) },
    { label: t("c.host"), ok: !!v.hostName.trim() },
    { label: t("c.source"), ok: isHttps(v.sourceUrl) },
    { label: t("c.signupEnds"), ok: !!v.signupEndsAt },
    { label: t("c.prize"), ok: richLength(v.prize) > 0 || richLength(v.conditions) > 0 },
    { label: t("c.images"), ok: images.length > 0 },
  ];

  return (
    <>
      <FormTitleBand>
        <nav aria-label={t("crumbLabel")} className="mb-2 text-[13px] text-dim">
          <Link href="/tournaments" className="hover:text-ink">
            {t("crumb")}
          </Link>{" "}
          › {editing ? t("crumbEdit") : t("crumbNew")}
        </nav>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">{editing ? t("titleEdit") : t("titleNew")}</h1>
            <p className="mt-1.5 text-[15px] text-dim">{t("desc")}</p>
          </div>
          {/* 주최자 계정 글은 배지 없음 (#159) */}
          {badge === "REPORT" && (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-hair px-3 py-2 text-[13px] text-dim" style={GLASS_BG}>
              {t.rich("badge", { badge: L(BADGE_LABEL[badge]), b: (c) => <strong className="text-ink">{c}</strong> })}
            </span>
          )}
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,356px)]">
          <div className="grid min-w-0 grid-cols-1 gap-5">
            {tip && !editing && (
              <section className="rounded-card border border-accent-fill bg-accent-soft px-5 py-4">
                <p className="text-[15px] font-bold text-ink">{t("tipTitle")}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-dim">{t("tipDesc")}</p>
                {tip.memo && <p className="mt-1.5 text-[13px] text-ink [overflow-wrap:anywhere]">{t("tipMemo", { memo: tip.memo })}</p>}
              </section>
            )}

            {editing && initial.status === "REJECTED" && (
              <section className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] text-danger">
                {t("rejected", { reason: initial.rejectReason ?? "-" })}
              </section>
            )}

            <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <h2 className="text-[17px] font-bold tracking-tight text-ink mb-[18px]">{t("basic")}</h2>
              <div className="grid gap-5">
              <div data-f="title">
                <label htmlFor="t-title" className={label}>
                  <span>{t("name")}</span>
                  {count("title", TOURNAMENT_MAX.title)}
                </label>
                {text("title", TOURNAMENT_MAX.title, t("namePh"))}
              </div>
              <div data-f="game gameName">
                <span className={label}>{t("game")}</span>
                <div className="flex flex-wrap gap-1.5">
                  {TOURNAMENT_GAMES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={v.game === g}
                      onClick={() => set("game", g)}
                      className={`inline-flex h-10 items-center rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                        v.game === g ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
                      }`}
                    >
                      {L(GAME_LABEL[g])}
                    </button>
                  ))}
                </div>
                {errors.game && <p className={err}>{errors.game}</p>}
                {v.game === "ETC" && <div className="mt-2.5">{text("gameName", TOURNAMENT_MAX.gameName, t("gameNamePh"))}</div>}
              </div>
              <div data-f="hostName">
                <label htmlFor="t-hostName" className={label}>
                  <span>{t("host")}</span>
                  {count("hostName", TOURNAMENT_MAX.hostName)}
                </label>
                {text("hostName", TOURNAMENT_MAX.hostName, t("hostPh"))}
                <p className={hint}>{t("hostHint")}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div data-f="organizerName">
                  <label htmlFor="t-organizerName" className={label}>
                    <span>{t("organizer")}</span>
                    {count("organizerName", TOURNAMENT_MAX.organizerName)}
                  </label>
                  {text("organizerName", TOURNAMENT_MAX.organizerName, t("organizerPh"))}
                </div>
                <div data-f="sponsorName">
                  <label htmlFor="t-sponsorName" className={label}>
                    <span>{t("sponsor")}</span>
                    {count("sponsorName", TOURNAMENT_MAX.sponsorName)}
                  </label>
                  {text("sponsorName", TOURNAMENT_MAX.sponsorName, t("sponsorPh"))}
                  <p className={hint}>{t("sponsorHint")}</p>
                </div>
              </div>
              </div>
            </section>
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <h2 className="mb-[18px] text-[17px] font-bold tracking-tight text-ink">{t("links")}</h2>
              <div className="grid gap-5">
              <div data-f="sourceUrl">
                <label htmlFor="t-sourceUrl" className={label}>
                  {t("source")}
                </label>
                {text("sourceUrl", TOURNAMENT_MAX.url, t("sourcePh"), "url")}
                <p className={hint}>{t("sourceHint")}</p>
              </div>
              <div data-f="signupUrl">
                <label htmlFor="t-signupUrl" className={label}>
                  {t("signup")}
                </label>
                {text("signupUrl", TOURNAMENT_MAX.url, t("signupPh"), "url")}
                {linksChanged && initial?.status === "APPROVED" && (
                  <p className="mt-1.5 text-[13px] font-semibold text-danger">{t("linksChanged")}</p>
                )}
              </div>
              </div>
            </section>
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <h2 className="text-[17px] font-bold tracking-tight text-ink">{t("schedule")}</h2>
                <p className="mb-[18px] mt-1 text-[13px] text-dim">{t("tzNote")}</p>
              <div className="grid gap-5">
              <div data-f="signupEndsAt" className="sm:max-w-[calc(50%-8px)]">
                <span className={label}>{t("signupEnds")}</span>
                <DateTimeField value={v.signupEndsAt} onChange={(x) => set("signupEndsAt", x)} placeholder={t("pickDate")} white defaultTime="23:59" />
                {errors.signupEndsAt && <p className={err}>{errors.signupEndsAt}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div data-f="startsAt">
                  <span className={label}>{t("starts")}</span>
                  <DateTimeField value={v.startsAt} onChange={(x) => set("startsAt", x)} placeholder={t("pickDate")} white defaultTime="19:00" />
                  {errors.startsAt && <p className={err}>{errors.startsAt}</p>}
                </div>
                <div data-f="endsAt">
                  <span className={label}>{t("ends")}</span>
                  <DateTimeField value={v.endsAt} onChange={(x) => set("endsAt", x)} placeholder={t("pickDate")} white defaultTime="23:00" />
                  {errors.endsAt && <p className={err}>{errors.endsAt}</p>}
                </div>
              </div>
              </div>
            </section>
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <h2 className="text-[17px] font-bold tracking-tight text-ink mb-[18px]">{t("prizeSec")}</h2>
              <div className="grid gap-5">
              <div data-f="prize">
                <span className={label}>{t("prize")}</span>
                <RichTextEditor value={v.prize} onChange={(html) => set("prize", html)} maxLength={TOURNAMENT_MAX.prize} placeholder={t("prizePh")} minHeight={96} headings={false} showCount />
                {errors.prize && <p className={err}>{errors.prize}</p>}
              </div>

              <div data-f="conditions">
                <span className={label}>{t("conditions")}</span>
                <RichTextEditor value={v.conditions} onChange={(html) => set("conditions", html)} maxLength={TOURNAMENT_MAX.conditions} placeholder={t("conditionsPh")} minHeight={96} headings={false} showCount />
                {errors.conditions && <p className={err}>{errors.conditions}</p>}
              </div>
              </div>
            </section>
            <section className="rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark">
              <h2 className="text-[17px] font-bold tracking-tight text-ink mb-[18px]">{t("introSec")}</h2>
              <div className="grid gap-5">
              <div data-f="body">
                <span className={label}>{t("body")}</span>
                <RichTextEditor value={v.body} onChange={(html) => set("body", html)} maxLength={TOURNAMENT_MAX.body} placeholder={t("bodyPh")} minHeight={200} showCount />
                {errors.body && <p className={err}>{errors.body}</p>}
              </div>
              <div data-f="images">
                <span className={label}>
                  <span>{t("images", { max: TOURNAMENT_IMAGES_MAX })}</span>
                  <span className="tabular text-[13px] font-normal text-dim">
                    {images.length}/{TOURNAMENT_IMAGES_MAX}
                  </span>
                </span>
                {images.length > 0 && (
                  <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {images.map((url, i) => (
                      <li key={url} className="grid content-start gap-2">
                        <div className="relative overflow-hidden rounded-control border border-hair bg-surface">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt={t("imageAlt", { n: i + 1 })} className="aspect-[4/5] w-full object-contain" />
                          <span className="absolute left-1.5 top-1.5 rounded-badge bg-bg/90 px-1.5 py-0.5 text-[12px] font-bold text-ink">{i === 0 ? t("cover") : i + 1}</span>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" aria-label={t("left", { n: i + 1 })} disabled={i === 0} onClick={() => moveImage(i, -1)} className="inline-flex h-8 flex-1 items-center justify-center rounded-control border border-hair text-[13px] font-bold text-ink hover:border-accent-fill disabled:opacity-35 disabled:hover:border-hair">
                            ←
                          </button>
                          <button type="button" aria-label={t("right", { n: i + 1 })} disabled={i === images.length - 1} onClick={() => moveImage(i, 1)} className="inline-flex h-8 flex-1 items-center justify-center rounded-control border border-hair text-[13px] font-bold text-ink hover:border-accent-fill disabled:opacity-35 disabled:hover:border-hair">
                            →
                          </button>
                          <button type="button" onClick={() => setImages((x) => x.filter((_, k) => k !== i))} className="inline-flex h-8 items-center rounded-control border border-hair px-2.5 text-[13px] font-bold text-dim hover:border-danger hover:text-danger">
                            {t("remove")}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                {images.length < TOURNAMENT_IMAGES_MAX && (
                  <label className={`${images.length ? "mt-3 " : ""}inline-flex h-10 cursor-pointer items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-semibold text-ink hover:border-accent-fill ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                    {uploading ? t("uploading") : images.length ? t("more") : t("pick")}
                    <input
                      type="file"
                      multiple
                      accept={IMAGE_TYPES.join(",")}
                      disabled={uploading}
                      className="sr-only"
                      onChange={(e) => {
                        void pickImages(Array.from(e.target.files ?? []));
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
                <p className={hint}>{t("imagesHint")}</p>
                {errors.images && <p className={err}>{errors.images}</p>}
              </div>
              </div>
            </section>
            {serverError && (
              <section role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] font-semibold text-danger">
                {serverError}
              </section>
            )}

            {/* 1024 미만: 올리기 · 저장 버튼을 화면 아래에 붙여 둬요 (폼 끝에 오면 제자리) — 공고 등록과 같은 모양 */}
            <div className="flex flex-wrap items-center gap-2.5 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-hair max-lg:bg-bg max-lg:py-3 max-sm:-mx-4 max-sm:px-4 sm:max-lg:-mx-6 sm:max-lg:px-6">
              <button
                type="button"
                disabled={busy || uploading}
                aria-busy={busy}
                onClick={submit}
                className="inline-flex h-[46px] items-center rounded-control border border-transparent bg-accent-fill px-5 text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-60"
              >
                {busy ? t("saving") : editing ? t("save") : t("post")}
              </button>
              <Link href={editing ? `/tournaments/${initial.id}` : "/tournaments"} className="ml-auto text-[13px] font-semibold text-dim hover:text-ink">
                {t("cancel")}
              </Link>
            </div>
          </div>

          <aside className="grid min-w-0 grid-cols-1 gap-3 lg:sticky lg:top-[88px]">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[17px] font-bold text-ink">{t("preview")}</h2>
              <span className="text-[13px] text-dim">{t("previewHint")}</span>
            </div>

            <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
              <div className="flex items-center gap-3">
                <EntityAvatar
                  src={previewImage}
                  game={v.game && v.game !== "ETC" ? GAME_OF[v.game] : undefined}
                  fallback={(v.game === "ETC" ? v.gameName || t("etc") : v.game ? L(GAME_LABEL[v.game]) : t("fallback")).slice(0, 2)}
                  className="flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-control border border-hair bg-bg text-[13px] font-black text-accent"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                    <BadgeTag badge={badge} />
                    <span className="min-w-0 truncate font-bold text-ink">{v.game ? L(gameNameOf({ game: v.game, gameName: v.gameName })) : t("pvGame")}</span>
                    <span className="min-w-0 truncate text-dim">· {v.hostName.trim() || t("pvHost")}</span>
                  </div>
                  <div className={`mt-[3px] truncate text-[17px] font-extrabold tracking-[-0.01em] ${v.title.trim() ? "text-ink" : "text-dim"}`}>{v.title.trim() || t("pvTitle")}</div>
                  <div className="tabular mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-dim">
                    <span>{t("pvEnds", { date: previewEnds ? shortDate(previewEnds, true, locale) : "-" })}</span>
                    {previewPeriod && <span>{t("pvPeriod", { period: previewPeriod })}</span>}
                    {previewPrize && <span className="min-w-0 truncate">{previewPrize}</span>}
                  </div>
                </div>
                {previewEnds && (
                  <div className="flex-none">
                    <DeadlineTag t={{ signupEndsAt: previewEnds, closed: false, canceled: false }} />
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-card border border-hair bg-surface p-4 shadow-card dark:shadow-card-dark">
              <div className="mb-2.5 text-[15px] font-bold text-ink">{t("checklist")}</div>
              <div className="grid gap-2">
                {checklist.map((c) => (
                  <div key={c.label} className="flex items-center gap-2">
                    <span
                      className={`flex h-[18px] w-[18px] flex-none items-center justify-center rounded-badge text-[13px] font-bold ${
                        c.ok ? "bg-accent-fill text-accent-fill-ink" : "border border-hair bg-surface-2 text-dim"
                      }`}
                    >
                      {c.ok ? "✓" : "·"}
                    </span>
                    <span className={`text-[13px] ${c.ok ? "text-ink" : "text-dim"}`}>{c.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-card border border-hair bg-surface p-4 text-[13px] leading-relaxed text-dim shadow-card dark:shadow-card-dark">
              <div className="mb-1.5 text-[15px] font-bold text-ink">{t("after")}</div>
              <p>{role === "ADMIN" ? t("afterAdmin") : editing ? t("afterEdit") : t("afterNew")}</p>
              <p className="mt-1">{t("noDelete")}</p>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
