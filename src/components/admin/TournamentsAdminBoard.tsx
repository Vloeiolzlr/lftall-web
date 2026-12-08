"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { adminTournaments, ApiError, getAdminCounts, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { ADMIN_TOURNAMENT_ERRORS, ADMIN_TOURNAMENT_TABS, AdminTournament, AdminTournamentTab, ROLE_NAME, TOURNAMENT_REASON_MAX } from "@/lib/admin-tournaments";
import { BADGE_LABEL, gameNameOf, imagesOf } from "@/lib/tournaments";
import { setCount } from "@/lib/counts";
import { RichText } from "@/components/RichText";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { useAdmin } from "./AdminShell";

// 대회 관리 (#122, 서버 lftall-api #146). 원문 링크를 열어 진짜 대회인지 확인하고 승인 · 반려 · 숨김 · 삭제(최고관리자)
type Modal = { kind: "reject" | "hide" | "delete"; t: AdminTournament } | null;

const h3 = "text-[17px] font-extrabold tracking-[-0.02em] text-ink";
const ghost =
  "inline-flex h-10 items-center rounded-control border border-hair bg-bg px-4 text-[15px] font-bold text-ink transition-[border-color,color] duration-200 ease-lfall hover:border-accent-fill";
const primary =
  "inline-flex h-10 items-center rounded-control bg-accent-fill px-4 text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95 disabled:opacity-50";
const danger =
  "inline-flex h-10 items-center rounded-control bg-danger px-4 text-[15px] font-extrabold text-white transition-[filter] duration-200 ease-lfall hover:brightness-90 disabled:opacity-50";
const field =
  "w-full rounded-control border border-hair bg-surface px-3 py-2.5 text-[15px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const EXT = { target: "_blank", rel: "noopener noreferrer nofollow" } as const;

/** 대회 관리 탭 줄 — 글 상태 5개 + 「공유된 대회」(TIPS, #125) */
export function TournamentAdminTabs({ current, right }: { current: AdminTournamentTab | "TIPS"; right?: ReactNode }) {
  const router = useRouter();
  const tabs: [AdminTournamentTab | "TIPS", string][] = [...ADMIN_TOURNAMENT_TABS, ["TIPS", "공유된 대회"]];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tabs.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={current === v}
          onClick={() => current !== v && router.replace(`/admin/tournaments?status=${v}`, { scroll: false })}
          className={`inline-flex h-9 items-center rounded-control border px-3 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
            current === v ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
          }`}
        >
          {label}
        </button>
      ))}
      {right}
    </div>
  );
}

