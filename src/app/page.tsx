import { getAdminCenterData } from "@/lib/admin";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const data = await getAdminCenterData();
  return (
    <main className="min-h-screen bg-[#FAF9F6]">
      <AdminClient initialData={data} />
    </main>
  );
}
