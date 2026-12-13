import { getAdminInquiriesOverview } from "@/lib/inquiries";
import { InquiriesManagementClient } from "@/components/admin/InquiriesManagementClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "B2B 空間專案與委託｜ARTINTO 營運管理中心",
  description:
    "管理設計師、建案公設與飯店提交之空間選畫詢價單與藝術家風格委託工單。",
};

export default async function AdminInquiriesPage() {
  const initialData = await getAdminInquiriesOverview();
  return <InquiriesManagementClient initialData={initialData} />;
}
