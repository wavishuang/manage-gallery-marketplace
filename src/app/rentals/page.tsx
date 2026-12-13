import { getAdminCenterData } from "@/lib/admin";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "租賃與優先買斷調度中心｜ARTINTO 營運管理中心",
  description:
    "管理出租中作品 48H 優先買斷權（ROFR）、換畫物流排程與多方分潤追續權月結報表。",
};

export default async function AdminRentalsPage() {
  const data = await getAdminCenterData();
  return (
    <main className="min-h-screen bg-[#F7F5EF]">
      <AdminClient initialData={data} mode="rentals" />
    </main>
  );
}
