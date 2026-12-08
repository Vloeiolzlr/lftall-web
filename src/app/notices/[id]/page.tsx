import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublicNotice, getPublicNotices } from "@/lib/api";
import { NOTICE_KIND, noticeDay } from "@/lib/notices";
import { LinkText } from "@/components/LinkText";
import { labelOf } from "@/i18n/labels";
import { pageMeta, snippet } from "@/lib/seo";
import type { Locale } from "@/i18n/config";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [n, t, locale] = await Promise.all([getPublicNotice(id), getTranslations("notices"), getLocale()]);
  if (!n) return { title: t("metaTitle") };
  return pageMeta({
    title: t("metaDetailTitle", { title: n.title }),
    // 요약이 없으면 본문 앞부분 — 모든 공지가 같은 설명이던 것 (#172)
    description: n.summary || snippet(n.body, 150) || t("metaDescription"),
    path: `/notices/${n.noticeId}`,
    locale: locale as Locale,
  });
}

export default async function NoticeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [notice, all] = await Promise.all([getPublicNotice(id), getPublicNotices()]);
  if (!notice) notFound();
  const t = await getTranslations("notices");
  const locale = (await getLocale()) as Locale;
  const L = (v: string) => labelOf(v, locale);
  const day = (s: string) => noticeDay(s, locale);

  // 이전·다음 글은 게시일 순 (고정 여부와 무관)
  const order = [...all].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const i = order.findIndex((n) => n.noticeId === notice.noticeId);
  const newer = order[i - 1];
  const older = order[i + 1];
  const kind = NOTICE_KIND[notice.kind];

  return (
    <>
      <div className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-8 sm:px-6" style={{ animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both" }}>
        <article className="max-w-[880px]">
          <nav aria-label={t("crumbAria")} className="flex items-center gap-1.5 text-[13px] text-dim">
            <Link href="/notices" className="hover:text-ink">
              {t("title")}
            </Link>
            <span aria-hidden>›</span>
            <Link href={`/notices?kind=${notice.kind}`} className="hover:text-ink">
              {L(kind.label)}
            </Link>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={`rounded-badge px-[9px] py-[3px] text-[13px] font-bold ${kind.cls}`}>{L(kind.label)}</span>
            {notice.pinned && <span className="text-[13px] font-extrabold text-accent">{t("pinnedNotice")}</span>}
          </div>
          <h1 className="mt-3 text-[24px] font-extrabold leading-[1.3] sm:text-[32px] tracking-[-0.03em] text-ink [text-wrap:pretty]">{notice.title}</h1>
          <div className="tabular mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 border-b border-hair pb-5 text-[13px] text-dim">
            <span>{t("postedOn", { date: day(notice.publishedAt) })}</span>
            <span>{t("team")}</span>
          </div>

          {notice.info?.length ? (
            <dl className="mt-6 grid gap-2 rounded-card bg-surface-2 px-[18px] py-4">
              {notice.info.map((f) => (
                <div key={f.k} className="flex gap-3 text-[15px]">
                  <dt className="w-14 flex-none font-bold text-dim">{L(f.k)}</dt>
                  <dd className="tabular text-ink">{f.v}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="mt-6 whitespace-pre-line text-[16px] leading-[1.8] sm:text-[17px] text-ink [text-wrap:pretty]">
            <LinkText text={notice.body} />
          </div>

          <div className="mt-10 grid border-t border-hair">
            {(
              [
                [t("newer"), newer],
                [t("older"), older],
              ] as const
            ).map(([label, n]) =>
              n ? (
                <Link
                  key={label}
                  href={`/notices/${n.noticeId}`}
                  className="flex min-w-0 items-center gap-3.5 border-b border-hair px-1 py-3.5 transition-[background-color] duration-200 ease-lfall hover:bg-surface"
                >
                  <span className="w-12 flex-none whitespace-nowrap text-[13px] font-bold text-dim">{label}</span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{n.title}</span>
                  <span className="tabular flex-none text-[13px] text-dim">{day(n.publishedAt)}</span>
                </Link>
              ) : null
            )}
          </div>

          <Link
            href="/notices"
            className="mt-6 inline-flex h-11 items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2"
          >
            {t("backToList")}
          </Link>
        </article>
      </div>
    </>
  );
}
