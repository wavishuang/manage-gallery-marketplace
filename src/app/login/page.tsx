import { sanitizeRedirectPath } from "@/lib/auth";
import { getAppEnvConfig } from "@/lib/app-env";
import { AdminLoginClient } from "@/components/auth/AdminLoginClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "管理員登入｜墨白朱青營運中樞",
  description: "墨白朱青 ARTINTO獨立管理後台身份驗證入口。",
};

/**
 * 嚴格於伺服器端判定是否允許渲染「一鍵填入測試帳密」區塊：
 * - 只要處於 NODE_ENV === 'production' 建置環境，一律回傳 false。
 * - 只要 APP_ENV 為 UAT（含舊稱 UAT_FREE / UAT_PAID）或 PRD，一律回傳 false。
 * - 僅當非 production 且 (APP_ENV === 'DEV' 或未設定 APP_ENV 且 NODE_ENV === 'development') 時才允許。
 */
function canRenderDevQuickLogin(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  if ((process.env.HIDE_DEMO_LOGIN_HINT ?? "").trim().toLowerCase() === "true") {
    return false;
  }
  const rawAppEnv = process.env.APP_ENV?.trim().toUpperCase();
  if (rawAppEnv) {
    return rawAppEnv === "DEV";
  }
  return process.env.NODE_ENV === "development";
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const params = await searchParams;
  const redirectTo = sanitizeRedirectPath(params.redirect);
  const envConfig = getAppEnvConfig();

  const allowDevQuickLogin = canRenderDevQuickLogin();
  const devEmail = process.env.SUPER_ADMIN_EMAIL?.trim();
  const devPassword = process.env.SUPER_ADMIN_PASSWORD;

  // 非 DEV 環境一律傳遞 null，確保帳密字串與測試區塊完全不出現在 HTML 與 Client Bundle 中
  const demoCredentials =
    allowDevQuickLogin && devEmail && devPassword
      ? { email: devEmail, password: devPassword }
      : null;

  return (
    <AdminLoginClient
      redirectTo={redirectTo}
      envConfig={envConfig}
      demoCredentials={demoCredentials}
    />
  );
}
