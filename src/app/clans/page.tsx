import { ClanList } from "@/components/clans/ClanList";
import { getClanList } from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

// 문구는 messages/*.json 의 "clans" (L-2b 영어 버전, #137)
export async function generateMetadata() {
  const t = await getTranslations("clans");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/clans", locale: (await getLocale()) as Locale });
}

export default async function ClanListPage() {
  const clans = await getClanList();
  return (
    <>
      <ClanList clans={clans} />
    </>
  );
}
