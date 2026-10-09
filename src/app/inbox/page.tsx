import { InboxBoard } from "@/components/inbox/InboxBoard";
import { getInbox } from "@/lib/api";

export const metadata = { title: "신청함 · LFTALL" };

// 디스코드 DM 의 "확인하기" 링크: /inbox?id={신청 id}
// 로그인 안 했으면 middleware 가 /login?next=/inbox 로 보냅니다
export default async function InboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const items = await getInbox(null);
  return (
    <>
      <InboxBoard initial={items} initialId={id} />
    </>
  );
}
