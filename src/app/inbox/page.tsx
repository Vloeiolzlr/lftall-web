import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, type Locale } from "@/i18n/config";
import { InboxBoard } from "@/components/inbox/InboxBoard";
import { ApiError, getInbox } from "@/lib/api";

export async function generateMetadata() {
  const t = await getTranslations("inbox");
  return { title: t("metaTitle") };
}

// 디스코드 DM 의 "확인하기" 링크: /inbox?id={신청 id}
// 로그인 안 했으면 middleware 가 /login?next=/inbox 로 보냅니다 · 쿠키는 있는데 로그인이 풀렸으면(401) 여기서 보냅니다
export default async function InboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const locale = (await getLocale()) as Locale;
  const items = await getInbox(null).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) redirect(localePath(`/login?next=${encodeURIComponent(localePath(id ? `/inbox?id=${id}` : "/inbox", locale))}`, locale));
    throw e;
  });
  return (
    <>
      <InboxBoard initial={items} initialId={id} />
    </>
  );
}
