import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/config";
import { LEGAL_EFFECTIVE, PRIVACY, TERMS } from "@/lib/legal";
import { LEGAL_EFFECTIVE_EN, PRIVACY_EN, TERMS_EN } from "@/lib/legal-en";
import { KoreanOriginalLink } from "./KoreanOriginalLink";

const P = ({ items }: { items?: string[] }) =>
  items?.length ? (
    <>
      {items.map((t, i) => (
        <p key={i} className="text-[15px] leading-[1.8] text-ink [text-wrap:pretty]">
          {t}
        </p>
      ))}
    </>
  ) : null;

/** 약관 문서 공용 틀 — 넓은 화면에서는 왼쪽에 목차가 따라옵니다.
 *  영어 화면은 번역본(legal-en.ts) + 맨 위에 "한국어 원문 우선" 안내 · 원문 링크 (#145) */
export async function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("legal");
  const ko = locale === "ko";
  const doc = kind === "terms" ? (ko ? TERMS : TERMS_EN) : ko ? PRIVACY : PRIVACY_EN;
  const date = ko ? LEGAL_EFFECTIVE : LEGAL_EFFECTIVE_EN;
  const other = kind === "terms" ? { href: "/privacy", label: t("privacy") } : { href: "/terms", label: t("terms") };
  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 14%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-6 pt-7 sm:px-6 sm:pb-7 sm:pt-9">
          <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{doc.title}</h1>
          <p className="mt-2 max-w-[640px] text-[15px] leading-relaxed text-dim">{doc.intro}</p>
          {!ko && (
            <p className="mt-4 max-w-[640px] rounded-control border border-hair bg-surface-2 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
              {t("notice")} <KoreanOriginalLink href={`/${kind}`}>{t("original")}</KoreanOriginalLink>
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="tabular rounded-badge bg-accent-soft px-2 py-0.5 text-[13px] font-bold text-accent">{t("effective", { date })}</span>
            <Link href={other.href} className="text-[13px] font-bold text-dim transition-colors duration-200 ease-lfall hover:text-ink">
              {t("view", { doc: other.label })}
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto grid w-full max-w-[1280px] items-start gap-10 px-4 pb-16 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:grid-cols-[240px_minmax(0,760px)]">
        <nav aria-label={t("toc")} className="hidden lg:sticky lg:top-[88px] lg:grid lg:gap-0.5">
          <span className="mb-1.5 text-[13px] font-bold text-dim">{t("toc")}</span>
          {doc.sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-control px-2.5 py-1.5 text-[13px] font-semibold text-dim transition-colors duration-200 ease-lfall hover:bg-surface-2 hover:text-ink"
            >
              {s.title}
            </a>
          ))}
        </nav>

        <article className="grid gap-8">
          {doc.sections.map((s) => (
            <section key={s.id} id={s.id} className="grid scroll-mt-[96px] gap-3">
              <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{s.title}</h2>
              <P items={s.p} />
              {s.list && (
                <ul className="grid list-disc gap-1.5 pl-5 marker:text-dim">
                  {s.list.map((t, i) => (
                    <li key={i} className="text-[15px] leading-[1.75] text-ink [text-wrap:pretty]">
                      {t}
                    </li>
                  ))}
                </ul>
              )}
              {s.table && (
                <div className="overflow-x-auto rounded-card border border-hair">
                  <table className="w-full min-w-[520px] border-collapse text-left">
                    <thead>
                      <tr className="bg-surface-2">
                        {s.table.head.map((h) => (
                          <th key={h} className="px-3.5 py-2.5 text-[13px] font-bold text-dim">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.table.rows.map((r, i) => (
                        <tr key={i} className="border-t border-hair align-top">
                          {r.map((c, j) => (
                            <td key={j} className={`px-3.5 py-2.5 text-[15px] leading-relaxed ${j === 0 ? "whitespace-nowrap font-semibold text-ink" : "text-ink"}`}>
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <P items={s.p2} />
            </section>
          ))}
          <p className="tabular border-t border-hair pt-5 text-[13px] text-dim">{t("appliesFrom", { date })}</p>
        </article>
      </main>
    </>
  );
}
