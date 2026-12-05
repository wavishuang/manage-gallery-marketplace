import { getAdminCenterData } from "@/lib/admin";
import { getAdminUsersOverview } from "@/lib/users";
import { DashboardOverviewClient } from "@/components/admin/DashboardOverviewClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "營運總覽 Dashboard｜墨境平台管理後台",
  description:
    "即時檢視待核帳匯款訂單、待審核作品、進行中租賃合約、本月 GMV 佣金與緊急待辦看板。",
};

export default async function AdminDashboardPage() {
  const [data, usersOverview] = await Promise.all([
    getAdminCenterData(),
    getAdminUsersOverview(),
  ]);

  return (
    <DashboardOverviewClient
      data={data}
      pendingKycCount={usersOverview.kpis.pendingKycCount}
    />
  );
}
