"use client";

import { isRichEmpty, richLength } from "@/lib/rich-text";
import { RichText } from "@/components/RichText";
import { RichTextEditor } from "@/components/RichTextEditor";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useLocaleRouter } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { DragEvent, useEffect, useRef, useState } from "react";
import { ApiError, saveManagedRecruit, saveRecruit, uploadFile } from "@/lib/api";
import { isWebUrl, ManagedRecruitExtra } from "@/lib/admin-managed";
import { readSession } from "@/lib/session";
import { FormTitleBand, GLASS_BG } from "@/components/FormTitleBand";
import {
  EXTRA_GAMES_MAX,
  RECRUIT_ACTS,
  RECRUIT_CLOSES,
  RECRUIT_CONDS,
  RECRUIT_DEFAULTS,
  RECRUIT_IMAGE_MAX_COUNT,
  RECRUIT_IMAGE_MAX_MB,
  RECRUIT_IMAGE_TYPES,
  RecruitClanBrief,
  RecruitClose,
  RecruitCond,
  RecruitFormValues,
  RecruitImage,
  recruitClosesAt,
} from "@/lib/clan-recruit";

const card = "grid gap-[18px] rounded-card border border-hair bg-surface p-5 shadow-card sm:p-6 dark:shadow-card-dark";
const h2 = "text-[17px] font-bold tracking-[-0.02em] text-ink";
const label = "text-[15px] font-semibold text-ink";
const field =
  "w-full rounded-control border bg-bg px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const chipCls = (on: boolean) =>
  `inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
  }`;
const dotDate = (iso: string) => iso.replaceAll("-", ".");
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

/** 사진 한 장 — file 이 있으면 새로 고른 사진(저장할 때 올림), 없으면 이미 올려 둔 사진 */
type Img = { key: string; url: string; w: number; h: number; file?: File };
let imgSeq = 0;

/** 고른 파일의 원본 크기를 읽어요 — 이미지로 못 읽으면 null */
function loadImg(file: File): Promise<Img | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => resolve({ key: `new-${++imgSeq}`, url, w: im.naturalWidth, h: im.naturalHeight, file });
    im.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    im.src = url;
  });
}
const sizeText = (b: number) => (b >= 1024 * 1024 ? (b / 1024 / 1024).toFixed(1) + "MB" : Math.round(b / 1024) + "KB");

