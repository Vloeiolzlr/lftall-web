import Link from "next/link";
import { redirect } from "next/navigation";
import { ClanWarBoard } from "@/components/clans/ClanWarBoard";
import { ApiError, getClanWar } from "@/lib/api";

export const metadata = { title: "클랜대전 · LFTALL" };

// 클랜장 · 운영진 · 게임 팀장 전용 — 로그인이 풀렸으면 /login?next=/clans/war, 관리하는 승인 클랜이 없으면(서버 404) 안내
export default async function ClanWarPage() {
  const data = await getClanWar(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect("/login?next=/clans/war");
    throw e;
  });
  if (!data || data.teams.length === 0)
    return (
      <main className="mx-auto grid w-full max-w-[1280px] justify-items-start gap-3 px-4 py-16 sm:px-6">
        <h1 className="text-[26px] font-extrabold sm:text-[32px] tracking-[-0.03em] text-ink">클랜대전을 진행할 팀이 없어요</h1>
        <p className="text-[15px] text-dim">
          클랜장 · 운영진이나 게임 팀장만 클랜대전 화면을 볼 수 있어요. 심사 중인 클랜은 운영팀 승인 뒤부터 대전을 할 수 있어요.
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          <Link href="/clans/board" className="inline-flex h-[46px] items-center rounded-control bg-accent-fill px-5 text-[15px] font-extrabold text-accent-fill-ink">
            대전 게시판 보기
          </Link>
          <Link href="/me/clan/new" className="inline-flex h-[46px] items-center rounded-control border border-hair px-5 text-[15px] font-bold text-ink">
            클랜 만들기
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
