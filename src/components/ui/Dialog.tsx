"use client";

import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** body 바로 아래로 그립니다. 부모에 transform(페이지 등장 애니메이션 등)이 남아 있으면
 *  position: fixed 가 화면이 아니라 그 부모 기준이 되어 모달 · 토스트가 페이지 아래쪽에 뜨기 때문 */
function Portal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? createPortal(children, document.body) : null;
}

// 공용 모달 — 바깥 클릭 · Esc 로 닫힙니다. 열려 있는 동안 페이지 스크롤을 잠급니다.
export function Dialog({ onClose, children, maxWidth = 520, label }: { onClose: () => void; children: ReactNode; maxWidth?: number; label?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <Portal>
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(16,16,16,.55)] px-4 py-6">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="relative max-h-[calc(100vh-48px)] w-full overflow-y-auto rounded-card border border-hair bg-bg p-6 shadow-[0_24px_64px_rgba(16,16,16,.28)]"
        style={{ maxWidth, animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
      >
        {children}
      </div>
    </div>
    </Portal>
  );
}

/** pos: 바닥 띠가 있는 화면은 띠 위로 올립니다 (기본 bottom-7) */
export function Toast({ text, pos = "bottom-7" }: { text: string | null; pos?: string }) {
  if (!text) return null;
  return (
    <Portal>
    <div role="status" className={`fixed left-1/2 z-[70] -translate-x-1/2 ${pos}`}>
      <div
        className="flex items-center gap-2 rounded-control bg-ink px-4 py-3 text-[15px] font-semibold text-bg shadow-[0_12px_32px_rgba(16,16,16,.25)]"
        style={{ animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
      >
        <span className="block h-2 w-2 rounded-full bg-accent-fill" />
        {text}
      </div>
    </div>
    </Portal>
  );
}
