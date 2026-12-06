import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ThemeSync } from "@/components/ThemeSync";

export async function generateMetadata() {
  const t = await getTranslations("errorPage");
  return { title: t("nfMeta") };
}

// 없는 주소 · notFound() 호출 시 표시됩니다. 푸터는 layout.tsx 에서 그립니다.
// 숫자는 워드마크(LFT | ALL)와 같은 구성 — 굵은 40 · 청록 바 · 가는 4.
export default async function NotFound() {
  const t = await getTranslations("errorPage");
  return (
    <>
      {/* notFound() 로 들어오면 다크모드가 풀려서 다시 적용 */}
      <ThemeSync />
      <main className="relative flex flex-1 items-center overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 90% at 12% 10%, color-mix(in srgb, var(--accent-fill) 22%, transparent), transparent 70%), radial-gradient(45% 80% at 88% 90%, color-mix(in srgb, var(--accent-fill) 14%, transparent), transparent 70%)",
          }}
        />

        <div className="relative mx-auto w-full max-w-[1280px] px-6 pb-28 pt-[88px]">
          <div role="img" aria-label="404" className="nf-in flex items-center gap-[22px] leading-none">
            <span className="tabular text-[132px] font-black tracking-[-0.06em] text-ink">40</span>
            <span className="nf-bar h-[104px] w-1.5 rounded-sm bg-accent-fill" />
            <span className="tabular text-[132px] font-extralight tracking-[-0.04em] text-ink">4</span>
          </div>

          <h1 className="nf-in mt-8 text-[32px] font-extrabold tracking-[-0.03em] text-ink [animation-delay:120ms]">
            {t("nfTitle")}
          </h1>
          <p className="nf-in mt-3 max-w-[520px] text-[15px] leading-[1.7] text-dim [animation-delay:200ms] [text-wrap:pretty]">
            {t("nfBody")}
          </p>

          <div className="nf-in mt-8 [animation-delay:280ms]">
            <Link
              href="/"
              className="inline-flex h-12 items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-bold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95"
              style={{
                boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 28px color-mix(in srgb, var(--accent-fill) 35%, transparent)",
              }}
            >
              {t("home")}
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
