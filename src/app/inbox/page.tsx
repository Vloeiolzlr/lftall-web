import { redirect } from "next/navigation";
import { InboxBoard } from "@/components/inbox/InboxBoard";
import { ApiError, getInbox } from "@/lib/api";

export const metadata = { title: "신청함 · LFTALL" };

// 디스코드 DM 의 "확인하기" 링크: /inbox?id={신청 id}
// 로그인 안 했으면 middleware 가 /login?next=/inbox 로 보냅니다 · 쿠키는 있는데 로그인이 풀렸으면(401) 여기서 보냅니다
export default async function InboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const items = await getInbox(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(`/login?next=${encodeURIComponent(id ? `/inbox?id=${id}` : "/inbox")}`);
    throw e;
  });
  return (
    <>
      <InboxBoard initial={items} initialId={id} />
    </>
  );
}
