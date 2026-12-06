import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { localePath, type Locale } from "@/i18n/config";
import { ClanManageBoard } from "@/components/me/ClanManageBoard";
import { ApiError, getClanRecruits, getMyManagedClan } from "@/lib/api";

export async function generateMetadata() {
  const t = await getTranslations("clanManage.page");
  return { title: t("metaTitle") };
}

// 내가 클랜장·운영진인 인증 클랜을 관리합니다. 클랜원(일반)이나 클랜이 없으면 안내만 보여줍니다.
// 서버: 로그인이 풀렸으면 /login?next=/me/clan · 심사 중인 클랜은 승인 뒤부터 (서버가 404 → 안내)
export default async function MyClanPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("clanManage.page");
  const data = await getMyManagedClan(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath("/me/clan", locale))}`, locale));
    throw e;
  });
  const recruits = data ? await getClanRecruits(null, data.clan.clanId) : [];
  return (
    <>
      {data ? (
        <ClanManageBoard clan={data.clan} initialRequests={data.requests} initialRecruits={recruits} myRole={data.myRole} myPlayerId={data.myPlayerId} />
      ) : (
        <main className="mx-auto grid w-full max-w-[1280px] justify-items-start gap-3 px-4 py-16 sm:px-6">
          <h1 className="text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink">{t("noneTitle")}</h1>
          <p className="text-[15px] text-dim">{t("noneDesc")}</p>
          <Link
            href="/me/clan/new"
            className="mt-2 inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink"
          >
            {t("create")}
          </Link>
        </main>
      )}
    </>
  );
}
