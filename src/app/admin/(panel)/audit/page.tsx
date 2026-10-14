import { AuditBoard } from "@/components/admin/AuditBoard";
import { getAuditLog } from "@/lib/api";

export const metadata = { title: "처리 기록 · 관리자 · LFTALL" };

// 최고관리자 전용 — 운영자가 주소로 들어오면 AdminShell 이 "권한 없음"을 보여줍니다 (서버도 403)
export default async function AdminAuditPage() {
  const entries = await getAuditLog(null);
  return <AuditBoard initial={entries} />;
}
