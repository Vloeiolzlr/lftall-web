"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, deleteNotice, endNotice, getAdminNotices, getNoticeReach, publishNotice, saveNoticeDraft, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import {
  AdminNotice,
  fmt,
  mockReach,
  NOTICE_AUDIENCES,
  NOTICE_FIELDS,
  NOTICE_KINDS,
  NOTICE_STATE,
  NoticeAudience,
  NoticeStatus,
  nowLocal,
  Reach,
  sendCounts,
} from "@/lib/admin-notices";
import { DateTimeField, timeValid } from "@/components/ui/DateTimeField";
import { Toggle } from "@/components/ui/Toggle";
import { Dialog, Toast } from "@/components/ui/Dialog";

const TABS: ["ALL" | NoticeStatus, string][] = [
  ["ALL", "전체"],
  ["PUBLISHED", "게시 중"],
  ["SCHEDULED", "예약"],
  ["DRAFT", "임시저장"],
  ["ENDED", "종료"],
];
const ORDER: Record<NoticeStatus, number> = { PUBLISHED: 0, SCHEDULED: 1, DRAFT: 2, ENDED: 3 };

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const lbl = "mb-1.5 block text-[13px] font-semibold text-dim";
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-default disabled:opacity-45 disabled:hover:brightness-100";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const quiet = "inline-flex h-9 items-center px-1 text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall hover:text-danger";
const chip = (on: boolean) =>
  `inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-surface text-ink"
  }`;

const nowIso = () => new Date().toISOString();
/** 서버 에러 코드 → 문구 (lftall-api #49). 상태가 바뀐 경우는 목록을 다시 읽어요 */
const NOTICE_ERRORS: Record<string, string> = {
  NOTICE_NOT_DRAFT: "게시 중이거나 예약된 공지는 임시저장할 수 없어요. 목록을 다시 불러왔습니다.",
  NOTICE_NOT_LIVE: "이미 내려간 공지예요. 목록을 다시 불러왔습니다.",
  NOTICE_LIVE: "게시 중이거나 예약된 공지는 먼저 내린 뒤 삭제할 수 있어요. 목록을 다시 불러왔습니다.",
  NOT_FOUND: "공지를 찾을 수 없어요. 목록을 다시 불러왔습니다.",
};
let uid = 10;

