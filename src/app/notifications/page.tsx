import { NotificationsBoard } from "@/components/notifications/NotificationsBoard";

export const metadata = { title: "알림 · LFTALL" };

// 로그인해야 볼 수 있어요 — middleware 가 /login?next=/notifications 로 보냅니다
export default function NotificationsPage() {
  return <NotificationsBoard />;
}
