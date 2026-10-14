import { AuditBoard } from "@/components/admin/AuditBoard";
import { getAuditLog } from "@/lib/api";

export const metadata = { title: "처리 기록 · 관리자 · LFTALL" };

// 최고관리자 전용 — 운영자가 주소로 들어오면 AdminShell 이 "권한 없음"을 보여줍니다 (서버도 403)
export default async function AdminAuditPage() {
  // 화면의 처음 거르기(최근 30일)와 같게 받아 둡니다
  const entries = await getAuditLog(null, { range: "30" });
  return <AuditBoard initial={entries} />;
}
