export type AppEnvStage = "DEV" | "UAT_FREE" | "UAT_PAID" | "PRD";

export interface AppEnvConfig {
  stage: AppEnvStage;
  label: string;
  shortLabel: string;
  description: string;
  /** 是否允許在管理員登入頁顯示測試帳密與一鍵帶入（UAT_PAID 與 PRD 強制 false） */
  showDemoLoginHint: boolean;
  /** 是否啟用付費第三方金流（UAT_PAID 與 PRD 為 true；DEV 與 UAT_FREE 採純銀行匯款人工核帳） */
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

const VALID_STAGES: Record<string, AppEnvStage> = {
  DEV: "DEV",
  DEVELOPMENT: "DEV",
  UAT_FREE: "UAT_FREE",
  "UAT-FREE": "UAT_FREE",
  UAT_PAID: "UAT_PAID",
  "UAT-PAID": "UAT_PAID",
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
        label: "DEV 開發版",
        shortLabel: "DEV",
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

    case "UAT_FREE":
      return {
        stage: "UAT_FREE",
        label: "UAT 免費封測版",
        shortLabel: "UAT-FREE",
        description: "種子藝術家與藏家封測（零月費架構・銀行匯款人工核帳）",
        showDemoLoginHint: false, // UAT 免費版起已徹底移除測試帳密與一鍵登入區塊
        enablePaidPaymentGateway: false,
        requireStrictHttpsCookie: false,
        showStorefrontBadge: true,
        lightBadgeClass: "border-sky-300 bg-sky-50 text-sky-900",
        darkBadgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-200",
        dotClass: "bg-sky-400",
      };

    case "UAT_PAID":
      return {
        stage: "UAT_PAID",
        label: "UAT 付費驗收版",
        shortLabel: "UAT-PAID",
        description: "準正式付費資源與第三方金流驗收環境（關閉測試帳密提示）",
        showDemoLoginHint: false, // 付費驗收版起強制隱藏預設測試帳密
        enablePaidPaymentGateway: true,
        requireStrictHttpsCookie: false,
        showStorefrontBadge: true,
        lightBadgeClass: "border-violet-300 bg-violet-50 text-violet-900",
        darkBadgeClass:
          "border-violet-400/40 bg-violet-500/20 text-violet-200",
        dotClass: "bg-violet-400",
      };

    case "PRD":
      return {
        stage: "PRD",
        label: "PRD 正式營運版",
        shortLabel: "PRD",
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
