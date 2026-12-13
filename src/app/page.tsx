import { getAdminCenterData } from "@/lib/admin";
import { getAdminUsersOverview } from "@/lib/users";
import { getAdminInquiriesOverview } from "@/lib/inquiries";
import { DashboardOverviewClient } from "@/components/admin/DashboardOverviewClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "營運總覽 Dashboard｜ARTINTO 營運管理中心",
  description:
    "即時檢視待核帳匯款訂單、B2B 空間專案與委託工單、待審核作品、本月 GMV 佣金與緊急待辦看板。",
};

export default async function AdminDashboardPage() {
  const [data, usersOverview, inquiriesOverview] = await Promise.all([
    getAdminCenterData(),
    getAdminUsersOverview(),
    getAdminInquiriesOverview(),
  ]);

  return (
    <DashboardOverviewClient
      data={data}
      pendingKycCount={usersOverview.kpis.pendingKycCount}
      inquiriesOverview={inquiriesOverview}
    />
  );
}
