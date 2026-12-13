import { getAdminCenterData } from "@/lib/admin";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "作品防掉包審核中心｜ARTINTO 營運管理中心",
  description:
    "比對初次上架原圖與二次展售現況實拍照片、查核 COA 編號並處理異常作品爭議封存。",
};

export default async function AdminArtworksPage() {
  const data = await getAdminCenterData();
  return (
    <main className="min-h-screen bg-[#F7F5EF]">
      <AdminClient initialData={data} mode="artworks" />
    </main>
  );
}
