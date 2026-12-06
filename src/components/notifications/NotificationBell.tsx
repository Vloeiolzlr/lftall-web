"use client";

import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useLocaleRouter } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { AppNotification, NOTIFICATION_KIND, notificationTime } from "@/lib/notifications";
import { markAllRead, markRead, useNotifications } from "@/lib/notification-store";

/** 알림 한 줄 — 헤더 목록 · 전체 페이지 공용 타일 */
export function NotificationTile({ n, size = "sm" }: { n: AppNotification; size?: "sm" | "lg" }) {
  const t = useTranslations("notifications");
  const k = NOTIFICATION_KIND[n.kind];
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-control font-extrabold tracking-[-0.02em] ${k.cls} ${
        size === "lg" ? "h-10 w-10 text-[13px]" : "h-9 w-9 text-[12px]"
      }`}
    >
      {t(`tile.${n.kind}`)}
    </span>
  );
}

export function NotificationBell() {
  const { items, unread } = useNotifications();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useLocaleRouter();
  const t = useTranslations("notifications");
  const locale = useLocale() as "ko" | "en";

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (n: AppNotification) => {
    markRead(n.id);
    setOpen(false);
    router.push(n.href);
  };

  return (
    // 1024px 미만에서는 static — 알림 창이 헤더 오른쪽 끝에 맞춰 붙어 화면 밖으로 안 나가요
    <div ref={wrap} className="relative max-lg:static">
      <button
        type="button"
        aria-label={unread ? t("bellAriaNew", { n: unread }) : t("title")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-control border text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill ${
          open ? "border-accent-fill bg-accent-soft" : "border-hair"
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="tabular absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-accent-fill px-[5px] text-center text-[12px] font-extrabold leading-4 text-accent-fill-ink shadow-[0_0_0_2px_var(--bg)]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("title")}
          className="absolute -right-2 top-[calc(100%+12px)] z-30 w-[380px] max-w-[calc(100vw-32px)] origin-top-right max-lg:right-4 max-lg:top-[calc(100%+4px)] overflow-hidden rounded-card border border-hair bg-bg shadow-[0_16px_40px_rgba(16,16,16,.16)]"
          style={{ animation: "lf-menu .18s cubic-bezier(0.4,0,0.2,1) both" }}
        >
          <div className="flex items-center gap-2 border-b border-hair px-4 py-3.5">
            <strong className="text-[17px] font-extrabold text-ink">{t("title")}</strong>
            {unread > 0 && <span className="tabular rounded-badge bg-accent-soft px-[7px] py-px text-[13px] font-extrabold text-accent">{t("newCount", { n: unread })}</span>}
            <button
              type="button"
              onClick={markAllRead}
              disabled={!unread}
              className="ml-auto px-0.5 py-1 text-[13px] font-bold text-ink transition-colors duration-200 ease-lfall hover:text-accent disabled:cursor-default disabled:text-dim"
            >
              {t("readAll")}
            </button>
          </div>
          <div className="max-h-[min(440px,calc(100dvh-200px))] overflow-y-auto">
            {items.slice(0, 6).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n)}
                className={`grid w-full grid-cols-[36px_minmax(0,1fr)_auto] items-start gap-3 border-b border-hair px-4 py-3 text-left transition-colors duration-200 ease-lfall hover:bg-surface-2 ${
                  n.unread ? "bg-[color-mix(in_srgb,var(--accent-fill)_6%,var(--bg))]" : ""
                }`}
              >
                <NotificationTile n={n} />
                <span className="min-w-0">
                  <span className={`block text-[15px] leading-[1.45] text-ink [overflow-wrap:anywhere] ${n.unread ? "font-bold" : "font-medium"}`}>{n.title}</span>
                  <span className="tabular mt-0.5 block text-[13px] text-dim">
                    {t(`kind.${n.kind}`)} · {notificationTime(n.at, new Date(), locale)}
                  </span>
                </span>
                {n.unread && <span aria-label={t("unread")} className="mt-[7px] h-2 w-2 rounded-full bg-accent-fill" />}
              </button>
            ))}
            {items.length === 0 && <div className="px-4 py-8 text-center text-[15px] text-dim">{t("bellEmpty")}</div>}
          </div>
          <Link
            href="/notifications"
            className="flex h-[46px] items-center justify-center bg-surface text-[15px] font-bold text-accent transition-colors duration-200 ease-lfall hover:bg-surface-2"
          >
            {t("seeAll")}
          </Link>
        </div>
      )}
    </div>
  );
}
