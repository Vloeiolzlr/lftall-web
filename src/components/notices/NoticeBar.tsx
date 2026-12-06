"use client";

import { useTranslations } from "next-intl";
import { Link, usePlainPathname } from "@/i18n/navigation";
import { useLabel } from "@/i18n/labels";
import { useEffect, useRef, useState } from "react";
import { isDismissed, Notice, NOTICE_KIND, setDismissed } from "@/lib/notices";

// 사이트 상단 띠 — 헤더 위 한 줄. 닫으면 접히며 사라지고 5초 동안 되돌리기를 보여줍니다.
// 같은 공지(ID + 수정 시각)는 다시 뜨지 않고, 새 고정 공지·내용이 바뀐 공지는 다시 뜹니다.
export function NoticeBar({ notice }: { notice: Notice | null }) {
  const pathname = usePlainPathname();
  const t = useTranslations("notices");
  const L = useLabel();
  // 서버 렌더는 "보임"으로 그리고, 마운트 후 닫은 기록을 확인합니다 (닫은 경우에만 접힘)
  const [open, setOpen] = useState(true);
  const [ready, setReady] = useState(false);
  const [undo, setUndo] = useState(false);
  const undoT = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (notice && isDismissed(notice)) setOpen(false);
    setReady(true);
    return () => {
      clearTimeout(undoT.current);
    };
  }, [notice]);

  if (!notice || pathname.startsWith("/admin")) return null;
  const kind = NOTICE_KIND[notice.kind];
  const tone = notice.kind === "MAINT" ? "--danger" : "--accent-fill";

  const close = () => {
    setOpen(false);
    setDismissed(notice, true);
    setUndo(true);
    clearTimeout(undoT.current);
    undoT.current = setTimeout(() => setUndo(false), 5000);
  };
  const restore = () => {
    clearTimeout(undoT.current);
    setDismissed(notice, false);
    setOpen(true);
    setUndo(false);
  };

  return (
    <>
      {/* 닫을 때: 내용이 위로 살짝 빠지며 흐려지고 높이가 0 으로 접힙니다 — 아래 헤더가 부드럽게 올라옵니다 */}
      <div
        aria-hidden={!open}
        className={`grid ${ready ? "transition-[grid-template-rows] duration-[320ms] ease-lfall" : ""}`}
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            role="region"
            aria-label={t("barAria")}
            className={`border-b border-hair transition-[opacity,transform] duration-[240ms] ease-lfall ${open ? "translate-y-0 opacity-100" : "-translate-y-1.5 opacity-0"}`}
            style={{ background: `color-mix(in srgb, var(${tone}) 8%, var(--bg))` }}
          >
            <div className="mx-auto flex w-full max-w-[1280px] items-center gap-2.5 px-6 py-[9px]">
              <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-extrabold ${kind.cls}`}>{L(kind.label)}</span>
              <Link href={`/notices/${notice.noticeId}`} tabIndex={open ? 0 : -1} className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                {notice.title}
                {notice.summary && <span className="font-medium text-dim"> · {notice.summary}</span>}
              </Link>
              <Link href={`/notices/${notice.noticeId}`} tabIndex={open ? 0 : -1} className="flex-none text-[13px] font-bold text-accent">
                {t("barMore")}
              </Link>
              <button
                type="button"
                aria-label={t("barClose")}
                tabIndex={open ? 0 : -1}
                onClick={close}
                className="inline-flex h-7 w-7 flex-none items-center justify-center rounded-control text-[17px] text-dim transition-[background-color,color] duration-200 ease-lfall hover:bg-surface-2 hover:text-ink"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      </div>

      {undo && (
        <div role="status" className="fixed bottom-7 left-1/2 z-[70] -translate-x-1/2">
          <div
            className="flex items-center gap-3 rounded-control bg-ink py-2.5 pl-4 pr-2.5 shadow-[0_12px_32px_rgba(16,16,16,.25)]"
            style={{ animation: "lf-in-a .25s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <span className="text-[15px] font-semibold text-bg">{t("barClosed")}</span>
            <button
              type="button"
              onClick={restore}
              className="inline-flex h-8 items-center rounded-control px-3 text-[13px] font-extrabold text-bg"
              style={{ background: "color-mix(in srgb, var(--bg) 16%, transparent)" }}
            >
              {t("barUndo")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