export function NoticesBoard({ initial }: { initial: AdminNotice[] }) {
  const [items, setItems] = useState(initial);
  const [tab, setTab] = useState<"ALL" | NoticeStatus>("ALL");
  const [selId, setSelId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminNotice | null>(null);
  const [tried, setTried] = useState(false);
  const [tick, setTick] = useState(0);
  const [wide, setWide] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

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

  // 받는 사람 수 — 받는 대상별로 한 번씩 서버에서 받아 둡니다 (목업은 mockReach)
  const [reach, setReach] = useState<Partial<Record<NoticeAudience, Reach>>>(USE_MOCK ? mockReach : {});

  const list = useMemo(
    () => items.filter((n) => tab === "ALL" || n.status === tab).sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.start || "9").localeCompare(a.start || "9")),
    [items, tab]
  );
  const item = list.find((n) => n.noticeId === selId) ?? list[0];
  const cur = item ? (draft && draft.noticeId === item.noticeId ? draft : item) : null;
  const isNew = !!cur?.isNew;
  const dirty = !!(cur && item && (isNew || NOTICE_FIELDS.some((k) => cur[k] !== item[k])));
  const patch = (p: Partial<AdminNotice>) => cur && setDraft({ ...cur, ...p });

  const now = nowLocal();
  const titleOk = !!cur?.title.trim();
  const datesOk = !!cur && timeValid(cur.start) && timeValid(cur.end);
  const orderOk = !cur || !cur.start || !cur.end || cur.start < cur.end;
  const future = !!cur?.start && cur.start > now;
  const sent = !!cur?.sent;
  const willSend = !!cur && !sent && (cur.mail || cur.dm);
  const audience = cur?.audience ?? "ALL";
  const needReach = !!cur && !cur.sent && (cur.mail || cur.dm);
  useEffect(() => {
    if (!needReach || reach[audience]) return;
    let alive = true;
    getNoticeReach(null, audience).then(
      (r) => alive && setReach((m) => ({ ...m, [audience]: r })),
      () => {}
    );
    return () => {
      alive = false;
    };
  }, [needReach, audience, reach]);
  const curReach = reach[audience];
  const counts = cur && curReach ? sendCounts(cur, curReach) : { mail: 0, dm: 0 };
  const sendSummary = !willSend
    ? sent
      ? "이미 발송함"
      : "보내지 않음"
    : !curReach
      ? "인원 확인 중…"
      : [counts.mail && `이메일 ${counts.mail.toLocaleString("ko-KR")}명`, counts.dm && `디스코드 DM ${counts.dm.toLocaleString("ko-KR")}명`].filter(Boolean).join(" · ");
  const kind = NOTICE_KINDS.find((k) => k.value === (cur?.kind ?? "UPDATE"))!;
  const canPublish = !!cur && (dirty || cur.status === "DRAFT" || cur.status === "ENDED");
  const live = cur?.status === "PUBLISHED" || cur?.status === "ENDED";
  const cta = !cur
    ? ""
    : live
      ? willSend
        ? "저장하고 알림 보내기"
        : "변경사항 저장"
      : future
        ? willSend
          ? "예약 게시 · 알림 예약"
          : "예약 게시"
        : willSend
          ? "게시하고 알림 보내기"
          : "지금 게시";

  const select = (id: string) => {
    setItems((xs) => xs.filter((n) => !n.isNew || n.noticeId === id));
    setSelId(id);
    setDraft(null);
    setTried(false);
    setTick((t) => t + 1);
  };
  const switchTab = (v: "ALL" | NoticeStatus) => {
    if (v === tab) return;
    setItems((xs) => xs.filter((n) => !n.isNew));
    setTab(v);
    setSelId(null);
    setDraft(null);
    setTried(false);
    setTick((t) => t + 1);
  };
  const add = () => {
    const existing = items.find((n) => n.isNew);
    if (existing) {
      setTab("ALL");
      setSelId(existing.noticeId);
      return;
    }
    const nn: AdminNotice = {
      noticeId: `new-${uid++}`, kind: "UPDATE", title: "", body: "", pinned: false, start: "", end: "",
      status: "DRAFT", mail: false, dm: false, audience: "ALL", updated: "", isNew: true,
    };
    setItems((xs) => [nn, ...xs]);
    setTab("ALL");
    setSelId(nn.noticeId);
    setDraft(nn);
    setTried(false);
    setTick((t) => t + 1);
  };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      // 시각 · 기간이 맞지 않는 400 VALIDATION_FAILED 는 서버 문구를 그대로 보여 줘요
      say(NOTICE_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요"));
      if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        await getNoticeList();
        setConfirmOpen(false);
        setSelId(null);
        setDraft(null);
        setTick((t) => t + 1);
      }
    } finally {
      setBusy(false);
    }
  };
  // 서버 모드는 목록을 다시 받아요 (새 공지 아이디 · 상태 · 발송 시각 · 상단 띠 해제를 서버 값으로)
  const getNoticeList = () => getAdminNotices(null).then(setItems, () => {});
  const replace = async (n: AdminNotice, oldId = n.noticeId) => {
    const local = (xs: AdminNotice[]) => xs.map((x) => (x.noticeId === oldId ? n : x));
    if (USE_MOCK) setItems(local);
    else await getAdminNotices(null).then(setItems, () => setItems(local));
    setSelId(n.noticeId);
    setDraft(null);
    setTried(false);
  };

  const onDraft = () =>
    cur &&
    run(async () => {
      const saved = { ...cur, isNew: false, status: "DRAFT" as const, updated: nowIso() };
      const res = await saveNoticeDraft(null, saved);
      await replace({ ...saved, noticeId: res.noticeId }, cur.noticeId);
      say("임시저장했습니다");
    });
  const onPublishClick = () => {
    if (!canPublish) return;
    if (!titleOk || !datesOk || !orderOk) {
      setTried(true);
      return;
    }
    setConfirmOpen(true);
  };
  const onPublish = () =>
    cur &&
    run(async () => {
      const status: NoticeStatus = future ? "SCHEDULED" : cur.end && cur.end <= now ? "ENDED" : "PUBLISHED";
      const res = await publishNotice(null, { ...cur, isNew: false }, willSend);
      await replace(
        {
          ...cur,
          noticeId: res.noticeId,
          isNew: false,
          status,
          start: cur.start || now,
          sent: willSend ? nowIso() : cur.sent,
          updated: nowIso(),
        },
        cur.noticeId
      );
      setTab("ALL");
      setTick((t) => t + 1);
      setConfirmOpen(false);
      say(future ? "공지를 예약했습니다" : willSend ? "공지를 게시하고 알림을 보냈습니다" : "공지를 게시했습니다");
    });
  const onEnd = () =>
    cur &&
    run(async () => {
      await endNotice(null, cur.noticeId);
      await replace({ ...cur, status: "ENDED", end: now, pinned: false, updated: nowIso() });
      setTick((t) => t + 1);
      say("게시를 내렸습니다");
    });
  const onDelete = () =>
    cur &&
    run(async () => {
      if (!isNew) await deleteNotice(null, cur.noticeId);
      setItems((xs) => xs.filter((n) => n.noticeId !== cur.noticeId));
      setSelId(null);
      setDraft(null);
      setTick((t) => t + 1);
      say("공지를 삭제했습니다");
    });

  const st: [string, string] = cur ? (isNew ? ["새 공지", "bg-accent-soft text-accent"] : NOTICE_STATE[cur.status]) : ["", ""];

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map(([v, label]) => {
            const on = tab === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => switchTab(v)}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{items.filter((n) => v === "ALL" || n.status === v).length}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={add}
          className="ml-auto inline-flex h-10 items-center rounded-control border border-accent-fill bg-accent-soft px-3.5 text-[15px] font-bold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
        >
          + 새 공지
        </button>
      </div>

      <div className={`grid items-start gap-4 ${wide ? "grid-cols-[340px_minmax(0,1fr)]" : "grid-cols-1"}`}>
        <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
          {list.map((n) => {
            const on = item?.noticeId === n.noticeId;
            const src = on && cur ? cur : n;
            const k = NOTICE_KINDS.find((x) => x.value === src.kind)!;
            const s2: [string, string] = n.isNew ? ["새 공지", "bg-accent-soft text-accent"] : NOTICE_STATE[n.status];
            return (
              <button
                key={n.noticeId}
                type="button"
                onClick={() => !on && select(n.noticeId)}
                className={`grid min-w-0 gap-1.5 rounded-card border bg-bg px-3.5 py-[13px] text-left transition-[border-color,box-shadow] duration-200 ease-lfall ${
                  on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair hover:border-accent-fill"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-bold ${k.cls}`}>{k.label}</span>
                  {src.pinned && n.status !== "ENDED" && <span className="flex-none text-[13px] font-bold text-accent">상단 띠</span>}
                  <span className={`ml-auto flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${s2[1]}`}>{s2[0]}</span>
                </span>
                <span className="min-w-0 truncate text-[15px] font-bold text-ink">{src.title || "제목 없음"}</span>
                <span className="tabular min-w-0 truncate text-[13px] text-dim">
                  {n.status === "DRAFT"
                    ? `마지막 저장 ${adminTime(n.updated)}`
                    : `${fmt(src.start) || "즉시"} → ${fmt(src.end) || "계속"}${n.sent ? " · 알림 발송" : ""}`}
                </span>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
              <div className="text-[15px] font-bold text-ink">공지가 없어요</div>
              <p className="mt-1.5 text-[13px] text-dim">+ 새 공지로 작성해 보세요.</p>
            </div>
          )}
        </div>

        {cur && (
          <article
            key={`${cur.noticeId}-${tick}`}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
            style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-hair px-4 py-4 sm:px-6 sm:py-[18px]">
              <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${st[1]}`}>{st[0]}</span>
              {dirty && <span className="rounded-badge border border-accent-fill px-2 py-0.5 text-[13px] font-bold text-accent">저장 안 된 변경</span>}
              <span className="tabular ml-auto min-w-0 truncate text-[13px] text-dim">{isNew ? "아직 저장 안 됨" : `마지막 수정 ${adminTime(cur.updated)}`}</span>
            </div>

            <div className="grid grid-cols-1 gap-[22px] px-4 py-5 sm:px-6 sm:py-[22px]">
              <section className="grid grid-cols-1 gap-3.5">
                <div>
                  <span className={lbl}>종류</span>
                  <div className="flex flex-wrap gap-1.5">
                    {NOTICE_KINDS.map((k) => (
                      <button key={k.value} type="button" aria-pressed={cur.kind === k.value} onClick={() => patch({ kind: k.value })} className={chip(cur.kind === k.value)}>
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[13px] font-semibold text-dim">제목</span>
                    <span className="tabular ml-auto text-[13px] text-dim">{cur.title.length} / 60</span>
                  </span>
                  <input value={cur.title} maxLength={60} onChange={(e) => patch({ title: e.target.value.slice(0, 60) })} placeholder="예) 10월 8일(수) 새벽 2시~4시 서버 점검" className={`${field} h-11`} />
                  {tried && !titleOk && <span className="mt-1.5 block text-[13px] font-semibold text-danger">제목을 입력해 주세요.</span>}
                </label>
                <label className="block">
                  <span className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[13px] font-semibold text-dim">본문</span>
                    <span className="tabular ml-auto text-[13px] text-dim">{cur.body.length} / 2000</span>
                  </span>
                  <textarea
                    value={cur.body}
                    rows={7}
                    maxLength={2000}
                    onChange={(e) => patch({ body: e.target.value.slice(0, 2000) })}
                    placeholder="공지 목록과 알림 본문에 그대로 쓰입니다."
                    className={`${field} block resize-y py-3 leading-[1.7]`}
                  />
                </label>
              </section>

              <section className="grid grid-cols-1 gap-3.5">
                <h3 className={h3}>노출</h3>
                <Toggle checked={cur.pinned} onChange={(v) => patch({ pinned: v })} label="사이트 상단 띠에 띄우기" hint="모든 페이지 헤더 위 한 줄" />
                {cur.pinned && (
                  <div className="grid gap-1.5">
                    <span className="text-[13px] font-semibold text-dim">상단 띠 미리보기</span>
                    <div
                      className="flex min-w-0 items-center gap-2.5 rounded-control border border-hair px-3.5 py-2.5"
                      style={{ background: `color-mix(in srgb, var(${cur.kind === "MAINT" ? "--danger" : "--accent-fill"}) 8%, var(--bg))` }}
                    >
                      <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-extrabold ${kind.cls}`}>{kind.label}</span>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{cur.title || "제목을 입력하면 여기에 보입니다"}</span>
                      <span className="flex-none text-[13px] font-bold text-accent">자세히 →</span>
                      <span aria-hidden className="flex-none text-[15px] text-dim">
                        ×
                      </span>
                    </div>
                    <span className="text-[13px] text-dim">상단 띠는 한 번에 하나만 뜹니다. 여러 개면 가장 최근 게시가 우선이고, 사용자가 닫으면 다시 뜨지 않습니다.</span>
                  </div>
                )}
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
                  <div>
                    <span className={lbl}>게시 시작</span>
                    <DateTimeField value={cur.start} onChange={(v) => patch({ start: v })} placeholder="지금" />
                  </div>
                  <div>
                    <span className="mb-1.5 flex items-baseline gap-2">
                      <span className="text-[13px] font-semibold text-dim">게시 종료</span>
                      {cur.end && (
                        <button type="button" onClick={() => patch({ end: "" })} className="ml-auto text-[13px] font-semibold text-accent">
                          지우기 (계속)
                        </button>
                      )}
                    </span>
                    <DateTimeField value={cur.end} onChange={(v) => patch({ end: v })} placeholder="계속" defaultTime="00:00" />
                  </div>
                </div>
                {(!datesOk || !orderOk) && (
                  <p className="text-[13px] font-semibold text-danger">{!datesOk ? "시각은 09:00 형식으로 넣어 주세요." : "게시 종료가 시작보다 빠릅니다."}</p>
                )}
              </section>

              <section className="grid grid-cols-1 gap-3.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className={h3}>알림 보내기</h3>
                  <span className="text-[13px] text-dim">게시할 때 한 번 발송되고, 보낸 뒤에는 취소할 수 없습니다</span>
                </div>
                {sent ? (
                  <div className="tabular flex flex-wrap items-center gap-2 rounded-control bg-accent-soft px-3.5 py-2.5 text-[13px] text-ink">
                    <strong className="font-extrabold text-accent">{cur.sent && cur.sent > nowIso() ? "발송 예약" : "발송 완료"}</strong>
                    <span>{adminTime(cur.sent)} · 알림은 한 번만 보낼 수 있어요</span>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    <div className="grid gap-2.5">
                      <Toggle checked={cur.mail} onChange={(v) => patch({ mail: v })} label="이메일" />
                      <Toggle checked={cur.dm} onChange={(v) => patch({ dm: v })} label="디스코드 DM" hint="디스코드를 연결한 회원만" />
                    </div>
                    {(cur.mail || cur.dm) && (
                      <div>
                        <span className={lbl}>받는 사람</span>
                        <div className="flex flex-wrap gap-1.5">
                          {NOTICE_AUDIENCES.map(([v, label]) => (
                            <button key={v} type="button" aria-pressed={cur.audience === v} onClick={() => patch({ audience: v })} className={chip(cur.audience === v)}>
                              {label}
                            </button>
                          ))}
                        </div>
                        <p className="tabular mt-2 text-[13px] text-ink">
                          받는 사람 · {sendSummary}
                          {cur.kind === "EVENT" ? " (광고 수신 동의자만)" : ""}
                        </p>
                      </div>
                    )}
                    {cur.kind === "EVENT" && (cur.mail || cur.dm) && (
                      <p className="rounded-control bg-surface-2 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
                        이벤트 공지는 <strong>광고성 정보 수신에 동의한 회원</strong>에게만 보내고, 제목 앞에 &ldquo;(광고)&rdquo;가 자동으로 붙습니다.
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3 sm:px-6 sm:py-3.5">
              {!isNew && (cur.status === "PUBLISHED" || cur.status === "SCHEDULED") && (
                <button type="button" onClick={onEnd} className={quiet}>
                  게시 내리기
                </button>
              )}
              {(cur.status === "DRAFT" || cur.status === "ENDED") && (
                <button type="button" onClick={onDelete} className={quiet}>
                  삭제
                </button>
              )}
              <span className="flex-1" />
              {(cur.status === "DRAFT" || isNew) && (
                <button type="button" onClick={onDraft} className={ghost}>
                  임시저장
                </button>
              )}
              <button type="button" disabled={!canPublish || busy} onClick={onPublishClick} className={primary} style={primaryShadow}>
                {cta}
              </button>
            </div>
          </article>
        )}
      </div>

      {confirmOpen && cur && (
        <Dialog onClose={() => setConfirmOpen(false)} maxWidth={500} label="게시 확인">
          <h2 className={h3}>{future ? "예약 게시할까요?" : cur.status === "PUBLISHED" ? "변경사항을 저장할까요?" : "지금 게시할까요?"}</h2>
          <div className="mt-3.5 grid gap-2 rounded-control border border-hair bg-surface p-3.5">
            {(
              [
                ["공지", cur.title],
                ["게시", `${fmt(cur.start) || `지금 (${fmt(now)})`} → ${fmt(cur.end) || "계속"}${cur.pinned ? " · 상단 띠" : ""}`],
                ["알림", sendSummary],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex gap-3 text-[15px]">
                <span className="w-[72px] flex-none text-[13px] text-dim">{k}</span>
                <span className={`tabular min-w-0 text-ink [overflow-wrap:anywhere] ${k === "공지" ? "font-bold" : ""}`}>{v}</span>
              </div>
            ))}
          </div>
          {willSend && <p className="mt-3 text-[13px] font-semibold leading-relaxed text-danger">알림은 보낸 뒤 취소하거나 고칠 수 없습니다. 제목과 본문을 다시 확인하세요.</p>}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={onPublish} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : cta}
            </button>
            <button type="button" onClick={() => setConfirmOpen(false)} className={ghost}>
              다시 확인
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </main>
  );
}
