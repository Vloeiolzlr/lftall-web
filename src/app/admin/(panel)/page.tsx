import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { getAdminDashboard } from "@/lib/api";

export default async function AdminHomePage() {
  const data = await getAdminDashboard(null);
  return <AdminDashboard data={data} />;
}
