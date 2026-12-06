"use client";

import { useTranslations } from "next-intl";
import { useLabel } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { useEffect, useMemo, useState } from "react";
import { dotDate, isDismissed, isNewNotice, Notice, NOTICE_DISMISS_EVENT, NOTICE_KIND } from "@/lib/notices";

const ROTATE_MS = 5000;

// 홈 한 줄 공지 — 띠 배너 아래. 최신 3개가 5초마다 넘어갑니다.
// 상단 띠에 떠 있는 고정 공지는 빼고, 사용자가 상단 띠를 닫았으면 그 공지도 넣습니다.
export function NoticeStrip({ notices }: { notices: Notice[] }) {
  const t = useTranslations("home");
  const L = useLabel();
  const [barShown, setBarShown] = useState(true);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const pinned = notices.find((n) => n.pinned);
    const sync = () => setBarShown(!!pinned && !isDismissed(pinned));
    sync();
    window.addEventListener(NOTICE_DISMISS_EVENT, sync);
    return () => {
      window.removeEventListener(NOTICE_DISMISS_EVENT, sync);
    };
  }, [notices]);

  const pool = useMemo(() => notices.filter((n) => !(barShown && n.pinned)).slice(0, 3), [notices, barShown]);

  useEffect(() => {
    if (paused || pool.length < 2) return;
    const t = setInterval(() => setI((x) => x + 1), ROTATE_MS);
    return () => {
      clearInterval(t);
    };
  }, [paused, pool.length]);

  if (!pool.length) return null;
  const idx = i % pool.length;
  const n = pool[idx];
  const kind = NOTICE_KIND[n.kind];

  return (
    <section aria-label={t("notices")} className="mx-auto w-full max-w-[1280px] px-4 pt-4 sm:px-6">
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="flex h-12 min-w-0 items-center gap-3 rounded-control border border-hair bg-surface pl-4 pr-2"
      >
        <strong className="flex-none text-[15px] font-extrabold text-ink">{t("notice")}</strong>
        <span aria-hidden className="h-4 w-px flex-none bg-[var(--border)]" />
        <div className="relative h-6 min-w-0 flex-1 overflow-hidden" aria-live="polite">
          <Link
            key={`${n.noticeId}-${i}`}
            href={`/notices/${n.noticeId}`}
            className="absolute inset-0 flex min-w-0 items-center gap-2"
            style={{ animation: "lf-in-a .35s cubic-bezier(0.4,0,0.2,1) both" }}
          >
            <span className={`flex-none rounded-badge px-[7px] py-px text-[13px] font-bold ${kind.cls}`}>{L(kind.label)}</span>
            <span className="min-w-0 truncate text-[15px] font-semibold text-ink">{n.title}</span>
            {isNewNotice(n) && <span aria-label={t("newPost")} className="h-1.5 w-1.5 flex-none rounded-full bg-accent-fill" />}
            <span className="tabular flex-none text-[13px] text-dim max-sm:hidden">{dotDate(n.publishedAt).slice(5)}</span>
          </Link>
        </div>
        {pool.length > 1 && (
          <span className="tabular flex-none text-[13px] text-dim max-sm:hidden">
            {idx + 1} / {pool.length}
          </span>
        )}
        <Link
          href="/notices"
          className="inline-flex h-8 flex-none items-center rounded-control px-2.5 text-[13px] font-bold text-accent transition-[background-color] duration-200 ease-lfall hover:bg-accent-soft"
        >
          {t("seeAll")}
        </Link>
      </div>
    </section>
  );
}
