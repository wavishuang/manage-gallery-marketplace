import { getAdminUsersOverview } from "@/lib/users";
import { UsersManagementClient } from "@/components/admin/UsersManagementClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "人員管理與權限控管中心｜ARTINTO 營運管理中心",
  description:
    "審核藝術家、畫廊與藏家實名認證（KYC）、設定特邀專屬佣金費率、管理異常帳號停權與內部策展／審核團隊權限。",
};

export default async function AdminUsersPage() {
  const initialData = await getAdminUsersOverview();
  return <UsersManagementClient initialData={initialData} />;
}
