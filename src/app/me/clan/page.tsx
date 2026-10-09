import Link from "next/link";
import { ClanManageBoard } from "@/components/me/ClanManageBoard";
import { getMyManagedClan } from "@/lib/api";

export const metadata = { title: "클랜 관리 · LFTALL" };

// 내가 클랜장·운영진인 클랜을 관리합니다. 클랜원(일반)이나 클랜이 없으면 안내만 보여줍니다.
// TODO: 세션이 없으면 /login?next=/me/clan
export default async function MyClanPage() {
  const data = await getMyManagedClan(null);
  return (
    <>
      {data ? (
        <ClanManageBoard clan={data.clan} initialRequests={data.requests} myRole={data.myRole} myPlayerId={data.myPlayerId} />
      ) : (
        <main className="mx-auto grid w-full max-w-[1280px] justify-items-start gap-3 px-6 py-16">
          <h1 className="text-[32px] font-extrabold tracking-[-0.03em] text-ink">관리할 클랜이 없어요</h1>
          <p className="text-[15px] text-dim">클랜장이나 운영진만 클랜 관리 화면을 볼 수 있어요.</p>
          <Link
            href="/me/clan/new"
            className="mt-2 inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink"
          >
            클랜 만들기
          </Link>
        </main>
      )}
    </>
  );
}
