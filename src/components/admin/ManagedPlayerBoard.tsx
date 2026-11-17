"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ApiError, deleteManagedPlayer, handoverManagedPlayer } from "@/lib/api";
import { adminTime } from "@/lib/admin";
import { isContactLink, ManagedPlayer, PLAYER_HANDOVER_ERRORS } from "@/lib/admin-managed";
import { tierText } from "@/lib/postings";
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

/** 대신 올리기 · 선수 (lftall-api #126) — 대신 등록한 선수 목록 · 완전 삭제 · 이메일로 넘겨주기.
 *  등록 · 수정은 각자 화면으로 (내 프로필 폼과 같은 칸), 숨김은 신고 처리에서 */
export function ManagedPlayerBoard({ initial }: { initial: ManagedPlayer[] }) {
  const [items, setItems] = useState(initial);
  const [handover, setHandover] = useState<ManagedPlayer | null>(null);
  const [email, setEmail] = useState("");
  const [memo, setMemo] = useState("");
  // 선수가 이미 저장했다는 409 를 받은 뒤에만 덮어쓰기 체크를 보여 줌 (#138)
  const [savedClash, setSavedClash] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remove, setRemove] = useState<ManagedPlayer | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>();

  const say = (t: string) => {
    clearTimeout(toastT.current);
    setToast(t);
    toastT.current = setTimeout(() => setToast(null), 2600);
  };

  const openHandover = (m: ManagedPlayer) => {
    setHandover(m);
    setEmail("");
    setMemo("");
    setSavedClash(false);
    setOverwrite(false);
    setError(null);
  };

  async function onDelete() {
    if (!remove || busy) return;
    setBusy(true);
    try {
      await deleteManagedPlayer(null, remove.player.playerId);
      setItems((prev) => prev.filter((x) => x.player.playerId !== remove.player.playerId));
      say(`${remove.player.nickname} 프로필을 완전히 삭제했어요`);
      setRemove(null);
    } catch (e) {
      say(e instanceof ApiError ? e.message : "삭제하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  }

  async function onHandover() {
    if (!handover || busy) return;
    setBusy(true);
    setError(null);
    try {
      await handoverManagedPlayer(null, handover.player.playerId, {
        email: email.trim(),
        memo: memo.trim(),
        ...(overwrite ? { overwrite: true } : {}),
      });
      setItems((prev) => prev.filter((x) => x.player.playerId !== handover.player.playerId));
      setHandover(null);
      say(`${handover.player.nickname} 프로필을 ${email.trim()} 계정에 넘겨줬어요${overwrite ? " (기존 프로필 덮어씀)" : ""}`);
    } catch (e) {
      const code = e instanceof ApiError ? e.code ?? "" : "";
      if (code === "PROFILE_ALREADY_SAVED") setSavedClash(true);
      setError(PLAYER_HANDOVER_ERRORS[code] ?? (e instanceof ApiError ? e.message : "넘겨주지 못했어요. 잠시 후 다시 시도해 주세요."));
    } finally {
      setBusy(false);
    }
  }

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-hair bg-surface px-4 py-3.5">
        <p className="min-w-[240px] flex-1 text-[13px] leading-relaxed text-dim [text-wrap:pretty]">
          가입하지 않은 선수의 프로필을 대신 등록해요. <strong className="text-ink">본인에게 허락받은 경우만</strong>, 만 14세 이상만 등록하고, 본인이 지워 달라고
          하면 바로 완전 삭제해요. 연락처는 로그인한 사람에게만 보여요.
        </p>
        <Link href="/admin/managed/players/new" className={primary} style={primaryShadow}>
          선수 대신 등록
        </Link>
      </div>

      {items.length === 0 && (
        <div className="rounded-card border border-dashed border-hair bg-bg px-5 py-10 text-center">
          <div className="text-[15px] font-bold text-ink">대신 등록한 선수가 없어요</div>
          <p className="mt-1.5 text-[13px] text-dim">선수 본인의 허락을 받았다면 &quot;선수 대신 등록&quot;부터 시작하세요.</p>
        </div>
      )}

      {items.length > 0 && (
        <ul className="grid overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark">
          {items.map((m) => {
            const p = m.player;
            const isPlayer = (p.roles ?? ["PLAYER"]).includes("PLAYER");
            const role = isPlayer ? [p.position, p.currentTier && tierText(p.gameTitle, p.currentTier, p.tierDivision ?? "all")] : [p.staffPosition];
            return (
              <li key={p.playerId} className="flex flex-wrap items-start gap-3 border-b border-hair px-4 py-4 last:border-b-0 sm:px-6">
                <div className="grid min-w-0 flex-[1_1_320px] gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{p.nickname}</span>
                    <span className="rounded-badge border border-hair bg-surface-2 px-[7px] py-0.5 text-[13px] font-bold text-dim">운영자 등록</span>
                    {!p.openToOffers && <span className="rounded-badge bg-surface-2 px-[7px] py-0.5 text-[13px] font-bold text-dim">제안 받지 않음</span>}
                  </span>
                  <span className="tabular text-[13px] text-dim">{[p.gameTitle, ...role, p.region].filter(Boolean).join(" · ")}</span>
                  <span className="tabular text-[13px] text-dim [overflow-wrap:anywhere]" suppressHydrationWarning>
                    {adminTime(m.createdAt, true)} 등록 · 연락처{" "}
                    {!p.contact ? (
                      "없음"
                    ) : isContactLink(p.contact) ? (
                      <a href={p.contact} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-[3px]">
                        {p.contact} ↗
                      </a>
                    ) : (
                      <span className="text-ink">{p.contact}</span>
                    )}
                  </span>
                  {m.permissionNote && <span className="text-[13px] text-ink [overflow-wrap:anywhere]">허락 · {m.permissionNote}</span>}
                </div>
                <div className="flex flex-none flex-wrap gap-2">
                  <Link href={`/players/${p.playerId}`} target="_blank" className={small}>
                    보기 ↗
                  </Link>
                  <Link href={`/admin/managed/players/${p.playerId}/edit`} className={small}>
                    수정
                  </Link>
                  <button type="button" onClick={() => openHandover(m)} className={small}>
                    넘겨주기
                  </button>
                  <button type="button" onClick={() => setRemove(m)} className={`${small} text-danger hover:border-danger`}>
                    완전 삭제
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {remove && (
        <Dialog onClose={() => setRemove(null)} label="완전 삭제">
          <h2 className={h3}>{remove.player.nickname} 프로필을 완전히 삭제할까요?</h2>
          <p className="mt-3 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            선수 찾기 · 상세에서 바로 사라지고 <strong className="text-danger">복구할 수 없어요</strong>. 본인이 지워 달라고 했을 때 쓰세요. 처리 기록에는 닉네임만
            남아요.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={() => void onDelete()} className={dangerBtn}>
              {busy ? "처리 중…" : "완전 삭제"}
            </button>
            <button type="button" onClick={() => setRemove(null)} className={ghost}>
              취소
            </button>
          </div>
        </Dialog>
      )}

      {handover && (
        <Dialog onClose={() => setHandover(null)} label="넘겨주기">
          <h2 className={h3}>{handover.player.nickname} 넘겨주기</h2>
          <p className="mt-3 text-[15px] leading-[1.65] text-dim [text-wrap:pretty]">
            선수가 <strong className="text-ink">선수 계정으로 가입</strong>했는지 먼저 확인하세요. 넘겨주면 이 프로필이 그 계정 것이 되고 (주소 그대로), 선수가 내
            프로필에서 직접 고칠 수 있어요. 운영자가 넣은 연락처 · 허락 메모는 지워지고 디스코드는 그 계정에 연결된 것을 써요. 선수가 이미 자기 프로필을 저장했으면 본인
            동의를 받고 덮어쓰기로만 넘겨줄 수 있어요.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">넘겨받을 선수 계정 이메일</span>
            <input
              type="email"
              value={email}
              autoFocus
              maxLength={254}
              onChange={(e) => {
                setEmail(e.target.value);
                setSavedClash(false);
                setOverwrite(false);
                setError(null);
              }}
              placeholder="player@example.com"
              className={`${field} h-11`}
            />
          </label>
          <label className="mt-3 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-dim">메모 (선택 · 처리 기록에만 남음)</span>
            <input value={memo} maxLength={500} onChange={(e) => setMemo(e.target.value)} placeholder="예) 디스코드 DM 으로 10.30 요청" className={`${field} h-11`} />
          </label>
          {error && (
            <p role="alert" className="mt-3 rounded-control border border-danger bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger">
              {error}
            </p>
          )}
          {savedClash && (
            <button type="button" role="checkbox" aria-checked={overwrite} onClick={() => setOverwrite((v) => !v)} className="mt-3 flex w-full items-start gap-2.5 text-left">
              <span
                className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border text-[13px] font-extrabold text-white transition-[background-color] duration-200 ease-lfall ${
                  overwrite ? "border-danger bg-danger" : "border-hair bg-bg"
                }`}
              >
                {overwrite ? "✓" : ""}
              </span>
              <span className="text-[15px] leading-[1.55] text-ink">
                선수의 기존 프로필을 <strong>지우고 덮어쓰기</strong>
                <span className="block text-[13px] text-dim">선수 본인이 동의했을 때만. 기존 프로필 내용 · 주소는 되돌릴 수 없어요.</span>
              </span>
            </button>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            {overwrite ? (
              <button type="button" disabled={!emailOk || busy} onClick={() => void onHandover()} className={dangerBtn}>
                {busy ? "처리 중…" : "덮어써서 넘겨주기"}
              </button>
            ) : (
              <button type="button" disabled={!emailOk || busy} onClick={() => void onHandover()} className={primary} style={primaryShadow}>
                {busy ? "처리 중…" : "넘겨주기"}
              </button>
            )}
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
