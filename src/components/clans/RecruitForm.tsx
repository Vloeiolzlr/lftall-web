"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
  RECRUIT_IMAGE_MAX_MB,
  RECRUIT_IMAGE_TYPES,
  RecruitClanBrief,
  RecruitClose,
  RecruitCond,
  RecruitFormValues,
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

type Img = { file: File; url: string; w: number; h: number };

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
  const router = useRouter();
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
  const [img, setImg] = useState<Img | null>(null);
  // 수정 화면 — 이미 올려 둔 이미지 (새로 고르기 전까지 유지, 지우면 빠짐)
  const [keptImage, setKeptImage] = useState(base.imageUrl ? { url: base.imageUrl, w: base.imageWidth ?? 0, h: base.imageHeight ?? 0 } : null);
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
    setTick((t) => t + 1);
  };
  useEffect(() => () => void (img && URL.revokeObjectURL(img.url)), [img]);

  const titleOk = title.trim().length >= 4;
  const closesAt = recruitClosesAt(close);
  const dLeft = close === "ALWAYS" ? null : Number(close);
  const condText = RECRUIT_CONDS.filter(([v]) => conds.includes(v)).map(([, l]) => l).join(" · ");
  const gameLine = [...clan.teams.map((t) => t.game), ...extras].join(" · ");
  const pvAnim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .25s cubic-bezier(0.4,0,0.2,1) both`;

  function addExtra() {
    const v = extraInput.trim();
    if (!v) return;
    if (extras.length >= EXTRA_GAMES_MAX) return setExtraMsg(`기타 게임은 ${EXTRA_GAMES_MAX}개까지 넣을 수 있어요.`);
    const all = [...clan.teams.map((t) => t.game), ...extras].map((x) => x.toLowerCase());
    if (all.includes(v.toLowerCase())) return setExtraMsg("이미 들어 있는 게임이에요.");
    setExtras((xs) => [...xs, v]);
    setExtraInput("");
    setExtraMsg("");
    touch();
  }

  function pickImage(file?: File | null) {
    setDrag(false);
    if (!file) return;
    if (!RECRUIT_IMAGE_TYPES.includes(file.type)) return setImgError("PNG · JPG · WEBP 이미지만 올릴 수 있어요.");
    if (file.size > RECRUIT_IMAGE_MAX_MB * 1024 * 1024) return setImgError(`${RECRUIT_IMAGE_MAX_MB}MB 이하 이미지만 올릴 수 있어요.`);
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      setImg({ file, url, w: im.naturalWidth, h: im.naturalHeight });
      setImgError("");
      touch();
    };
    im.src = url;
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    pickImage(e.dataTransfer.files?.[0]);
  };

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
      const imageUrl = img ? await uploadFile(token, img.file, "RECRUIT_IMAGE") : keptImage?.url;
      const values: RecruitFormValues & { status: "DRAFT" | "OPEN"; closesAt: string | null } = {
        title: title.trim(),
        extraGames: extras,
        activities: acts,
        conditions: conds,
        body: body.trim(),
        close,
        closesAt,
        imageUrl,
        imageWidth: img?.w ?? keptImage?.w,
        imageHeight: img?.h ?? keptImage?.h,
        status,
      };
      if (managed) {
        const { recruitId: id } = await saveManagedRecruit(token, values, extra, recruitId ? { recruitId } : { clanId: clan.clanId });
        // 새 글을 임시저장하면 수정 화면으로 옮겨서 다음 저장이 같은 글을 고치게 해요
        if (!recruitId && status === "DRAFT") router.replace(`/admin/managed/recruits/${id}`);
      } else {
        await saveRecruit(token, clan.clanId, values, recruitId);
      }
      setTried(false);
      setDone(status === "DRAFT" ? "draft" : "posted");
      if (status === "OPEN")
        setTimeout(() => router.push(managed ? "/admin/managed?tab=clans" : recruitId ? `/clans/recruit/${recruitId}` : "/clans/recruit"), 900);
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  }

  const imgMeta = img
    ? `${img.file.name} · ${img.w}×${img.h} · ${img.file.size >= 1024 * 1024 ? (img.file.size / 1024 / 1024).toFixed(1) + "MB" : Math.round(img.file.size / 1024) + "KB"}`
    : "";

  return (
    <>
      <FormTitleBand>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="inline-flex rounded-badge bg-accent-soft px-2.5 py-1 text-[13px] font-semibold text-accent">{managed ? "관리자 · 대신 올리기" : "클랜장 · 운영진"}</span>
            <h1 className="mt-3 text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">
              {managed ? (recruitId ? "대신 올린 모집 글 수정" : "모집 글 대신 올리기") : recruitId ? "클랜원 모집 글 수정" : "클랜원 모집 글 쓰기"}
            </h1>
            <p className="mt-1.5 text-[15px] text-dim">
              {managed
                ? "클랜이 올린 원문 내용 그대로 옮겨 주세요. 글에 \"운영자 등록\" 배지와 \"가입하러 가기\" 버튼이 붙어요."
                : "클랜 전체로 클랜원을 구해요. 활동 내용 · 분위기 · 조건을 적으면 클랜원 모집 목록에 올라가요."}
            </p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-hair px-3 py-2 text-[13px] text-dim" style={GLASS_BG}>
            작성 클랜 · <strong className="text-ink">[{clan.tag}] {clan.name}</strong>
          </span>
        </div>
      </FormTitleBand>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-24 pt-7 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-8 min-[1100px]:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <section className={card}>
              <h2 className={h2}>기본 정보</h2>
              <div ref={titleRef}>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline">
                    <span className={label}>제목</span>
                    <span className="tabular ml-auto text-[13px] text-dim">{title.length} / 40</span>
                  </span>
                  <input
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value.slice(0, 40));
                      setDone(null);
                    }}
                    placeholder={`예) ${clan.name}에서 함께할 클랜원 모집`}
                    className={`${field} h-11 ${tried && !titleOk ? "border-danger" : "border-hair"}`}
                  />
                </label>
                {tried && !titleOk && <p className="mt-1.5 text-[13px] font-semibold text-danger">제목을 4자 이상 입력해 주세요.</p>}
              </div>

              <div>
                <span className={`${label} mb-2 block`}>우리 클랜 게임</span>
                <div className="flex flex-wrap gap-2">
                  {clan.teams.map((t) => (
                    <span key={t.game} className="inline-flex items-center gap-2 rounded-control border border-hair bg-bg py-1.5 pl-1.5 pr-3">
                      <span className="block h-7 w-7 flex-none rounded-md border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={{ backgroundImage: `url(${t.logo})` }} />
                      <span className="text-[15px] font-bold text-ink">{t.game}</span>
                      <span className="tabular text-[13px] text-dim">
                        {t.server}
                        {t.league ? ` · ${t.league}` : ""}
                      </span>
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-[13px] text-dim">클랜에 등록된 게임 팀이 자동으로 표시돼요. 들어온 클랜원은 원하는 팀에 따로 합류해요.</p>
              </div>

              <div>
                <span className="mb-2 flex items-baseline">
                  <span className={label}>기타 게임</span>
                  <span className="ml-2 text-[13px] text-dim">선택 · 클랜대전 없이 같이 즐기는 게임 · 최대 {EXTRA_GAMES_MAX}개</span>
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
                    placeholder="예) 배틀그라운드, 메이플스토리"
                    className={`${field} h-10 min-w-0 flex-[1_1_240px] border-hair`}
                  />
                  <button
                    type="button"
                    onClick={addExtra}
                    disabled={!extraInput.trim() || extras.length >= EXTRA_GAMES_MAX}
                    className="inline-flex h-10 items-center rounded-control border border-hair bg-bg px-3.5 text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:opacity-50"
                  >
                    추가
                  </button>
                </div>
                {extras.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {extras.map((x) => (
                      <span key={x} className="inline-flex h-8 items-center gap-1 rounded-control border border-hair bg-surface-2 pl-3 pr-1 text-[15px] font-semibold text-ink" style={{ animation: "lf-in-a .2s cubic-bezier(0.4,0,0.2,1) both" }}>
                        {x}
                        <button
                          type="button"
                          aria-label={`${x} 빼기`}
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
              <h2 className={h2}>모집 조건</h2>
              <div>
                <span className="mb-2 block">
                  <span className={label}>활동 내용</span>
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
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-2.5">
                <span className={label}>가입 조건</span>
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
                      <span className="text-[15px] text-ink">{l}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={card}>
              <h2 className={h2}>소개 · 마감</h2>
              <div>
                <span className="mb-2 flex items-baseline">
                  <span className={label}>클랜 홍보 이미지</span>
                  <span className="ml-2 text-[13px] text-dim">선택 · 크기 자유 · 모집 글 상세에 원본 그대로 보여요 · {RECRUIT_IMAGE_MAX_MB}MB까지</span>
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept={RECRUIT_IMAGE_TYPES.join(",")}
                  className="hidden"
                  onChange={(e) => {
                    pickImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {!img && keptImage ? (
                  <div className="grid gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={keptImage.url} alt="클랜 홍보 이미지" className="block h-auto w-full rounded-control border border-hair bg-bg" />
                    <div className="tabular flex flex-wrap items-center gap-2 text-[13px] text-dim">
                      <span>올려 둔 이미지{keptImage.w ? ` · ${keptImage.w}×${keptImage.h}` : ""}</span>
                      <button type="button" onClick={() => fileRef.current?.click()} className="ml-auto inline-flex h-8 items-center rounded-control border border-hair bg-bg px-2.5 text-[13px] font-bold text-ink hover:border-accent-fill">
                        바꾸기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setKeptImage(null);
                          touch();
                        }}
                        className="inline-flex h-8 items-center rounded-control border border-hair bg-bg px-2.5 text-[13px] font-bold text-dim hover:border-danger hover:text-danger"
                      >
                        지우기
                      </button>
                    </div>
                  </div>
                ) : img ? (
                  <div className="grid gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="클랜 홍보 이미지" className="block h-auto w-full rounded-control border border-hair bg-bg" />
                    <div className="tabular flex flex-wrap items-center gap-2 text-[13px] text-dim">
                      <span className="min-w-0 truncate">{imgMeta}</span>
                      <button type="button" onClick={() => fileRef.current?.click()} className="ml-auto inline-flex h-8 items-center rounded-control border border-hair bg-bg px-2.5 text-[13px] font-bold text-ink hover:border-accent-fill">
                        바꾸기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImg(null);
                          touch();
                        }}
                        className="inline-flex h-8 items-center rounded-control border border-hair bg-bg px-2.5 text-[13px] font-bold text-dim hover:border-danger hover:text-danger"
                      >
                        지우기
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDrag(true);
                    }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={onDrop}
                    className={`grid min-h-[180px] w-full place-items-center content-center gap-1.5 rounded-control border border-dashed p-6 text-dim transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
                      drag ? "border-accent-fill bg-accent-soft" : "border-hair bg-bg"
                    }`}
                  >
                    <span className="text-[15px] font-bold text-ink">이미지를 끌어다 놓거나 눌러서 고르세요</span>
                    <span className="text-[13px]">PNG · JPG · WEBP — 모집 조건을 담은 세로 포스터도 잘리지 않아요</span>
                  </button>
                )}
                {imgError && <p className="mt-1.5 text-[13px] font-semibold text-danger">{imgError}</p>}
              </div>

              <label className="block">
                <span className="mb-1.5 flex items-baseline">
                  <span className={label}>클랜 소개</span>
                  <span className="tabular ml-auto text-[13px] text-dim">{body.length} / 600</span>
                </span>
                <textarea
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value.slice(0, 600));
                    setDone(null);
                  }}
                  rows={6}
                  placeholder="어떤 클랜인지, 내전 분위기, 목표, 바라는 클랜원 등을 적어 주세요."
                  className={`${field} block resize-y border-hair py-3 leading-[1.7]`}
                />
              </label>

              <div>
                <span className={`${label} mb-2 block`}>마감</span>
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
                      {l}
                    </button>
                  ))}
                </div>
                <p className="tabular mt-2 text-[13px] text-dim">
                  {closesAt
                    ? `${dotDate(closesAt)} 자정에 자동으로 마감돼요 · ${managed ? "대신 올리기" : "클랜 관리"}에서 언제든 먼저 마감할 수 있어요`
                    : "직접 마감할 때까지 계속 보여요"}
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
                <div className="text-[15px] font-extrabold text-accent">{done === "draft" ? "임시저장했어요" : recruitId ? "변경사항을 저장했어요" : "모집 글을 올렸어요"}</div>
                <p className="mt-1 text-[13px] text-accent">
                  {managed
                    ? done === "draft"
                      ? "대신 올리기 → 클랜 탭에서 이어서 쓸 수 있어요."
                      : "대신 올리기로 이동해요."
                    : done === "draft"
                      ? "클랜 관리 → 모집 글에서 이어서 쓸 수 있어요."
                      : recruitId
                        ? "모집 글 상세로 이동해요."
                        : "클랜원 모집 목록으로 이동해요. 가입 신청은 신청함으로 와요."}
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
                임시저장
              </button>
              <button
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={() => void persist("OPEN")}
                className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
                style={{ boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" }}
              >
                {busy ? "올리는 중…" : recruitId ? "변경사항 저장" : "모집 글 올리기"}
              </button>
              <span className="text-[13px] text-dim max-sm:hidden">올리면 클랜원 모집 목록 · 클랜 페이지에 바로 보여요</span>
              {managed && (
                <Link href="/admin/managed?tab=clans" className="ml-auto text-[13px] font-semibold text-dim">
                  대신 올리기로
                </Link>
              )}
            </div>
          </div>

          <aside className="grid min-w-0 grid-cols-1 gap-4 min-[1100px]:sticky min-[1100px]:top-[88px]">
            <div className="text-[13px] font-bold text-dim">미리보기 · 목록</div>
            <div key={`row-${tick}`} className="flex items-center gap-3 rounded-card border border-hair bg-surface px-4 py-3" style={{ animation: pvAnim }}>
              <div className="min-w-0 flex-1">
                <div className="tabular truncate text-[13px] text-dim">
                  [{clan.tag}] {clan.name} · {gameLine}
                </div>
                <div className="mt-0.5 truncate text-[17px] font-extrabold tracking-[-0.01em] text-ink">{title.trim() || "제목을 입력하면 여기에 보여요"}</div>
                <div className="tabular mt-1 truncate text-[13px] text-dim">{[acts.join(" · "), condText].filter(Boolean).join(" · ") || "활동 내용 · 조건을 고르면 보여요"}</div>
              </div>
              <span
                className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-extrabold ${dLeft && dLeft <= 7 ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink"}`}
              >
                {dLeft ? `D-${dLeft}` : "상시"}
              </span>
            </div>

            <div className="text-[13px] font-bold text-dim">미리보기 · 상세</div>
            <div key={`detail-${tick}`} className="grid gap-3.5 rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark" style={{ animation: pvAnim }}>
              <div className="text-[17px] font-extrabold tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{title.trim() || "제목을 입력하면 여기에 보여요"}</div>
              <dl className="tabular grid border-t border-hair">
                {(
                  [
                    ["게임", clan.teams.map((t) => t.game).join(" · ")],
                    ...(extras.length ? ([["기타 게임", extras.join(" · ")]] as const) : []),
                    ["내용", acts.join(" · ") || "—"],
                    ["조건", condText || "없음"],
                    ["마감", closesAt ? `${dotDate(closesAt)}까지` : "상시 모집"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex gap-3 border-b border-hair py-2.5">
                    <dt className="w-[72px] flex-none text-[13px] text-dim">{k}</dt>
                    <dd className="min-w-0 text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className={`whitespace-pre-line text-[15px] leading-[1.7] [overflow-wrap:anywhere] ${body.trim() ? "text-ink" : "text-dim"}`}>
                {body.trim() || "클랜 소개를 쓰면 여기에 보여요."}
              </p>
              <span className="inline-flex h-11 items-center justify-self-start rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink">
                {managed ? "가입하러 가기 ↗" : "가입 신청"}
              </span>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
