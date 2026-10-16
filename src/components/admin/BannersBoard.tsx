"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, getAdminBanners, saveBannerSlot, uploadBannerImage, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import {
  AdminBanner,
  BANNER_SLOTS,
  BannerMap,
  bannerPeriod,
  bannerState,
  BannerSlotId,
  BannerState,
  hrefValid,
  scheduleNote,
  todayIso,
} from "@/lib/admin-banners";
import { DatePicker } from "@/components/ui/DatePicker";
import { Toggle } from "@/components/ui/Toggle";
import { Dialog, Toast } from "@/components/ui/Dialog";

const STATE_CLS: Record<BannerState | "새 배너", string> = {
  "노출 중": "bg-accent-soft text-accent",
  예약: "bg-surface-2 text-ink",
  종료: "bg-surface-2 text-dim",
  꺼짐: "bg-surface-2 text-dim",
  "새 배너": "bg-accent-soft text-accent",
};
const FIELDS: (keyof AdminBanner)[] = ["name", "imageUrl", "mobileImageUrl", "alt", "href", "newTab", "start", "end", "on"];

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const lbl = "mb-1.5 block text-[13px] font-semibold text-dim";
const field =
  "h-11 w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const iconBtn =
  "inline-flex h-[30px] w-[30px] items-center justify-center rounded-control border border-hair bg-bg text-[13px] font-extrabold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:cursor-default disabled:opacity-35 disabled:hover:border-hair";

let uid = 100;

