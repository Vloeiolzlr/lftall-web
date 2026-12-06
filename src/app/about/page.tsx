import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { aboutCopy, type AboutCopy } from "@/lib/about";
import { pageMeta } from "@/lib/seo";
import { CONTACT_EMAIL, DISCORD_INVITE_URL, SITE_URL } from "@/lib/site";
import { localePath, type Locale } from "@/i18n/config";

// 서비스 소개 · 자주 묻는 질문 (8-8 AEO, #67)
// AI 검색 · 구글이 그대로 가져갈 수 있게 글은 전부 서버에서 그린 HTML 로 두고, FAQPage 구조화 데이터를 같이 냅니다.
// 문구는 src/lib/about.ts 에서 고쳐요.

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("about");
  return pageMeta({ title: t("metaTitle"), description: aboutCopy(locale).summary, path: "/about", locale });
}

// 화면 언어의 질문 · 답으로 냅니다 (영어 화면은 영어 FAQPage)
function FaqJsonLd({ faq, locale }: { faq: AboutCopy["faq"]; locale: Locale }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${SITE_URL}${localePath("/about", locale)}`,
    inLanguage: locale,
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  // </script> 로 끊기지 않게 < 를 이스케이프
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export default async function AboutPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("about");
  const copy = aboutCopy(locale);
  return (
    <>
      <FaqJsonLd faq={copy.faq} locale={locale} />
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(40% 120% at 8% 0%, color-mix(in oklch, var(--accent-fill) 16%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-8 pt-10 sm:px-6">
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-ink">{t("title")}</h1>
          <p className="mt-3 max-w-[760px] text-[17px] font-semibold leading-[1.6] text-ink [text-wrap:pretty]">{copy.summary}</p>
          {copy.intro.map((p) => (
            <p key={p} className="mt-2 max-w-[760px] text-[15px] leading-[1.7] text-dim [text-wrap:pretty]">
              {p}
            </p>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-8 sm:px-6">
        <h2 className="mb-4 text-[22px] font-extrabold tracking-tight text-ink">{t("audience")}</h2>
        <div className="grid gap-3.5 md:grid-cols-3">
          {copy.audience.map((a) => (
            <div key={a.title} className="flex flex-col rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
              <h3 className="text-[17px] font-bold text-ink">{a.title}</h3>
              <p className="mt-1.5 flex-1 text-[15px] leading-[1.6] text-dim">{a.body}</p>
              <Link
                href={a.href}
                className="mt-4 self-start text-[15px] font-semibold text-accent underline-offset-2 transition-colors duration-200 ease-lfall hover:underline"
              >
                {a.cta} →
              </Link>
            </div>
          ))}
        </div>

        <h2 className="mb-4 mt-12 text-[22px] font-extrabold tracking-tight text-ink">{t("faq")}</h2>
        <div className="grid max-w-[880px] gap-2.5">
          {copy.faq.map((f) => (
            <section key={f.q} className="rounded-control border border-hair bg-surface px-5 py-4">
              <h3 className="text-[15px] font-bold text-ink">{f.q}</h3>
              <p className="mt-1.5 whitespace-pre-line text-[15px] leading-[1.7] text-dim">{f.a}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-2.5">
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center rounded-control border border-hair bg-surface px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            {t("discord")}
          </a>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex h-11 items-center rounded-control border border-hair bg-surface px-4 text-[15px] font-semibold text-ink transition-[border-color] duration-200 ease-lfall hover:border-accent-fill"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
      </section>
    </>
  );
}
