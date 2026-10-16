"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { acceptInboxItem, ApiError, cancelInboxItem, declineInboxItem } from "@/lib/api";
import { INBOX_KIND, INBOX_STATUS, inboxAt, InboxBox, inboxFacts, InboxFact, InboxItem, InboxKind, inboxNote, InboxStatus, targetMeta, whoMeta } from "@/lib/inbox";
import { Toast } from "@/components/ui/Dialog";
import { setCount } from "@/lib/counts";

const EASE = "cubic-bezier(0.4,0,0.2,1)";
const ORDER: Record<InboxStatus, number> = { PENDING: 0, ACCEPTED: 1, DECLINED: 2, CLOSED: 2, CANCELED: 2 };
const KINDS: ["ALL" | InboxKind, string][] = [
  ["ALL", "전체"],
  ["MATCH", "대전"],
  ["MERC", "용병"],
  ["OFFER", "용병 제안"],
  ["JOIN", "가입"],
];
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const outlineBtn =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-danger hover:text-danger disabled:opacity-45";

/** 아바타 — 클랜은 태그, 선수는 첫 글자. 4글자 태그도 넘치지 않게 크기를 줄입니다 */
function Avatar({ x, size }: { x: InboxItem; size: "sm" | "lg" }) {
  const t = x.tag ?? x.who.slice(0, 1).toUpperCase();
  const fs = size === "lg" ? (t.length >= 4 ? 15 : 17) : t.length >= 4 ? 10 : t.length === 3 ? 11 : 13;
  return (
    <span
      className={`flex flex-none items-center justify-center overflow-hidden border border-hair bg-surface font-black tracking-[-0.02em] text-accent ${
        size === "lg" ? "h-14 w-14" : "h-8 w-8"
      } ${x.tag ? (size === "lg" ? "rounded-card" : "rounded-control") : "rounded-full"}`}
      style={{ fontSize: fs }}
    >
      {t}
    </span>
  );
}