/** managed = 운영자가 미가입 클랜 글을 대신 올림 (lftall-api #112) — 원문 링크 · 허락 메모 칸, 저장은 관리자 API 로 */
export function RecruitForm({
  clan,
  initial,
  recruitId,
  managed,
}: {
  clan: RecruitClanBrief;
  initial?: RecruitFormValues;
  recruitId?: string;
  managed?: { extra: ManagedRecruitExtra };
}) {
  const router = useLocaleRouter();
  const t = useTranslations("recruitForm");
  const L = useLabel();
  const [extra, setExtra] = useState<ManagedRecruitExtra>(() => managed?.extra ?? { sourceUrl: "", permissionNote: "" });
  const [extraErr, setExtraErr] = useState<Partial<Record<keyof ManagedRecruitExtra, string>>>({});
  const extraRef = useRef<HTMLElement>(null);
  const base = initial ?? RECRUIT_DEFAULTS;
  const [title, setTitle] = useState(base.title);
  const [extras, setExtras] = useState<string[]>(base.extraGames);
  const [extraInput, setExtraInput] = useState("");
  const [extraMsg, setExtraMsg] = useState("");
  const [acts, setActs] = useState<string[]>(base.activities);
  const [conds, setConds] = useState<RecruitCond[]>(base.conditions);
  const [body, setBody] = useState(base.body);
  const [close, setClose] = useState<RecruitClose>(base.close);
  // 사진 최대 5장 — 수정 화면이면 이미 올려 둔 사진부터. 첫 장 = 대표
  const [imgs, setImgs] = useState<Img[]>(() => base.images.map((m, i) => ({ key: `kept-${i}`, url: m.url, w: m.width, h: m.height })));
  const imgsRef = useRef(imgs);
  imgsRef.current = imgs;
  const [imgError, setImgError] = useState("");
  const [drag, setDrag] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"draft" | "posted" | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  // 미리보기 갱신 애니메이션 · 완료 안내 초기화
  const touch = () => {
    setDone(null);
    setTick((n) => n + 1);
  };
  // 화면을 떠나면 새로 고른 사진의 미리보기 주소를 풀어요
  useEffect(() => () => imgsRef.current.forEach((m) => m.file && URL.revokeObjectURL(m.url)), []);

  const titleOk = title.trim().length >= 4;
  const closesAt = recruitClosesAt(close);
  const dLeft = close === "ALWAYS" ? null : Number(close);
  const condText = RECRUIT_CONDS.filter(([v]) => conds.includes(v)).map(([, l]) => L(l)).join(" · ");
  const gameLine = [...clan.teams.map((tm) => L(tm.game)), ...extras].join(" · ");
  const actText = acts.map((a) => L(a)).join(" · ");
  const pvAnim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .25s cubic-bezier(0.4,0,0.2,1) both`;

  function addExtra() {
    const v = extraInput.trim();
    if (!v) return;
    if (extras.length >= EXTRA_GAMES_MAX) return setExtraMsg(t("extraMax", { max: EXTRA_GAMES_MAX }));
    const all = [...clan.teams.map((tm) => tm.game), ...extras].map((x) => x.toLowerCase());
    if (all.includes(v.toLowerCase())) return setExtraMsg(t("extraDup"));
    setExtras((xs) => [...xs, v]);
    setExtraInput("");
    setExtraMsg("");
    touch();
  }

  /** 여러 장 고르기 — 남은 칸(5장 - 지금 장수)까지만 넣고, 형식 · 크기가 안 맞는 파일은 빼요 */
  async function pickImages(list?: FileList | null) {
    setDrag(false);
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const room = RECRUIT_IMAGE_MAX_COUNT - imgs.length;
    let err = files.length > room ? t("tooMany", { max: RECRUIT_IMAGE_MAX_COUNT }) + (room > 0 ? t("tooManyFirst", { n: room }) : "") : "";
    const ok: File[] = [];
    for (const f of files.slice(0, Math.max(room, 0))) {
      if (!RECRUIT_IMAGE_TYPES.includes(f.type)) err = t("badType");
      else if (f.size > RECRUIT_IMAGE_MAX_MB * 1024 * 1024) err = t("tooBig", { mb: RECRUIT_IMAGE_MAX_MB });
      else ok.push(f);
    }
    const loaded = (await Promise.all(ok.map(loadImg))).filter((m): m is Img => !!m);
    if (loaded.length < ok.length) err = t("unreadable");
    setImgError(err);
    if (!loaded.length) return;
    setImgs((xs) => [...xs, ...loaded].slice(0, RECRUIT_IMAGE_MAX_COUNT));
    touch();
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    void pickImages(e.dataTransfer.files);
  };
  function removeImg(key: string) {
    const m = imgs.find((x) => x.key === key);
    if (m?.file) URL.revokeObjectURL(m.url);
    setImgs((xs) => xs.filter((x) => x.key !== key));
    setImgError("");
    touch();
  }
  /** 순서 바꾸기 — d = -1 앞으로, +1 뒤로 */
  function moveImg(i: number, d: -1 | 1) {
    setImgs((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const next = [...xs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    touch();
  }

  async function persist(status: "DRAFT" | "OPEN") {
    if (busy) return;
    if (status === "OPEN" && !titleOk) {
      setTried(true);
      setDone(null);
      const el = titleRef.current;
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 200, behavior: "smooth" });
      return;
    }
    if (managed) {
      const e: typeof extraErr = {};
      if (extra.sourceUrl.trim() && !isWebUrl(extra.sourceUrl)) e.sourceUrl = "원문 링크는 https:// 주소로 넣어 주세요";
      if (!extra.permissionNote.trim()) e.permissionNote = "허락받은 곳 · 날짜를 적어 주세요";
      setExtraErr(e);
      if (Object.keys(e).length) {
        setDone(null);
        const el = extraRef.current;
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 200, behavior: "smooth" });
        return;
      }
    }
    setBusy(true);
    setSaveError(null);
    try {
      const token = readSession()?.accessToken ?? null;
      // 새로 고른 사진만 올려요 (올린 순서 그대로). 이미 올려 둔 사진은 주소를 그대로 보내요
      const images: RecruitImage[] = [];
      const uploaded = new Map<string, string>();
      for (const m of imgs) {
        const url = m.file ? await uploadFile(token, m.file, "RECRUIT_IMAGE") : m.url;
        if (m.file) uploaded.set(m.key, url);
        images.push({ url, width: m.w, height: m.h });
      }
      const values: RecruitFormValues & { status: "DRAFT" | "OPEN"; closesAt: string | null } = {
        title: title.trim(),
        extraGames: extras,
        activities: acts,
        conditions: conds,
        body: body.trim(),
        close,
        closesAt,
        images,
        status,
      };
      if (managed) {
        const { recruitId: id } = await saveManagedRecruit(token, values, extra, recruitId ? { recruitId } : { clanId: clan.clanId });
        // 새 글을 임시저장하면 수정 화면으로 옮겨서 다음 저장이 같은 글을 고치게 해요
        if (!recruitId && status === "DRAFT") router.replace(`/admin/managed/recruits/${id}`);
      } else {
        await saveRecruit(token, clan.clanId, values, recruitId);
      }
      // 올린 사진은 "올려 둔 사진"으로 바꿔서 다음 저장 때 다시 올리지 않아요
      if (uploaded.size)
        setImgs((xs) =>
          xs.map((m) => {
            const url = uploaded.get(m.key);
            if (!url || !m.file) return m;
            URL.revokeObjectURL(m.url);
            return { key: m.key, url, w: m.w, h: m.h };
          })
        );
      setTried(false);
      setDone(status === "DRAFT" ? "draft" : "posted");
      if (status === "OPEN")
        setTimeout(() => router.push(managed ? "/admin/managed?tab=clans" : recruitId ? `/clans/recruit/${recruitId}` : "/clans/recruit"), 900);
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : t("saveErr"));
    } finally {
      setBusy(false);
    }
  }

  const imgFull = imgs.length >= RECRUIT_IMAGE_MAX_COUNT;

  return (
    <>
      <FormTitleBand>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="inline-flex rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">{managed ? "관리자 · 대신 올리기" : t("badge")}</span>
            <h1 className="mt-3 text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">
              {managed ? (recruitId ? "대신 올린 모집 글 수정" : "모집 글 대신 올리기") : recruitId ? t("titleEdit") : t("titleNew")}
            </h1>
            <p className="mt-1.5 text-[15px] text-dim">
              {managed
                ? "클랜이 올린 원문 내용 그대로 옮겨 주세요. 글에 \"가입하러 가기\" 버튼이 붙어요."
                : t("desc")}
            </p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-hair px-3 py-2 text-[13px] text-dim" style={GLASS_BG}>
            {t.rich("clan", { tag: clan.tag, name: clan.name, b: (c) => <strong className="text-ink">{c}</strong> })}
          </span>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-24 pt-7 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-8 min-[1100px]:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <section className={card}>
              <h2 className={h2}>{t("basic")}</h2>
              <div ref={titleRef}>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline">
                    <span className={label}>{t("title")}</span>
                    <span className="tabular ml-auto text-[13px] text-dim">{title.length} / 40</span>
                  </span>
                  <input
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value.slice(0, 40));
                      setDone(null);
                    }}
                    placeholder={t("titlePh", { name: clan.name })}
                    className={`${field} h-11 ${tried && !titleOk ? "border-danger" : "border-hair"}`}
                  />
                </label>
                {tried && !titleOk && <p className="mt-1.5 text-[13px] font-semibold text-danger">{t("titleErr")}</p>}
              </div>

              <div>
                <span className={`${label} mb-2 block`}>{t("games")}</span>
                <div className="flex flex-wrap gap-2">
                  {clan.teams.map((tm) => (
                    <span key={tm.game} className="inline-flex items-center gap-2 rounded-control border border-hair bg-bg py-1.5 pl-1.5 pr-3">
                      <span className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={{ backgroundImage: `url(${tm.logo})` }} />
                      <span className="text-[15px] font-bold text-ink">{L(tm.game)}</span>
                      <span className="tabular text-[13px] text-dim">
                        {L(tm.server)}
                        {tm.league ? ` · ${L(tm.league)}` : ""}
                      </span>
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-[13px] text-dim">{t("gamesHint")}</p>
              </div>

              <div>
                <span className="mb-2 flex items-baseline">
                  <span className={label}>{t("extra")}</span>
                  <span className="ml-2 text-[13px] text-dim">{t("extraHint", { max: EXTRA_GAMES_MAX })}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={extraInput}
                    onChange={(e) => {
                      setExtraInput(e.target.value.slice(0, 20));
                      setExtraMsg("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addExtra();
                      }
                    }}
                    placeholder={t("extraPh")}
                    className={`${field} h-10 min-w-0 flex-[1_1_240px] border-hair`}
                  />
                  <button
                    type="button"
                    onClick={addExtra}
                    disabled={!extraInput.trim() || extras.length >= EXTRA_GAMES_MAX}
                    className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:opacity-50"
                  >
                    {t("add")}
                  </button>
                </div>
                {extras.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {extras.map((x) => (
                      <span key={x} className="inline-flex h-8 items-center gap-1 rounded-control border border-hair bg-surface-2 pl-3 pr-1 text-[15px] font-semibold text-ink" style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}>
                        {x}
                        <button
                          type="button"
                          aria-label={t("removeX", { x })}
                          onClick={() => {
                            setExtras((xs) => xs.filter((y) => y !== x));
                            touch();
                          }}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[15px] text-dim hover:bg-danger-soft hover:text-danger"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {extraMsg && <p className="mt-1.5 text-[13px] font-semibold text-danger">{extraMsg}</p>}
              </div>
            </section>

            <section className={card}>
              <h2 className={h2}>{t("cond")}</h2>
              <div>
                <span className="mb-2 block">
                  <span className={label}>{t("acts")}</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {RECRUIT_ACTS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={acts.includes(a)}
                      onClick={() => {
                        setActs((xs) => toggle(xs, a));
                        touch();
                      }}
                      className={chipCls(acts.includes(a))}
                    >
                      {L(a)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-2.5">
                <span className={label}>{t("conds")}</span>
                {RECRUIT_CONDS.map(([v, l]) => {
                  const on = conds.includes(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      role="switch"
                      aria-checked={on}
                      onClick={() => {
                        setConds((xs) => toggle(xs, v));
                        touch();
                      }}
                      className="flex w-full items-center gap-2.5 text-left"
                    >
                      <span className={`relative block h-[22px] w-[38px] flex-none rounded-full transition-colors duration-200 ease-lfall ${on ? "bg-accent-fill" : "bg-[var(--border)]"}`}>
                        <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-[left] duration-200 ease-lfall ${on ? "left-[19px]" : "left-[3px]"}`} />
                      </span>
                      <span className="text-[15px] text-ink">{L(l)}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={card}>
              <h2 className={h2}>{t("intro")}</h2>
              <div>
                <span className="mb-2 flex items-baseline">
                  <span className={label}>{t("photos")}</span>
                  <span className="ml-2 text-[13px] text-dim">
                    {t("photosHint", { max: RECRUIT_IMAGE_MAX_COUNT, mb: RECRUIT_IMAGE_MAX_MB })}
                  </span>
                  <span className="tabular ml-auto pl-2 text-[13px] text-dim">
                    {imgs.length} / {RECRUIT_IMAGE_MAX_COUNT}
                  </span>
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept={RECRUIT_IMAGE_TYPES.join(",")}
                  className="hidden"
                  onChange={(e) => {
                    void pickImages(e.target.files);
                    e.target.value = "";
                  }}
                />
                {imgs.length > 0 && (
                  <ol className="mb-2 grid gap-2">
                    {imgs.map((m, i) => (
                      <li key={m.key} className="flex items-center gap-3 rounded-control border border-hair bg-bg p-2" style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.url} alt={t("photoAlt", { n: i + 1 })} className="block h-16 w-24 flex-none rounded-md border border-hair bg-surface object-contain" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
                            {t("nth", { n: i + 1 })}
                            {i === 0 && <span className="rounded-badge bg-accent-soft px-1.5 py-px text-[12px] font-extrabold text-accent">{t("cover")}</span>}
                          </div>
                          <div className="tabular truncate text-[13px] text-dim">
                            {m.file ? `${m.file.name} · ${m.w}×${m.h} · ${sizeText(m.file.size)}` : `${t("kept")}${m.w ? ` · ${m.w}×${m.h}` : ""}`}
                          </div>
                        </div>
                        <div className="flex flex-none items-center gap-1">
                          <button
                            type="button"
                            aria-label={t("up", { n: i + 1 })}
                            disabled={i === 0}
                            onClick={() => moveImg(i, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-hair bg-bg text-[15px] font-bold text-ink hover:border-accent-fill disabled:opacity-35"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={t("down", { n: i + 1 })}
                            disabled={i === imgs.length - 1}
                            onClick={() => moveImg(i, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-hair bg-bg text-[15px] font-bold text-ink hover:border-accent-fill disabled:opacity-35"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            aria-label={t("removeN", { n: i + 1 })}
                            onClick={() => removeImg(m.key)}
                            className="inline-flex h-8 items-center rounded-control border border-hair bg-bg px-2.5 text-[13px] font-bold text-dim hover:border-danger hover:text-danger"
                          >
                            {t("remove")}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                {!imgFull && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDrag(true);
                    }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={onDrop}
                    className={`grid w-full place-items-center content-center gap-1.5 rounded-control border border-dashed text-dim transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
                      imgs.length ? "min-h-[72px] p-4" : "min-h-[180px] p-6"
                    } ${drag ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg"}`}
                  >
                    <span className="text-[15px] font-bold text-ink">
                      {imgs.length ? t("more", { n: RECRUIT_IMAGE_MAX_COUNT - imgs.length }) : t("drop")}
                    </span>
                    {!imgs.length && <span className="text-[13px]">{t("dropHint")}</span>}
                  </button>
                )}
                {imgFull && <p className="text-[13px] text-dim">{t("full", { max: RECRUIT_IMAGE_MAX_COUNT })}</p>}
                {imgError && <p className="mt-1.5 text-[13px] font-semibold text-danger">{imgError}</p>}
              </div>

              {/* 글 편집기 (#111) — 1000자는 보이는 글자. 툴바 버튼이 있어 label 대신 div */}
              <div>
                <span className="mb-1.5 flex items-baseline">
                  <span className={label}>{t("body")}</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{richLength(body)} / 1000</span>
                </span>
                <RichTextEditor
                  value={body}
                  onChange={(html) => {
                    setBody(html);
                    setDone(null);
                  }}
                  maxLength={1000}
                  showCount={false}
                  minHeight={160}
                  placeholder={t("bodyPh")}
                />
              </div>

              <div>
                <span className={`${label} mb-2 block`}>{t("close")}</span>
                <div className="flex flex-wrap gap-1.5">
                  {RECRUIT_CLOSES.map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={close === v}
                      onClick={() => {
                        setClose(v);
                        touch();
                      }}
                      className={chipCls(close === v)}
                    >
                      {L(l)}
                    </button>
                  ))}
                </div>
                <p className="tabular mt-2 text-[13px] text-dim">
                  {closesAt
                    ? managed
                      ? `${dotDate(closesAt)} 자정에 자동으로 마감돼요 · 대신 올리기에서 언제든 먼저 마감할 수 있어요`
                      : t("closeAuto", { date: dotDate(closesAt) })
                    : t("closeNever")}
                </p>
              </div>
            </section>

            {managed && (
              <section ref={extraRef} className={card}>
                <div>
                  <h2 className={h2}>대신 올린 글</h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-dim">가입은 클랜 정보에 넣은 가입 링크로 받아요. 허락 메모는 관리자만 봐요.</p>
                </div>
                {(
                  [
                    { key: "sourceUrl", label: "원문 링크 (선택)", req: false, ph: "클랜이 올린 X · 디스코드 · 카페 글 주소 https://…" },
                    { key: "permissionNote", label: "허락 메모", req: true, ph: "예) 2026-10-22 카카오톡 오픈채팅에서 클랜장 허락" },
                  ] as const
                ).map((fld) => (
                  <label key={fld.key} className="block">
                    <span className={`${label} mb-1.5 block`}>
                      {fld.label} {fld.req && <span className="text-danger">*</span>}
                    </span>
                    <input
                      value={extra[fld.key]}
                      maxLength={500}
                      onChange={(e) => {
                        const val = e.target.value;
                        setExtra((x) => ({ ...x, [fld.key]: val }));
                        setExtraErr((x) => ({ ...x, [fld.key]: undefined }));
                        setDone(null);
                      }}
                      placeholder={fld.ph}
                      className={`${field} h-11 ${extraErr[fld.key] ? "border-danger" : "border-hair"}`}
                    />
                    {extraErr[fld.key] && <p className="mt-1.5 text-[13px] font-semibold text-danger">{extraErr[fld.key]}</p>}
                  </label>
                ))}
              </section>
            )}

            {saveError && (
              <section role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-4 text-[15px] font-semibold text-danger">
                {saveError}
              </section>
            )}
            {done && !saveError && (
              <section role="status" className="rounded-card border border-accent-fill bg-accent-soft px-5 py-4" style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}>
                <div className="text-[15px] font-extrabold text-accent">{done === "draft" ? t("drafted") : recruitId ? t("saved") : t("posted")}</div>
                <p className="mt-1 text-[13px] text-accent">
                  {managed
                    ? done === "draft"
                      ? "대신 올리기 → 클랜 탭에서 이어서 쓸 수 있어요."
                      : "대신 올리기로 이동해요."
                    : done === "draft"
                      ? t("draftNext")
                      : recruitId
                        ? t("toDetail")
                        : t("toList")}
                </p>
              </section>
            )}

            {/* 1100 미만(미리보기가 아래로 내려가는 폭): 저장 버튼을 화면 아래에 붙여 둡니다 */}
            <div className="flex flex-wrap items-center gap-2.5 max-[1099px]:sticky max-[1099px]:bottom-0 max-[1099px]:z-10 max-[1099px]:border-t max-[1099px]:border-hair max-[1099px]:bg-bg max-[1099px]:py-3 max-sm:-mx-4 max-sm:px-4 sm:max-[1099px]:-mx-6 sm:max-[1099px]:px-6">
              <button
                type="button"
                disabled={busy}
                onClick={() => void persist("DRAFT")}
                className="inline-flex h-[46px] items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2 disabled:opacity-45"
              >
                {t("draft")}
              </button>
              <button
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={() => void persist("OPEN")}
                className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
                style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
              >
                {busy ? t("posting") : recruitId ? t("save") : t("post")}
              </button>
              <span className="text-[13px] text-dim max-sm:hidden">{t("postHint")}</span>
              {managed && (
                <Link href="/admin/managed?tab=clans" className="ml-auto text-[13px] font-semibold text-dim">
                  대신 올리기로
                </Link>
              )}
            </div>
          </div>

          <aside className="grid min-w-0 grid-cols-1 gap-4 min-[1100px]:sticky min-[1100px]:top-[88px]">
            <div className="text-[13px] font-bold text-dim">{t("pvList")}</div>
            <div key={`row-${tick}`} className="flex items-center gap-3 rounded-card border border-hair bg-surface px-4 py-3" style={{ animation: pvAnim }}>
              <div className="min-w-0 flex-1">
                <div className="tabular truncate text-[13px] text-dim">
                  [{clan.tag}] {clan.name} · {gameLine}
                </div>
                <div className="mt-0.5 truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink">{title.trim() || t("pvTitle")}</div>
                <div className="tabular mt-1 truncate text-[13px] text-dim">{[actText, condText].filter(Boolean).join(" · ") || t("pvMeta")}</div>
              </div>
              <span
                className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${dLeft && dLeft <= 7 ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}
              >
                {dLeft ? `D-${dLeft}` : t("always")}
              </span>
            </div>

            <div className="text-[13px] font-bold text-dim">{t("pvDetail")}</div>
            <div key={`detail-${tick}`} className="grid gap-3.5 rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark" style={{ animation: pvAnim }}>
              <div className="text-[17px] font-extrabold tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{title.trim() || t("pvTitle")}</div>
              <dl className="tabular grid border-t border-hair">
                {(
                  [
                    [t("f.game"), clan.teams.map((tm) => L(tm.game)).join(" · ")],
                    ...(extras.length ? ([[t("f.extra"), extras.join(" · ")]] as const) : []),
                    [t("f.acts"), actText || "—"],
                    [t("f.conds"), condText || t("none")],
                    [t("f.close"), closesAt ? t("until", { date: dotDate(closesAt) }) : t("alwaysOpen")],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex gap-3 border-b border-hair py-2.5">
                    <dt className="w-[72px] flex-none text-[13px] text-dim">{k}</dt>
                    <dd className="min-w-0 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
              {isRichEmpty(body) ? (
                <p className="text-[15px] leading-[1.7] text-dim">{t("pvBody")}</p>
              ) : (
                <RichText text={body} className="text-[15px] leading-[1.7] text-ink" />
              )}
              <span className="inline-flex h-11 items-center justify-self-start rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink">
                {managed ? "가입하러 가기 ↗" : t("join")}
              </span>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
