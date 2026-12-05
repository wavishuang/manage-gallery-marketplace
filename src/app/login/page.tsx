import { sanitizeRedirectPath } from "@/lib/auth";
import { getAppEnvConfig } from "@/lib/app-env";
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
  const envConfig = getAppEnvConfig();

  return (
    <AdminLoginClient
      redirectTo={redirectTo}
      envConfig={envConfig}
      testEmail={
        envConfig.showDemoLoginHint
          ? process.env.SUPER_ADMIN_EMAIL?.trim() || "admin@destiny-eye.com"
          : undefined
      }
      testPassword={
        envConfig.showDemoLoginHint
          ? process.env.SUPER_ADMIN_PASSWORD || "Admin@2026!"
          : undefined
      }
    />
  );
}
