export type AppEnvStage = "DEV" | "UAT" | "PRD";

export interface AppEnvConfig {
  stage: AppEnvStage;
  label: string;
  shortLabel: string;
  description: string;
  /** 是否允許在管理員登入頁顯示測試帳密與一鍵帶入（UAT 與 PRD 強制 false） */
  showDemoLoginHint: boolean;
  /** 是否啟用付費第三方金流（PRD 為 true；DEV 與 UAT 採純銀行匯款人工核帳） */
  enablePaidPaymentGateway: boolean;
  /** 是否在正式環境強制 HTTPS Secure Cookie */
  requireStrictHttpsCookie: boolean;
  /** 前台導覽列是否顯示環境標示徽章（PRD 正式版隱藏，維持純淨畫廊視覺） */
  showStorefrontBadge: boolean;
  /** 淺色底（登入頁／前台）徽章樣式 */
  lightBadgeClass: string;
  /** 深色底（後台左側邊欄）徽章樣式 */
  darkBadgeClass: string;
  /** 指示點顏色 */
  dotClass: string;
}

/**
 * 支援三階段環境代碼（DEV / UAT / PRD），並向下相容舊版 UAT_FREE / UAT_PAID 值
 */
const VALID_STAGES: Record<string, AppEnvStage> = {
  DEV: "DEV",
  DEVELOPMENT: "DEV",
  UAT: "UAT",
  UAT_FREE: "UAT",
  "UAT-FREE": "UAT",
  UAT_PAID: "UAT",
  "UAT-PAID": "UAT",
  PRD: "PRD",
  PROD: "PRD",
  PRODUCTION: "PRD",
};

export function resolveAppEnvStage(raw?: string | null): AppEnvStage {
  const candidate =
    raw ??
    process.env.NEXT_PUBLIC_APP_ENV ??
    process.env.APP_ENV ??
    "DEV";
  const normalized = candidate.trim().toUpperCase();
  return VALID_STAGES[normalized] ?? "DEV";
}

export function getAppEnvConfig(raw?: string | null): AppEnvConfig {
  const stage = resolveAppEnvStage(raw);
  const explicitHideHint =
    (process.env.HIDE_DEMO_LOGIN_HINT ?? "").trim().toLowerCase() === "true";

  switch (stage) {
    case "DEV":
      return {
        stage: "DEV",
        label: "開發版環境",
        shortLabel: "開發版",
        description: "本機開發與功能驗證環境（免費測試資源）",
        showDemoLoginHint:
          process.env.NODE_ENV !== "production" && !explicitHideHint,
        enablePaidPaymentGateway: false,
        requireStrictHttpsCookie: false,
        showStorefrontBadge: true,
        lightBadgeClass: "border-amber-300 bg-amber-50 text-amber-900",
        darkBadgeClass:
          "border-amber-500/40 bg-amber-500/15 text-amber-200",
        dotClass: "bg-amber-400",
      };

    case "UAT":
      return {
        stage: "UAT",
        label: "UAT 驗收測試版",
        shortLabel: "UAT 驗收",
        description:
          "驗收測試環境（Supabase Free artinto-uat・Cloudflare R2 + Images・銀行匯款人工核帳）",
        showDemoLoginHint: false, // UAT 起已徹底移除測試帳密與一鍵登入區塊
        enablePaidPaymentGateway: false,
        requireStrictHttpsCookie: false,
        showStorefrontBadge: true,
        lightBadgeClass: "border-sky-300 bg-sky-50 text-sky-900",
        darkBadgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-200",
        dotClass: "bg-sky-400",
      };

    case "PRD":
      return {
        stage: "PRD",
        label: "正式營運版",
        shortLabel: "正式版",
        description: "對外正式商業營運環境（最高安全等級與正式金流）",
        showDemoLoginHint: false, // 正式版嚴禁顯示任何測試帳密
        enablePaidPaymentGateway: true,
        requireStrictHttpsCookie: true,
        showStorefrontBadge: false,
        lightBadgeClass: "border-emerald-300 bg-emerald-50 text-emerald-900",
        darkBadgeClass:
          "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
        dotClass: "bg-emerald-400",
      };
  }
}
