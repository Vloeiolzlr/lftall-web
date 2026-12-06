import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { ClanWarBoard } from "@/components/clans/ClanWarBoard";
import { ApiError, getClanWar } from "@/lib/api";

export async function generateMetadata() {
  const t = await getTranslations("clanWar");
  return { title: t("metaTitle") };
}

// 클랜장 · 운영진 · 게임 팀장 전용 — 로그인이 풀렸으면 /login?next=/clans/war, 관리하는 승인 클랜이 없으면(서버 404) 안내
export default async function ClanWarPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("clanWar");
  const data = await getClanWar(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/clans/war", locale))}`, locale));
    throw e;
  });
  if (!data || data.teams.length === 0)
    return (
      <main className="mx-auto grid w-full max-w-[1280px] justify-items-start gap-3 px-4 py-16 sm:px-6">
        <h1 className="text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink">{t("empty.title")}</h1>
        <p className="text-[15px] text-dim">
          {t("empty.desc")}
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          <Link href="/clans/board" className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink">
            {t("empty.board")}
          </Link>
          <Link href="/me/clan/new" className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-bold text-ink">
            {t("empty.create")}
          </Link>
        </div>
      </main>
    );
  return (
    <>
      <ClanWarBoard data={data} />
    </>
  );
}
