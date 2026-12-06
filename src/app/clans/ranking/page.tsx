import { ClanList } from "@/components/clans/ClanList";
import { getClanList } from "@/lib/api";
import { getTranslations } from "next-intl/server";

// 문구는 messages/*.json 의 "clans" (L-2b 영어 버전, #137)
export async function generateMetadata() {
  const t = await getTranslations("clans");
  return { title: t("metaRanking") };
}

export default async function ClanRankingPage() {
  const clans = await getClanList();
  return <ClanList clans={clans} page="ranking" />;
}