export function InboxBoard({ initial, initialId }: { initial: InboxItem[]; initialId?: string }) {
  const start = initial.find((x) => x.id === initialId);
  const [items, setItems] = useState(initial);
  // 사이드바 · 헤더 배지에 지금 대기 건수를 알립니다
  useEffect(() => setCount("inbox", items.filter((x) => x.box === "received" && x.status === "PENDING").length), [items]);
  const [box, setBox] = useState<InboxBox>(start?.box ?? "received");
  const [kind, setKind] = useState<"ALL" | InboxKind>("ALL");
  const [selId, setSelId] = useState<string | null>(start?.id ?? null);
  const [tick, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const m = () => setWide(window.innerWidth >= 1100);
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
    toastT.current = setTimeout(() => setToast(null), 2600);
  };

  const inBox = items.filter((x) => x.box === box);
  const list = useMemo(
    () => inBox.filter((x) => kind === "ALL" || x.kind === kind).sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.at.localeCompare(a.at)),
    [inBox, kind]
  );
  const sel = list.find((x) => x.id === selId) ?? list[0];
  const anim = `${tick % 2 ? "lf-in-b" : "lf-in-a"} .3s ${EASE} both`;
  const bump = () => {
    setTick((t) => t + 1);
    setCopied(false);
  };

  const run = (fn: () => Promise<void>, status: InboxStatus, text: string) => async () => {
    if (!sel || busy) return;
    setBusy(true);
    try {
      await fn();
      setItems((xs) => xs.map((x) => (x.id === sel.id ? { ...x, status, unread: false } : x)));
      bump();
      say(text);
    } catch (e) {
      // 서버 문구 그대로 (리그가 달라짐 · 이미 처리된 신청 등)
      say(e instanceof ApiError && e.message ? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  };

  let detail = null;
  if (sel) {
    const k = INBOX_KIND[sel.kind];
    const st = INBOX_STATUS[sel.status];
    const recv = sel.box === "received";
    const pend = sel.status === "PENDING";
    // 받은 신청: 신청자 디스코드는 처음부터 보여요 · 보낸 신청: 상대가 수락해야 보여요
    const early = recv && pend && !!sel.discord;
    const revealed = (sel.status === "ACCEPTED" && !!sel.discord) || early;
    const facts: InboxFact[] = [...inboxFacts(sel), ...(!recv && pend ? ([["내 디스코드", "상대에게 보여요", "accent"]] as InboxFact[]) : [])];
    const warn = inboxNote(sel);
    const note =
      sel.status === "PENDING"
        ? recv
          ? warn
          : "상대가 내 디스코드로 먼저 연락할 수 있어요. 상대 디스코드는 수락하면 보여요 · 취소하면 내 디스코드는 다시 가려져요."
        : sel.status === "DECLINED"
          ? recv
            ? "거절했어요. 상대에게는 '마감됨'으로만 보여요."
            : ""
          : sel.status === "CLOSED"
            ? "상대가 글을 마감했어요. 다른 신청으로 진행됐을 수 있어요."
            : sel.status === "CANCELED"
              ? "신청을 취소했어요."
              : "";
    detail = (
      <article
        key={`${sel.id}-${tick}`}
        id="inbox-detail"
        className="grid min-w-0 scroll-mt-20 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark"
        style={{ animation: anim }}
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-hair px-4 py-4 sm:px-6">
          <span className={`rounded-badge px-[9px] py-0.5 text-[13px] font-extrabold ${k.cls}`}>{k.label}</span>
          <span className={`rounded-badge px-[9px] py-0.5 text-[13px] font-bold ${st.cls}`}>{st.label}</span>
          <span className="tabular ml-auto text-[13px] text-dim">
            {recv ? "받은 시각" : "보낸 시각"} {inboxAt(sel.at)}
          </span>
        </div>

        <div className="grid gap-5 px-4 py-[22px] sm:px-6">
          <div className="flex flex-wrap items-start gap-3.5">
            <Avatar x={sel} size="lg" />
            {/* 640 미만: 이름 칸을 넓게 잡아 「프로필 보기」는 다음 줄로 */}
            <div className="min-w-0 flex-1 max-sm:min-w-[60%]">
              <div className="text-[13px] font-bold text-dim">{recv ? (sel.tag ? "신청한 클랜" : "신청한 사람") : sel.tag ? "보낸 곳 (클랜)" : "보낸 곳 (선수)"}</div>
              <h2 className="mt-0.5 text-[22px] font-extrabold tracking-[-0.03em] text-ink [overflow-wrap:anywhere] sm:text-[26px]">{sel.tag ? `[${sel.tag}] ${sel.who}` : sel.who}</h2>
              <div className="tabular mt-1 text-[15px] text-dim">{whoMeta(sel)}</div>
            </div>
            <Link
              href={sel.href}
              className="inline-flex h-9 flex-none items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
            >
              {sel.tag ? "클랜 보기" : "프로필 보기"} ↗
            </Link>
          </div>

          <section>
            <h3 className="mb-2.5 text-[17px] font-extrabold tracking-[-0.02em] text-ink">
              {sel.kind === "JOIN" ? (sel.recruitId ? "신청이 온 모집 글" : "가입하려는 팀") : recv ? "신청이 온 글" : "신청한 글"}
            </h3>
            <div className="grid gap-1 rounded-control border border-hair bg-surface px-3.5 py-3">
              <span className="text-[15px] font-bold text-ink [overflow-wrap:anywhere]">{sel.target}</span>
              <span className="tabular text-[13px] text-dim">{targetMeta(sel)}</span>
              {sel.kind === "MATCH" && sel.status === "ACCEPTED" && (
                <Link href="/clans/war" className="mt-1 justify-self-start text-[13px] font-bold text-accent hover:underline">
                  클랜대전에서 일정 · 명단 보기 →
                </Link>
              )}
              {sel.recruitId && (
                <Link href={`/clans/recruit/${sel.recruitId}`} className="mt-1 justify-self-start text-[13px] font-bold text-accent hover:underline">
                  모집 글 보기 →
                </Link>
              )}
            </div>
          </section>

          {facts.length > 0 && (
            <dl className="grid border-t border-hair [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
              {facts.map(([fk, v, tone]) => (
                <div key={fk} className="flex gap-3 border-b border-hair py-[11px]">
                  <dt className="w-[84px] flex-none text-[13px] text-dim">{fk}</dt>
                  <dd className={`tabular min-w-0 text-[15px] font-bold [overflow-wrap:anywhere] ${tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-ink"}`}>{v}</dd>
                </div>
              ))}
            </dl>
          )}

          {sel.msg && (
            <p className="whitespace-pre-line rounded-control bg-surface-2 px-3.5 py-3 text-[15px] leading-relaxed text-ink [overflow-wrap:anywhere]">“{sel.msg}”</p>
          )}

          {revealed && (
            <div
              className="flex flex-wrap items-center gap-3 rounded-card border border-accent-fill bg-accent-soft px-4 py-3.5"
              style={{ animation: `lf-in-a .3s ${EASE} both` }}
            >
              <span className="block h-10 w-10 flex-none rounded-xl border border-hair bg-white bg-[length:78%] bg-center bg-no-repeat" style={{ backgroundImage: "url(/brand/discord.png)" }} />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-accent">
                  {early
                    ? `${sel.who}의 디스코드 · 수락 전에 DM으로 얘기해 보세요`
                    : recv
                      ? `${sel.who}의 디스코드 · 이제 DM으로 연락할 수 있어요`
                      : `${sel.who}가 수락했어요 · 디스코드로 연락하세요`}
                </div>
                <div className="tabular mt-0.5 text-[17px] font-extrabold text-ink [overflow-wrap:anywhere]">{sel.discord}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(sel.discord ?? "").catch(() => {});
                  setCopied(true);
                }}
                className="inline-flex h-9 flex-none items-center rounded-control border border-accent-fill bg-bg px-3 text-[13px] font-extrabold text-accent transition-[filter] duration-200 ease-lfall hover:brightness-[.97]"
              >
                {copied ? "복사했어요 ✓" : "복사"}
              </button>
            </div>
          )}

          {note && (
            <p className={`rounded-control px-3.5 py-2.5 text-[13px] leading-relaxed text-ink ${warn && pend && recv ? "bg-danger-soft" : "bg-surface-2"}`}>{note}</p>
          )}
        </div>

        {pend && (
          <div className="sticky bottom-0 flex flex-wrap items-center gap-2.5 border-t border-hair bg-surface px-4 py-3.5 sm:px-6">
            <span className="min-w-[200px] flex-1 text-[13px] text-dim">
              {recv
                ? sel.kind === "MATCH"
                  ? "수락하면 클랜대전에 일정으로 등록되고, 결과에 따라 레이팅이 바뀌어요"
                  : sel.kind === "JOIN"
                    ? "수락하면 클랜에 가입되고 디스코드 서버 초대가 가요. 게임 팀 합류는 클랜 관리에서 정해요"
                    : "수락하면 내 디스코드도 상대에게 공개되고, 같은 글의 다른 신청은 그대로 남아요"
                : "수락 전에는 언제든 취소할 수 있어요"}
            </span>
            {recv && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={run(() => declineInboxItem(null, sel.id), "DECLINED", "거절했어요 · 상대에게는 '마감됨'으로 보여요")}
                  className={outlineBtn}
                >
                  거절
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={run(() => acceptInboxItem(null, sel.id), "ACCEPTED", `${sel.who}의 신청을 수락했어요 · 내 디스코드도 상대에게 공개됐어요`)}
                  className="inline-flex h-11 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-45"
                  style={primaryShadow}
                >
                  {sel.kind === "JOIN" ? "가입 수락" : sel.kind === "MATCH" ? "대전 수락" : "수락"}
                </button>
              </>
            )}
            {!recv && (
              <button type="button" disabled={busy} onClick={run(() => cancelInboxItem(null, sel.id), "CANCELED", "신청을 취소했어요")} className={outlineBtn}>
                신청 취소
              </button>
            )}
          </div>
        )}
      </article>
    );
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pt-8 sm:px-6">
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-ink">신청함</h1>
          <p className="mt-2 text-[15px] text-dim [text-wrap:pretty]">
            받은 대전 · 용병 · 가입 신청을 여기서 수락하거나 거절해요. 신청자의 디스코드는 바로 보여서 수락 전에도 DM으로 얘기할 수 있고, 내 디스코드는 수락하면 상대에게 공개돼요.
          </p>
          <div role="tablist" className="mt-[22px] flex flex-wrap gap-6">
            {(
              [
                ["received", "받은 신청"],
                ["sent", "보낸 신청"],
              ] as const
            ).map(([v, label]) => {
              const on = box === v;
              const n = items.filter((x) => x.box === v && x.status === "PENDING").length;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    if (on) return;
                    setBox(v);
                    setKind("ALL");
                    setSelId(null);
                    bump();
                  }}
                  className={`relative inline-flex items-center gap-2 pb-3 text-[17px] tracking-[-0.01em] transition-colors duration-200 ease-lfall ${on ? "font-bold text-ink" : "font-medium text-dim"}`}
                >
                  {label}
                  <span className={`tabular rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${on ? "bg-accent-soft text-accent" : "bg-surface-2 text-dim"}`}>{n}</span>
                  <span
                    className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-accent-fill transition-transform duration-[280ms] ease-lfall"
                    style={{ transform: on ? "scaleX(1)" : "scaleX(0)" }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <main className="mx-auto grid w-full max-w-[1280px] content-start gap-4 px-4 pb-24 pt-5 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          {KINDS.filter(([v]) => v === "ALL" || inBox.some((x) => x.kind === v)).map(([v, label]) => {
            const on = kind === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (on) return;
                  setKind(v);
                  setSelId(null);
                  bump();
                }}
                className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-3 text-[13px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
                  on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
                }`}
              >
                {label}
                <span className="tabular font-bold opacity-80">{inBox.filter((x) => v === "ALL" || x.kind === v).length}</span>
              </button>
            );
          })}
          <span className="ml-auto text-[13px] text-dim">{box === "received" ? "답이 없으면 48시간 뒤 자동으로 마감돼요" : "수락 전에는 언제든 취소할 수 있어요"}</span>
        </div>

        <div className={`grid items-start gap-4 ${wide ? "grid-cols-[340px_minmax(0,1fr)]" : "grid-cols-1"}`}>
          <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${wide ? "sticky top-[88px]" : ""}`}>
            {list.map((x) => {
              const on = sel?.id === x.id;
              const k = INBOX_KIND[x.kind];
              const st = INBOX_STATUS[x.status];
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => {
                    if (on) return;
                    setSelId(x.id);
                    setItems((xs) => xs.map((y) => (y.id === x.id ? { ...y, unread: false } : y)));
                    bump();
                    // 1100 미만은 상세가 목록 아래라 고르면 상세로 내려갑니다
                    if (!wide) setTimeout(() => document.getElementById("inbox-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                  }}
                  className={`grid min-w-0 gap-1.5 rounded-card border bg-bg px-3.5 py-3 text-left transition-[border-color,box-shadow] duration-200 ease-lfall hover:border-accent-fill ${
                    on ? "border-accent-fill shadow-[0_0_0_3px_var(--accent-soft)]" : "border-hair"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-extrabold ${k.cls}`}>{k.label}</span>
                    {x.unread && x.status === "PENDING" && <span aria-label="새 신청" className="h-[7px] w-[7px] flex-none rounded-full bg-accent-fill" />}
                    <span className={`tabular ml-auto flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${st.cls}`}>{st.label}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar x={x} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-bold text-ink">{x.tag ? `[${x.tag}] ${x.who}` : x.who}</span>
                      <span className="tabular block truncate text-[13px] text-dim">
                        {inboxAt(x.at)} · {x.target}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
            {list.length === 0 && (
              <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-7 text-center">
                <div className="text-[15px] font-bold text-ink">{box === "received" ? "받은 신청이 없어요" : "보낸 신청이 없어요"}</div>
                <p className="mt-1.5 text-[13px] text-dim">새 신청이 오면 사이트 알림과 디스코드 DM으로 알려드려요.</p>
              </div>
            )}
          </div>
          {detail}
        </div>
      </main>

      {/* 좁은 화면은 상세 아래 수락 · 거절 띠 위로 */}
      <Toast text={toast} pos={wide ? undefined : "bottom-24"} />
    </>
  );
}
