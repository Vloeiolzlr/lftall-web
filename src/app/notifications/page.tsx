import { getTranslations } from "next-intl/server";
import { NotificationsBoard } from "@/components/notifications/NotificationsBoard";

export async function generateMetadata() {
  const t = await getTranslations("notifications");
  return { title: t("metaTitle") };
}

// 로그인해야 볼 수 있어요 — middleware 가 /login?next=/notifications 로 보냅니다
export default function NotificationsPage() {
  return <NotificationsBoard />;
}