export function TournamentsAdminBoard({ tab, initial }: { tab: AdminTournamentTab; initial: AdminTournament[] }) {
  const { isSuper } = useAdmin();
  const [items, setItems] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(initial[0]?.id ?? null);
  const [modal, setModal] = useState<Modal>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // 원문 링크를 한 번이라도 연 글 — 승인 버튼은 그 뒤에 켜져요 (2026-12-02 결정: 원문 확인 뒤 승인)
  const [opened, setOpened] = useState<Set<string>>(new Set());

  const say = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(null), 2200);
  };
  const refreshCount = () => getAdminCounts(null).then((c) => setCount("admin:tournaments", c.tournaments), () => {});

  /** 처리 뒤: 이 탭에서 빼고 다음 글을 열어요 */
  const drop = (id: string, text: string) => {
    setItems((xs) => {
      const next = xs.filter((x) => x.id !== id);
      setOpenId(next[0]?.id ?? null);
      return next;
    });
    setModal(null);
    setReason("");
    say(text);
    if (USE_MOCK) setCount("admin:tournaments", Math.max(0, items.length - 1));
    else void refreshCount();
  };

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      say(ADMIN_TOURNAMENT_ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요"));
      if (!USE_MOCK && e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        setModal(null);
        await adminTournaments.list(null, tab).then(setItems, () => {});
      }
    } finally {
      setBusy(false);
    }
  };

  const approve = (t: AdminTournament) =>
    run(async () => {
      await adminTournaments.approve(null, t.id);
      drop(t.id, tab === "EDITED" ? "수정 내용을 확인했어요" : "승인했어요. 목록에 공개되고 등록자에게 알림이 가요");
    });
  const unhide = (t: AdminTournament) =>
    run(async () => {
      await adminTournaments.unhide(null, t.id);
      drop(t.id, "다시 공개했어요");
    });
  const submitModal = () => {
    if (!modal || !reason.trim()) return;
    const { kind, t } = modal;
    const r = reason.trim();
    return run(async () => {
      if (kind === "reject") await adminTournaments.reject(null, t.id, r);
      else if (kind === "hide") await adminTournaments.hide(null, t.id, r);
      else await adminTournaments.remove(null, t.id, r);
      drop(t.id, kind === "reject" ? "반려했어요. 등록자에게 사유가 전달돼요" : kind === "hide" ? "숨겼어요" : "삭제했어요");
    });
  };

  return (
    <div className="grid gap-4">
      <TournamentAdminTabs current={tab} right={<span className="tabular ml-auto text-[13px] text-dim">{items.length}건</span>} />
      <p className="text-[13px] text-dim">
        {tab === "PENDING"
          ? "오래된 글부터 보여요. 원문 링크를 열어 실제 대회인지 확인한 뒤 승인해 주세요."
          : tab === "EDITED"
            ? "공개 중인 글을 등록자가 고친 거예요. 내용을 보고 「수정 확인」하거나, 문제가 있으면 숨겨 주세요."
            : "필요하면 숨기거나 (최고관리자는) 삭제할 수 있어요."}
      </p>

      {items.length === 0 ? (
        <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-10 text-center text-[15px] font-bold text-ink">이 탭에 글이 없어요</div>
      ) : (
        <div className="grid gap-2">
          {items.map((t) => {
            const open = openId === t.id;
            return (
              <article key={t.id} className={`overflow-hidden rounded-card border bg-bg ${open ? "border-accent-fill" : "border-hair"}`}>
                <button type="button" onClick={() => setOpenId(open ? null : t.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px]">
                      <span className={`rounded-badge px-2 py-px font-bold ${t.badge === "HOST" ? "bg-accent-soft text-accent" : "border border-hair text-dim"}`}>{BADGE_LABEL[t.badge]}</span>
                      <span className="font-bold text-ink">{gameNameOf(t)}</span>
                      <span className="text-dim">· {t.hostName}</span>
                      {t.canceled && <span className="rounded-badge bg-surface-2 px-2 py-px font-bold text-dim">대회 취소</span>}
                    </div>
                    <div className="mt-0.5 truncate text-[16px] font-extrabold text-ink">{t.title}</div>
                  </div>
                  <span className="tabular flex-none text-[13px] text-dim" suppressHydrationWarning>
                    {adminTime(tab === "EDITED" ? t.editedAt : t.createdAt)}
                  </span>
                </button>

                {open && (
                  <div className="grid gap-4 border-t border-hair px-4 py-4">
                    <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 text-[15px]">
                      {/* 주최 · 주관 · 후원 (#159, 서버 #165) — 주관 · 후원은 있을 때만 */}
                      <dt className="text-[13px] text-dim">주최</dt>
                      <dd className="[overflow-wrap:anywhere]">{t.hostName}</dd>
                      {t.organizerName && (
                        <>
                          <dt className="text-[13px] text-dim">주관</dt>
                          <dd className="[overflow-wrap:anywhere]">{t.organizerName}</dd>
                        </>
                      )}
                      {t.sponsorName && (
                        <>
                          <dt className="text-[13px] text-dim">후원</dt>
                          <dd className="[overflow-wrap:anywhere]">{t.sponsorName}</dd>
                        </>
                      )}
                      <dt className="text-[13px] text-dim">원문 링크</dt>
                      <dd className="[overflow-wrap:anywhere]">
                        <a href={t.sourceUrl} {...EXT} onClick={() => setOpened((s) => new Set(s).add(t.id))} className="font-semibold text-accent underline underline-offset-2">
                          {t.sourceUrl} ↗
                        </a>
                      </dd>
                      <dt className="text-[13px] text-dim">신청 링크</dt>
                      <dd className="[overflow-wrap:anywhere]">
                        {t.signupUrl ? (
                          <a href={t.signupUrl} {...EXT} className="font-semibold text-accent underline underline-offset-2">
                            {t.signupUrl} ↗
                          </a>
                        ) : (
                          <span className="text-dim">없음 (원문으로 보냄)</span>
                        )}
                      </dd>
                      <dt className="text-[13px] text-dim">신청 마감</dt>
                      <dd className="tabular" suppressHydrationWarning>
                        {adminTime(t.signupEndsAt, true)}
                      </dd>
                      {(t.startsAt || t.endsAt) && (
                        <>
                          <dt className="text-[13px] text-dim">대회 일정</dt>
                          <dd className="tabular" suppressHydrationWarning>
                            {adminTime(t.startsAt)} ~ {adminTime(t.endsAt)}
                          </dd>
                        </>
                      )}
                      {t.prize && (
                        <>
                          <dt className="text-[13px] text-dim">상금</dt>
                          <dd>
                            <RichText text={t.prize} className="leading-relaxed" />
                          </dd>
                        </>
                      )}
                      {t.conditions && (
                        <>
                          <dt className="text-[13px] text-dim">참가 조건</dt>
                          <dd>
                            <RichText text={t.conditions} className="leading-relaxed" />
                          </dd>
                        </>
                      )}
                      <dt className="text-[13px] text-dim">등록자</dt>
                      <dd>
                        {t.poster.name} · {ROLE_NAME[t.poster.role] ?? t.poster.role}
                      </dd>
                      {t.rejectReason && (
                        <>
                          <dt className="text-[13px] text-dim">반려 사유</dt>
                          <dd className="text-danger">{t.rejectReason}</dd>
                        </>
                      )}
                      {t.hiddenReason && (
                        <>
                          <dt className="text-[13px] text-dim">숨김 사유</dt>
                          <dd className="text-danger">{t.hiddenReason}</dd>
                        </>
                      )}
                    </dl>
                    {imagesOf(t).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {imagesOf(t).map((url, i) => (
                          <a key={url} href={url} target="_blank" rel="noopener noreferrer" title="새 창에서 크게 보기">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt={`이미지 ${i + 1}`} className="max-h-[240px] max-w-[200px] rounded-control border border-hair object-contain" />
                          </a>
                        ))}
                      </div>
                    )}
                    {t.body && <RichText text={t.body} className="rounded-control border border-hair bg-surface p-3.5 text-[15px] leading-relaxed text-ink" />}

                    <div className="flex flex-wrap items-center gap-2 border-t border-hair pt-3.5">
                      <Link href={`/tournaments/${t.id}`} target="_blank" className={ghost}>
                        사이트에서 보기 ↗
                      </Link>
                      <span className="flex-1" />
                      {isSuper && (
                        <button type="button" onClick={() => setModal({ kind: "delete", t })} className="inline-flex h-10 items-center px-2 text-[13px] font-bold text-dim hover:text-danger">
                          삭제
                        </button>
                      )}
                      {tab === "HIDDEN" ? (
                        <button type="button" disabled={busy} onClick={() => unhide(t)} className={primary}>
                          다시 공개
                        </button>
                      ) : (
                        <>
                          {tab !== "REJECTED" && (
                            <button type="button" onClick={() => setModal({ kind: "hide", t })} className={`${ghost} hover:border-danger hover:text-danger`}>
                              숨김
                            </button>
                          )}
                          {tab === "PENDING" && (
                            <button type="button" onClick={() => setModal({ kind: "reject", t })} className={`${ghost} hover:border-danger hover:text-danger`}>
                              반려
                            </button>
                          )}
                          {(tab === "PENDING" || tab === "REJECTED" || tab === "EDITED") && (
                            <button
                              type="button"
                              disabled={busy || (tab !== "EDITED" && !opened.has(t.id))}
                              title={tab !== "EDITED" && !opened.has(t.id) ? "원문 링크를 먼저 열어 확인해 주세요" : undefined}
                              onClick={() => approve(t)}
                              className={primary}
                            >
                              {tab === "EDITED" ? "수정 확인" : "승인"}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {tab !== "EDITED" && tab !== "HIDDEN" && tab !== "APPROVED" && !opened.has(t.id) && (
                      <p className="text-right text-[13px] text-dim">원문 링크를 열면 승인 버튼이 켜져요.</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {modal && (
        <Dialog onClose={() => setModal(null)} maxWidth={500} label="대회 글 처리">
          <h2 className={h3}>
            {modal.kind === "reject" ? "반려" : modal.kind === "hide" ? "숨김" : "삭제"} · {modal.t.title}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-dim">
            {modal.kind === "reject"
              ? "사유가 등록자에게 그대로 가요. 무엇을 고치면 되는지 적어 주세요."
              : modal.kind === "hide"
                ? "목록과 글 화면에서 사라지고 등록자에게 사유가 가요. 나중에 다시 공개할 수 있어요."
                : "글이 완전히 지워지고 되돌릴 수 없어요. 등록자에게 사유가 가요."}
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 flex justify-between text-[13px] font-semibold text-dim">
              <span>사유 (필수)</span>
              <span className="tabular">
                {reason.length}/{TOURNAMENT_REASON_MAX}
              </span>
            </span>
            <textarea rows={3} value={reason} maxLength={TOURNAMENT_REASON_MAX} onChange={(e) => setReason(e.target.value)} className={`${field} resize-y`} />
          </label>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy || !reason.trim()} onClick={submitModal} className={modal.kind === "reject" ? primary : danger}>
              {busy ? "처리 중…" : modal.kind === "reject" ? "반려하기" : modal.kind === "hide" ? "숨기기" : "삭제하기"}
            </button>
            <button type="button" onClick={() => setModal(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </div>
  );
}
