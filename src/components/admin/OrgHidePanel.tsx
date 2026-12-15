"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, Toast } from "@/components/ui/Dialog";
import { ApiError, hideMemberOrg, unhideMemberOrg, USE_MOCK } from "@/lib/api";
import { adminTime } from "@/lib/admin";

// 관리자 구단 숨기기 · 다시 보이기 (lftall-api #193)
// 숨기면 구단 페이지 · 구단 목록 · 그 구단 공고가 모두 안 보이고 새 공고도 못 올려요.
// 회원에게는 사이트 · DM · 이메일로 사유와 함께 알림 (알림 설정과 상관없이). 다시 보이기는 사이트 알림만.
const REASON_MAX = 200;
const MEMO_MAX = 500;
const PRESETS = ["구단 이름이 이메일 아이디예요", "구단 정보가 실제와 달라요", "운영 정책 위반"];

const ERRORS: Record<string, string> = {
  ALREADY_HIDDEN: "이미 숨긴 구단이에요. 화면을 다시 불러왔어요.",
  NOT_HIDDEN: "이미 공개된 구단이에요. 화면을 다시 불러왔어요.",
  NOT_FOUND: "구단을 찾을 수 없어요.",
};

const field =
  "w-full rounded-control border border-hair bg-surface px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-200 ease-lfall placeholder:text-dim focus:border-accent-fill focus:shadow-[0_0_0_3px_var(--accent-soft)]";
const ghost =
  "inline-flex h-11 items-center rounded-control border border-hair bg-transparent px-[18px] text-[15px] font-bold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill";
const dangerBtn =
  "inline-flex h-11 items-center rounded-control bg-danger px-5 text-[15px] font-extrabold text-white transition-[filter,opacity] duration-200 ease-lfall hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100";
const primary =
  "inline-flex h-11 items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink transition-[filter,opacity] duration-200 ease-lfall hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45";

export function OrgHidePanel({
  memberId,
  orgName,
  hidden,
}: {
  memberId: string;
  orgName: string;
  hidden?: { hiddenAt: string; reason: string };
}) {
  const router = useRouter();
  const [open, setOpen] = useState<"hide" | "unhide" | null>(null);
  const [reason, setReason] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // 목업은 서버가 없어서 화면 상태를 여기서 바꿔요
  const [mockState, setMockState] = useState<typeof hidden | null>(null);
  const state = mockState === null ? hidden : mockState;

  const close = () => {
    if (busy) return;
    setOpen(null);
    setReason("");
    setMemo("");
    setError(null);
  };
  const say = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2400);
  };

  async function submit() {
    if (open === "hide" && !reason.trim()) {
      setError("사유를 적어 주세요. 회원에게 그대로 보여요.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (open === "hide") {
        await hideMemberOrg(null, memberId, { reason: reason.trim(), memo: memo.trim() || undefined });
        if (USE_MOCK) setMockState({ hiddenAt: new Date().toISOString(), reason: reason.trim() });
        say("구단을 숨겼어요. 회원에게 알림을 보냈어요.");
      } else {
        await unhideMemberOrg(null, memberId, memo.trim() || undefined);
        if (USE_MOCK) setMockState(undefined);
        say("구단을 다시 보이게 했어요.");
      }
      setBusy(false);
      setOpen(null);
      setReason("");
      setMemo("");
      router.refresh();
    } catch (e: unknown) {
      setBusy(false);
      const code = e instanceof ApiError ? e.code ?? "" : "";
      if (code === "ALREADY_HIDDEN" || code === "NOT_HIDDEN") {
        setOpen(null);
        say(ERRORS[code]);
        router.refresh();
        return;
      }
      setError(ERRORS[code] ?? (e instanceof ApiError ? e.message : "처리하지 못했어요. 잠시 후 다시 시도해 주세요."));
    }
  }

  return (
    <section
      className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card border px-5 py-4 ${
        state ? "border-danger bg-danger-soft" : "border-hair bg-surface"
      }`}
    >
      <div className="min-w-0">
        {state ? (
          <>
            <strong className="block text-[16px] font-extrabold text-danger">숨긴 구단이에요</strong>
            <p className="mt-1 text-[14px] leading-relaxed text-ink">
              사유: {state.reason}
              <span className="ml-2 text-dim">· {adminTime(state.hiddenAt, true)}</span>
            </p>
            <p className="mt-0.5 text-[13px] text-dim">구단 페이지 · 목록 · 이 구단 공고가 모두 안 보이고, 새 공고도 못 올려요.</p>
          </>
        ) : (
          <>
            <strong className="block text-[16px] font-extrabold text-ink">공개 중인 구단</strong>
            <p className="mt-1 text-[14px] leading-relaxed text-dim">숨기면 구단과 이 구단이 올린 공고가 모두 안 보여요.</p>
          </>
        )}
      </div>
      {state ? (
        <button type="button" className={ghost} onClick={() => setOpen("unhide")}>
          다시 보이기
        </button>
      ) : (
        <button type="button" className={dangerBtn} onClick={() => setOpen("hide")}>
          구단 숨기기
        </button>
      )}

      {open && (
        <Dialog onClose={close} label={open === "hide" ? "구단 숨기기" : "구단 다시 보이기"}>
          <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">
            {open === "hide" ? `「${orgName}」 숨기기` : `「${orgName}」 다시 보이기`}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-dim">
            {open === "hide"
              ? "구단 페이지 · 구단 목록 · 이 구단이 올린 공고가 모두 안 보이고, 새 공고도 못 올려요. 회원에게 사이트 · 디스코드 DM · 이메일로 사유와 함께 알림이 가요 (알림 설정과 상관없이)."
              : "구단과 공고가 다시 보이고 새 공고도 올릴 수 있어요. 회원에게 사이트 알림이 가요."}
          </p>

          {open === "hide" && (
            <div className="mt-5">
              <label htmlFor="org-hide-reason" className="text-[14px] font-bold text-ink">
                사유 <span className="text-danger">*</span>
                <span className="ml-1 font-normal text-dim">회원에게 그대로 보여요</span>
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setReason(p)}
                    className={`inline-flex h-8 items-center rounded-control border px-2.5 text-[13px] font-semibold transition-[border-color] duration-200 ease-lfall ${
                      reason === p ? "border-danger bg-danger-soft text-danger" : "border-hair bg-surface text-ink hover:border-accent-fill"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <input
                id="org-hide-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
                maxLength={REASON_MAX}
                placeholder="예) 구단 이름이 이메일 아이디예요"
                className={`${field} mt-2 h-11`}
              />
              <p className="mt-1 text-right text-[12px] text-dim">
                {reason.length}/{REASON_MAX}
              </p>
            </div>
          )}

          <div className="mt-3">
            <label htmlFor="org-hide-memo" className="text-[14px] font-bold text-ink">
              관리자 메모 <span className="font-normal text-dim">선택 · 처리 기록에만 남아요</span>
            </label>
            <textarea
              id="org-hide-memo"
              value={memo}
              onChange={(e) => setMemo(e.target.value.slice(0, MEMO_MAX))}
              rows={3}
              maxLength={MEMO_MAX}
              className={`${field} mt-2 block resize-y py-3 leading-relaxed`}
            />
          </div>

          {error && (
            <p role="alert" className="mt-3 text-[13px] font-semibold text-danger">
              {error}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className={ghost} onClick={close} disabled={busy}>
              취소
            </button>
            <button type="button" className={open === "hide" ? dangerBtn : primary} onClick={submit} disabled={busy}>
              {busy ? "처리 중…" : open === "hide" ? "숨기기" : "다시 보이기"}
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} />
    </section>
  );
}
