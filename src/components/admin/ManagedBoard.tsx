"use client";

import Link from "next/link";
import { ReactNode, useRef, useState } from "react";
import { ApiError, handoverManagedOrg } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { HANDOVER_ERRORS, ManagedOrg, ManagedPostingStatus, managedStatusLabel } from "@/lib/admin-managed";
import { orgTierLabel } from "@/lib/orgs";
import { Dialog, Toast } from "@/components/ui/Dialog";

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const small =
  "inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

const STATUS_TONE: Record<ManagedPostingStatus, string> = {
  OPEN: "bg-accent-soft text-accent",
  CLOSED: "bg-surface-2 text-dim",
  HIDDEN: "bg-danger-soft text-danger",
};

/** 대신 올리기 (lftall-api #110) — 대신 만든 구단 목록 · 공고 · 넘겨주기.
 *  구단 · 공고 만들기와 수정은 각자 화면으로, 숨김 · 마감 · 삭제는 공고 관리에서. 클랜 탭(#77)은 children 으로 */
export function ManagedBoard({ initial, tabs, children }: { initial: ManagedOrg[]; tabs?: ReactNode; children?: ReactNode }) {
  const [items, setItems] = useState(initial);
  const [handover, setHandover] = useState<ManagedOrg | null>(null);
  const [email, setEmail] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2400);
  };

  const openHandover = (m: ManagedOrg) => {
    setHandover(m);
    setEmail("");
    setMemo("");
    setError(null);
  };

  async function onHandover() {
    if (!handover || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await handoverManagedOrg(null, handover.org.orgId, { email: email.trim(), memo: memo.trim() });
      setItems((prev) => prev.filter((x) => x.org.orgId !== handover.org.orgId));
      setHandover(null);
      say(`${handover.org.name} 공고 ${res.moved}건을 넘겨줬어요`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      setError(HANDOVER_ERRORS[code] ?? (e instanceof ApiError ? e.message : "넘겨주지 못했어요. 잠시 후 다시 시도해 주세요."));
    } finally {
      setBusy(false);
    }
  }

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  return (
    <main className="grid w-full max-w-[1280px] grid-cols-1 gap-4 px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      {tabs}
      {children ?? (
      <>
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-hair bg-surface px-4 py-3.5">
        <p className="min-w-[240px] flex-1 text-[13px] leading-relaxed text-dim [text-wrap:pretty]">
          가입하지 않은 팀의 공고를 대신 올려요. <strong className="text-ink">팀에게 허락받은 경우만</strong> 올리고, 팀이 내려 달라고 하면 공고 관리에서 바로
          삭제해요. 지원은 팀의 원래 링크로 받아요.
        </p>
        <Link href="/admin/managed/new" className={primary} style={primaryShadow}>
          구단 대신 만들기
        </Link>
      </div>

      {items.length === 0 && (
        <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-10 text-center">
          <div className="text-[15px] font-bold text-ink">대신 만든 구단이 없어요</div>
          <p className="mt-1.5 text-[13px] text-dim">팀의 허락을 받았다면 &quot;구단 대신 만들기&quot;부터 시작하세요.</p>
        </div>
      )}

      {items.map((m) => (
        <article key={m.org.orgId} className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-hair px-4 py-4 sm:px-6">
            <div className="min-w-0 flex-[1_1_240px]">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-ink">{m.org.name}</h2>
                <span className="rounded-badge border border-hair bg-surface-2 px-[7px] py-0.5 text-[13px] font-bold text-dim">운영자 등록</span>
              </div>
              <p className="tabular mt-1 text-[13px] text-dim">
                {m.org.gameTitle} · {orgTierLabel(m.org.league)} · 공고 {m.postings.length}개
                {m.org.links.filter((l) => l.url).map((l, i) => (
                  <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-accent underline underline-offset-[3px]">
                    {l.kind} ↗
                  </a>
                ))}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/orgs/${m.org.orgId}`} target="_blank" className={small}>
                사이트에서 보기 ↗
              </Link>
              <Link href={`/admin/managed/${m.org.orgId}/edit`} className={small}>
                구단 정보 수정
              </Link>
              <button type="button" onClick={() => openHandover(m)} className={small}>
                넘겨주기
              </button>
              <Link
                href={`/admin/managed/${m.org.orgId}/postings/new`}
                className="inline-flex h-9 items-center rounded-control bg-accent-fill px-3 text-[13px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              >
                공고 대신 올리기
              </Link>
            </div>
          </div>

          {m.postings.length === 0 ? (
            <p className="px-4 py-5 text-[13px] text-dim sm:px-6">아직 올린 공고가 없어요.</p>
          ) : (
            <ul className="grid">
              {m.postings.map((p) => (
                <li key={p.postingId} className="flex flex-wrap items-start gap-3 border-b border-hair px-4 py-3.5 last:border-b-0 sm:px-6">
                  <div className="grid min-w-0 flex-[1_1_320px] gap-1">
                    <span className="flex items-center gap-2">
                      <span className={`flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${STATUS_TONE[p.status]}`}>{managedStatusLabel(p.status)}</span>
                      <span className={`truncate text-[15px] font-bold ${p.status === "HIDDEN" ? "text-dim" : "text-ink"}`}>{p.title}</span>
                    </span>
                    <span className="tabular text-[13px] text-dim [overflow-wrap:anywhere]" suppressHydrationWarning>
                      {adminTime(p.createdAt, true)} 등록 · 지원 링크 {p.externalApplyUrl ?? "-"}
                      {p.sourceUrl && (
                        <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-accent underline underline-offset-[3px]">
                          원문 ↗
                        </a>
                      )}
                    </span>
                    {p.permissionNote && <span className="text-[13px] text-ink [overflow-wrap:anywhere]">허락 · {p.permissionNote}</span>}
                  </div>
                  <div className="flex flex-none gap-2">
                    <Link href={`/postings/${p.postingId}`} target="_blank" className={small}>
                      보기 ↗
                    </Link>
                    <Link href={`/admin/managed/postings/${p.postingId}`} className={small}>
                      수정
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}

      {handover && (
        <Dialog onClose={() => setHandover(null)} label="넘겨주기">
          <h2 className={h3}>{handover.org.name} 넘겨주기</h2>
          <p className="mt-3 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            팀이 구단 계정으로 가입하고 구단 정보를 등록했는지 먼저 확인하세요. 넘겨주면 공고 {handover.postings.length}개가 그 구단으로 옮겨지고, 지원 링크가 빠져서
            사이트 안에서 지원을 받아요. 대신 만든 구단은 <strong className="text-danger">지워지고 되돌릴 수 없어요</strong>.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">넘겨받을 구단 계정 이메일</span>
            <input
              type="email"
              value={email}
              autoFocus
              maxLength={254}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="team@example.com"
              className={`${field} h-11`}
            />
          </label>
          <label className="mt-3 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">메모 (선택 · 처리 기록에만 남음)</span>
            <input value={memo} maxLength={500} onChange={(e) => setMemo(e.target.value)} placeholder="예) contact@ 메일로 10.25 요청" className={`${field} h-11`} />
          </label>
          {error && (
            <p role="alert" className="mt-3 rounded-control border border-danger bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={!emailOk || busy} onClick={() => void onHandover()} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : "넘겨주기"}
            </button>
            <button type="button" onClick={() => setHandover(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      </>
      )}

      <Toast text={toast} />
    </main>
  );
}
