"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ApiError, closeManagedRecruit, deleteManagedRecruit, handoverManagedClan } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { CLAN_HANDOVER_ERRORS, ManagedClan, ManagedRecruitRow, ManagedRecruitStatus, recruitStatusLabel } from "@/lib/admin-managed";
import { isClanTag } from "@/lib/clans";
import { Dialog, Toast } from "@/components/ui/Dialog";

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";
const small =
  "inline-flex h-9 items-center rounded-control border border-hair px-3 text-[13px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill disabled:opacity-45";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45";
const dangerBtn =
  "inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter,opacity] duration-200 ease-lfall hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";

const STATUS_TONE: Record<ManagedRecruitStatus, string> = {
  OPEN: "bg-accent-soft text-accent",
  DRAFT: "bg-surface-2 text-ink",
  CLOSED: "bg-surface-2 text-dim",
  HIDDEN: "bg-danger-soft text-danger",
};

/** 대신 올리기 위쪽 탭 — 구단 · 클랜 · 선수 (lftall-api #126) */
export function ManagedTabs({ active }: { active: "orgs" | "clans" | "players" }) {
  return (
    <nav role="tablist" aria-label="대신 올리기 종류" className="flex flex-wrap gap-1.5">
      {(
        [
          ["orgs", "구단 · 공고", "/admin/managed"],
          ["clans", "클랜 · 모집 글", "/admin/managed?tab=clans"],
          ["players", "선수", "/admin/managed?tab=players"],
        ] as const
      ).map(([k, label, href]) => (
        <Link
          key={k}
          href={href}
          role="tab"
          aria-selected={active === k}
          className={`inline-flex h-10 items-center rounded-control border px-4 text-[15px] font-bold transition-[border-color,background-color,color] duration-200 ease-lfall hover:border-accent-fill ${
            active === k ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

type Confirm = { kind: "close" | "delete"; clan: ManagedClan; row: ManagedRecruitRow };

/** 대신 올리기 · 클랜 (lftall-api #112) — 대신 만든 클랜 목록 · 모집 글 · 마감 · 삭제 · 넘겨주기.
 *  클랜 · 모집 글 만들기와 수정은 각자 화면으로, 숨김은 신고 처리에서 */
export function ManagedClanBoard({ initial }: { initial: ManagedClan[] }) {
  const [items, setItems] = useState(initial);
  const [handover, setHandover] = useState<ManagedClan | null>(null);
  const [tag, setTag] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2600);
  };

  const openHandover = (m: ManagedClan) => {
    setHandover(m);
    setTag("");
    setMemo("");
    setError(null);
  };

  const patchRow = (clanId: string, recruitId: string, next: ManagedRecruitRow | null) =>
    setItems((prev) =>
      prev.map((m) =>
        m.clan.clanId !== clanId
          ? m
          : { ...m, recruits: next ? m.recruits.map((r) => (r.recruitId === recruitId ? next : r)) : m.recruits.filter((r) => r.recruitId !== recruitId) }
      )
    );

  async function onConfirm() {
    if (!confirm || busy) return;
    const { kind, clan, row } = confirm;
    setBusy(true);
    try {
      if (kind === "close") {
        await closeManagedRecruit(null, row.recruitId);
        patchRow(clan.clan.clanId, row.recruitId, { ...row, status: "CLOSED" });
        say("모집 글을 마감했어요");
      } else {
        await deleteManagedRecruit(null, row.recruitId);
        patchRow(clan.clan.clanId, row.recruitId, null);
        say("모집 글을 삭제했어요");
      }
      setConfirm(null);
    } catch (e) {
      say(e instanceof ApiError ? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  }

  async function onHandover() {
    if (!handover || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await handoverManagedClan(null, handover.clan.clanId, { clanTag: tag.trim(), memo: memo.trim() });
      setItems((prev) => prev.filter((x) => x.clan.clanId !== handover.clan.clanId));
      setHandover(null);
      say(
        `[${tag.trim().toUpperCase()}] 클랜에 모집 글 ${res.moved}건을 넘겨줬어요` +
          (res.closed > 0 ? ` · 그 클랜에 게시 중 글이 있어 ${res.closed}건은 마감으로 옮겼어요` : "")
      );
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      setError(CLAN_HANDOVER_ERRORS[code] ?? (e instanceof ApiError ? e.message : "넘겨주지 못했어요. 잠시 후 다시 시도해 주세요."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-hair bg-surface px-4 py-3.5">
        <p className="min-w-[240px] flex-1 text-[13px] leading-relaxed text-dim [text-wrap:pretty]">
          가입하지 않은 클랜의 모집 글을 대신 올려요. <strong className="text-ink">클랜에게 허락받은 경우만</strong> 올리고, 내려 달라고 하면 바로 삭제해요. 가입은
          클랜의 디스코드 · 카카오톡 오픈채팅 링크로 받아요.
        </p>
        <Link href="/admin/managed/clans/new" className={primary} style={primaryShadow}>
          클랜 대신 만들기
        </Link>
      </div>

      {items.length === 0 && (
        <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-10 text-center">
          <div className="text-[15px] font-bold text-ink">대신 만든 클랜이 없어요</div>
          <p className="mt-1.5 text-[13px] text-dim">클랜의 허락을 받았다면 &quot;클랜 대신 만들기&quot;부터 시작하세요.</p>
        </div>
      )}

      {items.map((m) => {
        const c = m.clan;
        const games = (c.divisions ?? [{ game: c.game, server: c.server }]).map((d) => `${d.game} ${d.server}`).join(" · ");
        return (
          <article key={c.clanId} className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-hair px-4 py-4 sm:px-6">
              <div className="min-w-0 flex-[1_1_240px]">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-ink">
                    [{c.tag}] {c.name}
                  </h2>
                  <span className="rounded-badge border border-hair bg-surface-2 px-[7px] py-0.5 text-[13px] font-bold text-dim">운영자 등록</span>
                </div>
                <p className="tabular mt-1 text-[13px] text-dim [overflow-wrap:anywhere]">
                  {games} · 모집 글 {m.recruits.length}개
                  {c.externalJoinUrl && (
                    <a href={c.externalJoinUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-accent underline underline-offset-[3px]">
                      가입 링크 ↗
                    </a>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/clans/${c.clanId}`} target="_blank" className={small}>
                  사이트에서 보기 ↗
                </Link>
                <Link href={`/admin/managed/clans/${c.clanId}/edit`} className={small}>
                  클랜 정보 수정
                </Link>
                <button type="button" onClick={() => openHandover(m)} className={small}>
                  넘겨주기
                </button>
                <Link
                  href={`/admin/managed/clans/${c.clanId}/recruits/new`}
                  className="inline-flex h-9 items-center rounded-control bg-accent-fill px-3 text-[13px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
                >
                  모집 글 대신 올리기
                </Link>
              </div>
            </div>

            {m.recruits.length === 0 ? (
              <p className="px-4 py-5 text-[13px] text-dim sm:px-6">아직 올린 모집 글이 없어요.</p>
            ) : (
              <ul className="grid">
                {m.recruits.map((r) => (
                  <li key={r.recruitId} className="flex flex-wrap items-start gap-3 border-b border-hair px-4 py-3.5 last:border-b-0 sm:px-6">
                    <div className="grid min-w-0 flex-[1_1_320px] gap-1">
                      <span className="flex items-center gap-2">
                        <span className={`flex-none rounded-badge px-[7px] py-0.5 text-[13px] font-bold ${STATUS_TONE[r.status]}`}>{recruitStatusLabel(r.status)}</span>
                        <span className={`truncate text-[15px] font-bold ${r.status === "HIDDEN" ? "text-dim" : "text-ink"}`}>{r.title}</span>
                      </span>
                      <span className="tabular text-[13px] text-dim [overflow-wrap:anywhere]" suppressHydrationWarning>
                        {adminTime(r.createdAt, true)} 등록 · {r.closesAt ? `${r.closesAt.replaceAll("-", ".")} 마감` : "상시 모집"}
                        {r.sourceUrl && (
                          <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-accent underline underline-offset-[3px]">
                            원문 ↗
                          </a>
                        )}
                      </span>
                      {r.permissionNote && <span className="text-[13px] text-ink [overflow-wrap:anywhere]">허락 · {r.permissionNote}</span>}
                    </div>
                    <div className="flex flex-none flex-wrap gap-2">
                      {r.status === "OPEN" && (
                        <Link href={`/clans/recruit/${r.recruitId}`} target="_blank" className={small}>
                          보기 ↗
                        </Link>
                      )}
                      {(r.status === "OPEN" || r.status === "DRAFT") && (
                        <Link href={`/admin/managed/recruits/${r.recruitId}`} className={small}>
                          수정
                        </Link>
                      )}
                      {r.status === "OPEN" && (
                        <button type="button" onClick={() => setConfirm({ kind: "close", clan: m, row: r })} className={small}>
                          마감
                        </button>
                      )}
                      <button type="button" onClick={() => setConfirm({ kind: "delete", clan: m, row: r })} className={`${small} text-danger hover:border-danger`}>
                        삭제
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}

      {confirm && (
        <Dialog onClose={() => setConfirm(null)} label={confirm.kind === "close" ? "마감" : "삭제"}>
          <h2 className={h3}>{confirm.kind === "close" ? "모집 글을 마감할까요?" : "모집 글을 삭제할까요?"}</h2>
          <p className="mt-3 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            <strong className="text-ink">{confirm.row.title}</strong>
            <br />
            {confirm.kind === "close"
              ? "목록에서 내려가고, 마감된 글은 다시 열거나 고칠 수 없어요."
              : "목록 · 상세에서 바로 사라지고 되돌릴 수 없어요. 클랜이 내려 달라고 했을 때 쓰세요."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onConfirm()}
              className={confirm.kind === "delete" ? dangerBtn : primary}
              style={confirm.kind === "delete" ? undefined : primaryShadow}
            >
              {busy ? "처리 중…" : confirm.kind === "close" ? "마감" : "삭제"}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {handover && (
        <Dialog onClose={() => setHandover(null)} label="넘겨주기">
          <h2 className={h3}>
            [{handover.clan.tag}] {handover.clan.name} 넘겨주기
          </h2>
          <p className="mt-3 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            클랜이 사이트에 가입해서 <strong className="text-ink">클랜 심사를 통과했는지</strong> 먼저 확인하세요. 넘겨주면 모집 글 {handover.recruits.length}개가 그 클랜으로
            옮겨지고, 사이트 안에서 가입 신청을 받아요. 그 클랜에 게시 중 글이 있으면 옮긴 글은 마감으로 들어가요. 대신 만든 클랜은{" "}
            <strong className="text-danger">지워지고 되돌릴 수 없어요</strong>.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">넘겨받을 클랜 태그</span>
            <input
              value={tag}
              autoFocus
              maxLength={5}
              onChange={(e) => {
                setTag(e.target.value);
                setError(null);
              }}
              placeholder="예) BSB"
              className={`${field} h-11 uppercase`}
            />
          </label>
          <label className="mt-3 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">메모 (선택 · 처리 기록에만 남음)</span>
            <input value={memo} maxLength={500} onChange={(e) => setMemo(e.target.value)} placeholder="예) 디스코드 DM 으로 10.25 요청" className={`${field} h-11`} />
          </label>
          {error && (
            <p role="alert" className="mt-3 rounded-control border border-danger bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={!isClanTag(tag) || busy} onClick={() => void onHandover()} className={primary} style={primaryShadow}>
              {busy ? "처리 중…" : "넘겨주기"}
            </button>
            <button type="button" onClick={() => setHandover(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} />
    </>
  );
}
