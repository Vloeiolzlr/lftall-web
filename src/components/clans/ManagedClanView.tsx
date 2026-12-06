import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { labelOf } from "@/i18n/labels";
import { Link } from "@/i18n/navigation";
import { ClanProfile, divisionsOf } from "@/lib/clans";
import { gameLogoOf } from "@/components/EntityAvatar";
import { LinkText } from "@/components/LinkText";

const primary =
  "inline-flex h-[46px] items-center rounded-control bg-accent-fill px-[22px] text-[15px] font-extrabold text-accent-fill-ink transition-[filter] duration-200 ease-lfall hover:brightness-95";
const primaryShadow = { boxShadow: "0 0 0 1px var(--accent-fill), 0 8px 24px color-mix(in srgb, var(--accent-fill) 30%, transparent)" };
const ghost =
  "inline-flex h-[46px] items-center rounded-control border border-hair px-[18px] text-[15px] font-bold text-ink transition-[border-color,background-color] duration-200 ease-lfall hover:border-accent-fill hover:bg-surface-2";

/** 클랜 로고(logo, lftall-api #118)가 있으면 꽉 채워서, 없으면 게임 로고 */
function Avatar({ game, logo, className }: { game: string; logo?: string; className: string }) {
  const src = logo || gameLogoOf(game);
  return (
    <span
      aria-hidden
      className={`block flex-none border border-hair bg-white bg-center bg-no-repeat ${className} ${logo ? "!bg-cover" : ""}`}
      style={{ backgroundImage: src ? `url(${src})` : undefined }}
    />
  );
}

/** 운영자가 대신 만든 미가입 클랜 (lftall-api #112) — 클랜원 · 레이팅 · 리그 · 대전 기록 없이 소개와 "가입하러 가기"만.
 *  사이트 안 가입 신청은 서버가 409 EXTERNAL_JOIN_ONLY 로 막아요 */
export async function ManagedClanView({ clan }: { clan: ClanProfile }) {
  // 문구는 messages/*.json 의 "clan" (L-2b 영어 버전, #137)
  const t = await getTranslations("clan");
  const locale = (await getLocale()) as Locale;
  const L = (v: string) => labelOf(v, locale);
  const divisions = divisionsOf(clan);
  const postingId = clan.recruiting.open ? clan.recruiting.postingId : undefined;
  return (
    <>
      <section className="relative overflow-hidden border-b border-hair bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(45% 120% at 6% 0%, color-mix(in oklch, var(--accent-fill) 14%, transparent), transparent 70%)" }}
        />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-6 sm:px-6 sm:pt-8">
          <nav aria-label={t("crumbLabel")} className="flex gap-1.5 text-[13px] text-dim">
            <Link href="/clans" className="hover:text-ink">
              {t("crumbClan")}
            </Link>
            <span aria-hidden>›</span>
            <span>{divisions.length > 1 ? t("crumbAll", { n: divisions.length }) : `${L(divisions[0].game)} · ${divisions[0].server}`}</span>
          </nav>
          <div className="mt-4 flex flex-wrap items-start gap-4 sm:gap-5">
            <Avatar game={divisions[0].game} logo={clan.logoUrl} className="h-16 w-16 rounded-card bg-[length:70%] shadow-card sm:h-24 sm:w-24 dark:shadow-card-dark" />
            <div className="min-w-[200px] flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="tabular text-[17px] font-extrabold tracking-[.04em] text-dim">[{clan.tag}]</span>
                <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{clan.name}</h1>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink">{t("crumbClan")}</span>
                {divisions.map((d) => (
                  <span key={d.game} className="tabular inline-flex items-center gap-[5px] rounded-badge border border-hair py-px pl-[3px] pr-2 text-[13px] font-semibold text-dim">
                    <Avatar game={d.game} className="h-4 w-4 rounded bg-[length:78%]" />
                    {L(d.game)} · {d.server}
                  </span>
                ))}
              </div>
              {clan.intro && (
                <p className="mt-3 max-w-[640px] whitespace-pre-line text-[15px] leading-[1.65] text-ink [text-wrap:pretty]">
                  <LinkText text={clan.intro} />
                </p>
              )}
            </div>

            <div className="grid w-full flex-none justify-items-start gap-2 sm:w-auto sm:min-w-[220px] sm:justify-items-end">
              {clan.externalJoinUrl && (
                <a href={clan.externalJoinUrl} target="_blank" rel="noopener noreferrer" className={primary} style={primaryShadow}>
                  {t("managedJoin")} ↗
                </a>
              )}
              {postingId && (
                <Link href={`/clans/recruit/${postingId}`} className={ghost}>
                  {t("managedRecruit")}
                </Link>
              )}
              <span className="text-[13px] text-dim">{t("managedJoinHint")}</span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-7">
        <section className="grid max-w-[760px] gap-2 rounded-card border border-hair bg-surface p-5 shadow-card dark:shadow-card-dark">
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t("managedTitle")}</h2>
          <p className="text-[15px] leading-[1.7] text-dim [text-wrap:pretty]">
            {t("managedBody")}
          </p>
        </section>
      </main>
    </>
  );
}
