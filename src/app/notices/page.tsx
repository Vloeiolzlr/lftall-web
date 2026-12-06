import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPublicNotices } from "@/lib/api";
import { isNewNotice, NOTICE_KIND, NOTICE_KIND_TABS, NoticeKindCode, noticeOrder, noticeDay } from "@/lib/notices";
import { labelOf } from "@/i18n/labels";
import { pageMeta } from "@/lib/seo";
import type { Locale } from "@/i18n/config";

export async function generateMetadata() {
  const t = await getTranslations("notices");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/notices", locale: (await getLocale()) as Locale });
}

const KIND_CODES = NOTICE_KIND_TABS.map(([v]) => v);

export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind: raw } = await searchParams;
  const kind = (KIND_CODES.includes(raw as NoticeKindCode) ? raw : "ALL") as "ALL" | NoticeKindCode;
  const all = await getPublicNotices();
  const t = await getTranslations("notices");
  const locale = (await getLocale()) as Locale;
  const L = (v: string) => labelOf(v, locale);
  const list = all.filter((n) => kind === "ALL" || n.kind === kind).sort(noticeOrder);

  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-8 pt-10 sm:px-6">
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-ink">{t("title")}</h1>
          <p className="mt-2 text-[15px] text-dim">{t("subtitle")}</p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6">
        <div className="grid max-w-[880px] gap-4">
          <nav aria-label={t("kindNav")} className="flex flex-wrap gap-1.5">
            {NOTICE_KIND_TABS.map(([v, label]) => {
              const on = kind === v;
              return (
                <Link
                  key={v}
                  href={v === "ALL" ? "/notices" : `/notices?kind=${v}`}
                  aria-current={on ? "page" : undefined}
                  scroll={false}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-control border px-3.5 text-[15px] font-semibold transition-[border-color,background-color,color] duration-200 ease-lfall ${
                    on ? "border-accent-fill bg-accent-soft text-accent" : "border-hair bg-bg text-ink hover:border-accent-fill"
                  }`}
                >
                  {L(label)}
                  <span className="tabular text-[13px] font-bold opacity-80">{all.filter((n) => v === "ALL" || n.kind === v).length}</span>
                </Link>
              );
            })}
          </nav>

          <div className="overflow-hidden rounded-card border border-hair bg-bg shadow-card dark:shadow-card-dark">
            {list.map((n, i) => {
              const k = NOTICE_KIND[n.kind];
              return (
                <Link
                  key={`${kind}-${n.noticeId}`}
                  href={`/notices/${n.noticeId}`}
                  className={`flex min-w-0 items-center gap-2.5 px-4 py-3.5 transition-[background-color] sm:gap-3 sm:px-5 sm:py-4 duration-200 ease-lfall hover:bg-surface ${i ? "border-t border-hair" : ""}`}
                  style={{
                    animation: "lf-in-a .3s cubic-bezier(0.4,0,0.2,1) both",
                    animationDelay: `${Math.min(i, 8) * 28}ms`,
                    background: n.pinned ? "color-mix(in srgb, var(--accent-fill) 5%, var(--bg))" : undefined,
                  }}
                >
                  {n.pinned && <span className="flex-none text-[13px] font-extrabold text-accent">{t("pinned")}</span>}
                  <span className={`flex-none rounded-badge px-2 py-0.5 text-[13px] font-bold ${k.cls}`}>{L(k.label)}</span>
                  <span className={`min-w-0 flex-1 truncate text-[17px] text-ink ${n.pinned ? "font-bold" : "font-semibold"}`}>{n.title}</span>
                  {isNewNotice(n) && (
                    <span aria-label={t("newAria")} className="flex-none rounded-badge bg-accent-fill px-1.5 py-px text-[13px] font-extrabold text-accent-fill-ink">
                      N
                    </span>
                  )}
                  <span className="tabular flex-none text-[13px] text-dim max-sm:hidden">{noticeDay(n.publishedAt, locale)}</span>
                </Link>
              );
            })}
            {list.length === 0 && <div className="px-5 py-10 text-center text-[15px] text-dim">{t("empty")}</div>}
          </div>
          <p className="text-[13px] text-dim">
            {t("footnote")}
          </p>
        </div>
      </section>
    </>
  );
}
