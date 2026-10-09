import { ClanList } from "@/components/clans/ClanList";
import { getClanList } from "@/lib/api";

export const metadata = { title: "클랜 찾기 · LFTALL" };

export default async function ClanListPage() {
  const clans = await getClanList();
  return (
    <>
      <ClanList clans={clans} />
    </>
  );
}