export function BannersBoard({ initial }: { initial: BannerMap }) {
  const [banners, setBanners] = useState(initial);
  const [slotId, setSlotId] = useState<BannerSlotId>("hero");
  const [selId, setSelId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminBanner | null>(null);
  const [tried, setTried] = useState(false);
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();
  const fileRef = useRef<HTMLInputElement>(null);
  const mobileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 1200);
    m();
    window.addEventListener("resize", m);
    return () => {
      window.removeEventListener("resize", m);
      clearTimeout(toastT.current);
    };
  }, []);

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2000);
  };

  const slot = BANNER_SLOTS.find((x) => x.id === slotId)!;
  const list = banners[slotId];
  const item = list.find((b) => b.bannerId === selId) ?? list[0];
  const cur = item ? (draft && draft.bannerId === item.bannerId ? draft : item) : null;
  const isNew = !!cur?.isNew;
  const dirty = !!(cur && item && (isNew || FIELDS.some((k) => cur[k] !== item[k])));
  const patch = (p: Partial<AdminBanner>) => cur && setDraft({ ...cur, ...p });

  const orderOk = !cur || !cur.start || !cur.end || cur.start <= cur.end;
  const linkOk = !cur || hrefValid(cur.href);
  const imgOk = !!cur?.imageUrl;
  const valid = orderOk && linkOk && imgOk;
  const st: BannerState | "새 배너" = cur ? (isNew ? "새 배너" : bannerState(cur)) : "꺼짐";

  // 저장 안 한 새 배너는 다른 배너·슬롯으로 옮기면 버립니다
  const dropUnsaved = (m: BannerMap): BannerMap => ({ ...m, [slotId]: m[slotId].filter((b) => !b.isNew || b.bannerId === selId) });
  const select = (id: string | null) => {
    setBanners((m) => ({ ...m, [slotId]: m[slotId].filter((b) => !b.isNew || b.bannerId === id) }));
    setSelId(id);
    setDraft(null);
    setTried(false);
    setTick((t) => t + 1);
  };
  const switchSlot = (id: BannerSlotId) => {
    if (id === slotId) return;
    setBanners((m) => ({ ...m, [slotId]: m[slotId].filter((b) => !b.isNew) }));
    setSlotId(id);
    setSelId(null);
    setDraft(null);
    setTried(false);
    setTick((t) => t + 1);
  };

  // 순서는 바로 저장합니다 — PUT 으로 슬롯 전체를 보냅니다.
  // 서버 모드는 저장 뒤 슬롯을 다시 받아요: 새 배너("new-…")가 서버 아이디를 받고, updated 도 서버 시각으로 맞춰집니다.
  // keepAt = 저장 뒤 고를 배너의 자리 (새 배너는 아이디가 바뀌어 자리로 찾음)
  const persist = async (next: AdminBanner[], text?: string, keepAt?: number) => {
    setBusy(true);
    try {
      await saveBannerSlot(
        null,
        slotId,
        next.filter((b) => !b.isNew)
      );
      if (USE_MOCK) setBanners((m) => ({ ...m, [slotId]: next }));
      else {
        const fresh = await getAdminBanners(null).catch(() => null);
        if (fresh) {
          const unsaved = next.filter((b) => b.isNew);
          setBanners((m) => ({ ...m, [slotId]: [...fresh[slotId], ...unsaved] }));
          if (keepAt !== undefined && fresh[slotId][keepAt]) setSelId(fresh[slotId][keepAt].bannerId);
        } else setBanners((m) => ({ ...m, [slotId]: next }));
      }
      if (text) say(text);
      return true;
    } catch (e) {
      // BANNER_LIMIT · VALIDATION_FAILED 는 서버 문구를 그대로 보여 줘요
      say(e instanceof ApiError ? e.message : "저장하지 못했습니다. 잠시 후 다시 시도해 주세요");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const move = (id: string, d: -1 | 1) => {
    const arr = [...list];
    const i = arr.findIndex((b) => b.bannerId === id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    persist(arr);
  };

  const add = () => {
    if (list.length >= slot.limit) {
      say(`${slot.label}는 최대 ${slot.limit}개까지 등록할 수 있어요`);
      return;
    }
    if (list.some((b) => b.isNew)) return;
    const nb: AdminBanner = {
      bannerId: `new-${uid++}`, name: "새 배너", imageUrl: "", mobileImageUrl: "", alt: "", href: "", newTab: false,
      start: todayIso(), end: "", on: true, updated: "", isNew: true,
    };
    setBanners((m) => ({ ...dropUnsaved(m), [slotId]: [...m[slotId].filter((b) => !b.isNew), nb] }));
    setSelId(nb.bannerId);
    setDraft(nb);
    setTried(false);
    setTick((t) => t + 1);
  };

  // key = 어느 칸에 넣을지 (PC 이미지 · 모바일 이미지)
  const onFile = async (f: File | undefined, key: "imageUrl" | "mobileImageUrl" = "imageUrl") => {
    if (!f || !cur) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return say("JPG·PNG·WebP 이미지만 올릴 수 있어요");
    if (f.size > 2 * 1024 * 1024) return say("2MB 이하 이미지만 올릴 수 있어요");
    setUploading(true);
    try {
      const url = await uploadBannerImage(null, f);
      patch({ [key]: url });
    } catch (e) {
      say(e instanceof ApiError ? e.message : "업로드하지 못했습니다");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!cur || !dirty || busy) return;
    if (!valid) {
      setTried(true);
      return;
    }
    const saved: AdminBanner = { ...cur, isNew: false, name: cur.name.trim() || "이름 없음", updated: new Date().toISOString() };
    const next = list.map((b) => (b.bannerId === cur.bannerId ? saved : b));
    const at = next.findIndex((b) => b.bannerId === cur.bannerId);
    if (await persist(next, isNew ? "배너를 등록했습니다" : "배너를 저장했습니다", at)) {
      setDraft(null);
      setTried(false);
    }
  };
  const revert = () => {
    if (isNew && cur) {
      setBanners((m) => ({ ...m, [slotId]: m[slotId].filter((b) => b.bannerId !== cur.bannerId) }));
      setSelId(null);
      setTick((t) => t + 1);
    }
    setDraft(null);
    setTried(false);
  };
  const remove = async () => {
    if (!cur) return;
    const next = list.filter((b) => b.bannerId !== cur.bannerId);
    if (isNew) setBanners((m) => ({ ...m, [slotId]: next }));
    else if (!(await persist(next, "배너를 삭제했습니다"))) return;
    setDeleteOpen(false);
    setSelId(null);
    setDraft(null);
    setTick((t) => t + 1);
  };

  const slotIdx = BANNER_SLOTS.findIndex((x) => x.id === slotId);
  const counts = useMemo(
    () => Object.fromEntries(BANNER_SLOTS.map((x) => [x.id, [banners[x.id].filter((b) => !b.isNew && bannerState(b) === "노출 중").length, banners[x.id].length]])),
    [banners]
  ) as Record<BannerSlotId, [number, number]>;
  const full = list.length >= slot.limit;

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="flex flex-wrap items-center gap-3">
        {/* 640px 미만: 세 칸이 한 줄을 꽉 채움 */}
        <div className="relative grid grid-cols-3 rounded-control border border-hair bg-bg p-1 max-sm:w-full sm:grid-cols-[repeat(3,minmax(112px,1fr))]">
          <span
            aria-hidden
            className="absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-control bg-accent-soft transition-transform duration-[280ms] ease-lfall"
            style={{ transform: `translateX(${slotIdx * 100}%)` }}
          />
          {BANNER_SLOTS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={slotId === x.id}
              onClick={() => switchSlot(x.id)}
              className={`relative inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap px-1 text-[13px] font-semibold transition-colors duration-200 ease-lfall sm:gap-1.5 sm:px-2.5 sm:text-[15px] ${
                slotId === x.id ? "text-accent" : "text-dim"
              }`}
            >
              {x.label}
              <span className="tabular text-[13px] font-bold">
                {counts[x.id][0]}/{counts[x.id][1]}
              </span>
            </button>
          ))}
        </div>
        <span className="text-[13px] text-dim">
          {slot.note} · 최대 {slot.limit}개
        </span>
        <button
          type="button"
          onClick={add}
          className={`ml-auto inline-flex h-10 items-center gap-1.5 rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter,opacity] duration-200 ease-lfall hover:brightness-[.97] ${
            full ? "cursor-not-allowed opacity-45" : ""
          }`}
        >
          + 배너 추가
        </button>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[340px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
          <div className="flex items-baseline gap-2 px-0.5">
            <strong className="text-[15px] font-extrabold text-ink">노출 순서</strong>
            <span className="text-[13px] text-dim">위에서부터 차례로 돌아갑니다</span>
          </div>
          {list.map((b, i) => {
            const on = item?.bannerId === b.bannerId;
            const src = on && cur ? cur : b;
            const s2: BannerState | "새 배너" = b.isNew ? "새 배너" : bannerState(src);
            return (
              <div
                key={b.bannerId}
                className={`flex min-w-0 items-center gap-2 rounded-card border bg-bg p-2.5 transition-[border-color,box-shadow,opacity] duration-200 ease-lfall ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair"
                } ${s2 === "종료" || s2 === "꺼짐" ? "opacity-70" : ""}`}
              >
                <span className="tabular w-5 flex-none text-center text-[13px] font-extrabold text-dim">{i + 1}</span>
                <button type="button" onClick={() => !on && select(b.bannerId)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                  <span className="grid h-10 w-16 flex-none place-items-center rounded-md bg-surface-2">
                    <span
                      className={`block rounded-[3px] border ${src.imageUrl ? "border-transparent" : "border-dashed border-hair bg-bg"}`}
                      style={{
                        width: slot.thumb[0],
                        height: slot.thumb[1],
                        background: src.imageUrl ? "color-mix(in srgb, var(--accent-fill) 28%, var(--surface))" : undefined,
                      }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-ink">{src.name || "이름 없음"}</span>
                    <span className="tabular mt-0.5 block truncate text-[13px] text-dim">{bannerPeriod(src)}</span>
                  </span>
                </button>
                <span className={`flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${STATE_CLS[s2]}`}>{s2}</span>
                <div className="grid flex-none gap-1">
                  <button type="button" aria-label="위로" disabled={i === 0 || busy || !!b.isNew} onClick={() => move(b.bannerId, -1)} className={iconBtn}>
                    ▲
                  </button>
                  <button type="button" aria-label="아래로" disabled={i === list.length - 1 || busy || !!b.isNew} onClick={() => move(b.bannerId, 1)} className={iconBtn}>
                    ▼
                  </button>
                </div>
              </div>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">등록된 배너가 없어요</div>
              <p className="mt-1.5 text-[13px] text-dim">배너가 없으면 이 자리는 화면에서 숨겨집니다.</p>
            </div>
          )}
        </div>

        {cur && (
          <article
            key={`${cur.bannerId}-${tick}`}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-hair px-4 py-4 sm:px-6 sm:py-[18px]">
              <h2 className="min-w-0 truncate text-[22px] sm:text-[26px] font-extrabold tracking-[-0.03em] text-ink">{cur.name || "이름 없음"}</h2>
              <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${STATE_CLS[st]}`}>{st}</span>
              {dirty && <span className="rounded-badge border border-accent-fill px-2 py-0.5 text-[13px] font-bold text-accent">저장 안 된 변경</span>}
              <span className="tabular ml-auto min-w-0 truncate text-[13px] text-dim">{isNew ? "아직 저장 안 됨" : `마지막 수정 ${adminTime(cur.updated)}`}</span>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              <section>
                <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>미리보기</h3>
                  <span className="tabular text-[13px] text-dim">
                    {slot.ratio.replace(" / ", ":")} · {slot.size}
                  </span>
                </div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    onFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`relative w-full min-w-0 overflow-hidden rounded-card border transition-[border-color] duration-200 ease-lfall ${
                    tried && !imgOk ? "border-dashed border-danger" : cur.imageUrl ? "border-hair bg-surface-2" : "border-dashed border-hair bg-surface"
                  } ${slot.id === "hero" ? "max-w-[480px]" : ""}`}
                  style={{ aspectRatio: slot.ratio }}
                >
                  {cur.imageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cur.imageUrl} alt={cur.alt} className="absolute inset-0 h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="absolute right-2.5 top-2.5 inline-flex h-8 items-center rounded-control bg-[rgba(10,12,15,.62)] px-2.5 text-[13px] font-bold text-[#f1f3f5] transition-[background-color] duration-200 hover:bg-[rgba(10,12,15,.8)]"
                      >
                        {uploading ? "올리는 중…" : "이미지 교체"}
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => fileRef.current?.click()} className="absolute inset-0 grid w-full place-items-center p-4 text-center">
                      <span>
                        <span className="block text-[15px] font-bold text-ink">{uploading ? "올리는 중…" : "이미지를 끌어다 놓거나 눌러서 선택"}</span>
                        <span className="tabular mt-1 block text-[13px] text-dim">
                          {slot.size} · JPG·PNG·WebP · 2MB 이하
                        </span>
                      </span>
                    </button>
                  )}
                </div>
                {tried && !imgOk && <p className="mt-2 text-[13px] font-semibold text-danger">이미지를 넣어 주세요.</p>}
              </section>

              {slot.mobileSize && (
                <section>
                  <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                    <h3 className={h3}>모바일 이미지</h3>
                    <span className="tabular text-[13px] text-dim">3:1 · {slot.mobileSize} · 선택</span>
                  </div>
                  <input ref={mobileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0], "mobileImageUrl")} />
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      onFile(e.dataTransfer.files?.[0], "mobileImageUrl");
                    }}
                    className={`relative aspect-[3/1] w-full min-w-0 max-w-[420px] overflow-hidden rounded-card border transition-[border-color] duration-200 ease-lfall ${
                      cur.mobileImageUrl ? "border-hair bg-surface-2" : "border-dashed border-hair bg-surface"
                    }`}
                  >
                    {cur.mobileImageUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={cur.mobileImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                        <span className="absolute right-2.5 top-2.5 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => mobileRef.current?.click()}
                            className="inline-flex h-8 items-center rounded-control bg-[rgba(10,12,15,.62)] px-2.5 text-[13px] font-bold text-[#f1f3f5] transition-[background-color] duration-200 hover:bg-[rgba(10,12,15,.8)]"
                          >
                            {uploading ? "올리는 중…" : "교체"}
                          </button>
                          <button
                            type="button"
                            onClick={() => patch({ mobileImageUrl: "" })}
                            className="inline-flex h-8 items-center rounded-control bg-[rgba(10,12,15,.62)] px-2.5 text-[13px] font-bold text-[#f1f3f5] transition-[background-color] duration-200 hover:bg-[rgba(10,12,15,.8)]"
                          >
                            빼기
                          </button>
                        </span>
                      </>
                    ) : (
                      <button type="button" onClick={() => mobileRef.current?.click()} className="absolute inset-0 grid w-full place-items-center p-3 text-center">
                        <span>
                          <span className="block text-[15px] font-bold text-ink">{uploading ? "올리는 중…" : "모바일 이미지 선택"}</span>
                          <span className="mt-1 block text-[13px] text-dim">없으면 640px 미만에서 PC 이미지를 줄여서 보여 줘요</span>
                        </span>
                      </button>
                    )}
                  </div>
                </section>
              )}

              <section className="grid gap-3.5">
                <h3 className={h3}>내용</h3>
                <label className="block">
                  <span className={lbl}>관리용 이름</span>
                  <input value={cur.name} onChange={(e) => patch({ name: e.target.value })} placeholder="예) OWCS 시즌 3 키비주얼" className={field} />
                </label>
                <label className="block">
                  <span className={lbl}>대체 텍스트 (스크린리더·이미지 로드 실패 시)</span>
                  <input value={cur.alt} onChange={(e) => patch({ alt: e.target.value })} placeholder="예) OWCS Korea 2026 시즌 3 개막 — 10월 20일" className={field} />
                </label>
                <label className="block">
                  <span className={lbl}>연결 링크 (비우면 클릭 없음)</span>
                  <input type="url" value={cur.href} onChange={(e) => patch({ href: e.target.value })} placeholder="https:// 또는 /postings?game=…" className={field} />
                  {!linkOk && <span className="mt-1.5 block text-[13px] font-semibold text-danger">https:// 로 시작하는 주소나 / 로 시작하는 사이트 안 경로를 넣어 주세요.</span>}
                </label>
                <Toggle checked={cur.newTab} onChange={(v) => patch({ newTab: v })} label="새 탭에서 열기" hint="외부 링크에 권장" />
              </section>

              <section className="grid gap-3.5">
                <h3 className={h3}>노출</h3>
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
                  <div>
                    <span className={lbl}>시작일</span>
                    <DatePicker value={cur.start} onChange={(v) => patch({ start: v })} placeholder="즉시" />
                  </div>
                  <div>
                    <span className="mb-1.5 flex items-baseline gap-2">
                      <span className="text-[13px] font-semibold text-dim">종료일</span>
                      {cur.end && (
                        <button type="button" onClick={() => patch({ end: "" })} className="ml-auto text-[13px] font-semibold text-accent">
                          지우기 (계속 노출)
                        </button>
                      )}
                    </span>
                    <DatePicker value={cur.end} onChange={(v) => patch({ end: v })} placeholder="계속 노출" />
                  </div>
                </div>
                {!orderOk && <p className="text-[13px] font-semibold text-danger">종료일이 시작일보다 빠릅니다.</p>}
                <Toggle checked={cur.on} onChange={(v) => patch({ on: v })} label="노출 켜기" hint="끄면 기간과 관계없이 숨겨집니다" />
                <p className="tabular rounded-control bg-surface-2 px-3.5 py-2.5 text-[13px] text-ink">{scheduleNote(cur)}</p>
              </section>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
              <button type="button" onClick={() => setDeleteOpen(true)} className="inline-flex h-9 items-center px-1 text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall hover:text-danger">
                배너 삭제
              </button>
              <span className="flex-1" />
              {dirty && (
                <button type="button" onClick={revert} className={ghost}>
                  변경 취소
                </button>
              )}
              <button
                type="button"
                onClick={save}
                disabled={!dirty || busy}
                className="inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45 disabled:hover:brightness-100"
                style={primaryShadow}
              >
                {busy ? "저장 중…" : isNew ? "배너 등록" : "변경사항 저장"}
              </button>
            </div>
          </article>
        )}
      </div>

      {deleteOpen && cur && (
        <Dialog onClose={() => setDeleteOpen(false)} maxWidth={480} label="배너 삭제">
          <h2 className={h3}>배너를 삭제할까요?</h2>
          <p className="mt-2.5 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            <strong className="text-ink">{cur.name}</strong>이(가) 노출 순서에서 빠지고 이미지도 지워집니다. 잠시 내리려면 <strong className="text-ink">노출 끄기</strong>를 쓰세요.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90"
            >
              삭제
            </button>
            <button type="button" onClick={() => setDeleteOpen(false)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </main>
  );
}
