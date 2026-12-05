import { sanitizeRedirectPath } from "@/lib/auth";
import { AdminLoginClient } from "@/components/auth/AdminLoginClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "管理員登入｜墨境營運中樞",
  description: "墨境畫廊獨立管理後台身份驗證入口。",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const params = await searchParams;
  const redirectTo = sanitizeRedirectPath(params.redirect);
  // 測試階段預設顯示測試帳密提示；正式上線時可在 .env.local 設定 HIDE_DEMO_LOGIN_HINT="true" 關閉
  const showTestHint = process.env.HIDE_DEMO_LOGIN_HINT !== "true";

  return (
    <AdminLoginClient
      redirectTo={redirectTo}
      showTestHint={showTestHint}
      testEmail={
        showTestHint
          ? process.env.SUPER_ADMIN_EMAIL?.trim() || "admin@destiny-eye.com"
          : undefined
      }
      testPassword={
        showTestHint
          ? process.env.SUPER_ADMIN_PASSWORD || "Admin@2026!"
          : undefined
      }
    />
  );
}
