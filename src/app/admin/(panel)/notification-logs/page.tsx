import { AdminNotificationLogsBoard } from "@/components/admin/AdminNotificationLogs";

export const metadata = { title: "알림 발송 기록 · 관리자 · LFTALL" };

// 알림 발송 기록 (#165, 서버 lftall-api #179) — 모든 관리자
export default function AdminNotificationLogsPage() {
  return (
    <main className="w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <AdminNotificationLogsBoard />
    </main>
  );
}
