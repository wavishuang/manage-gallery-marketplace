export const BANK_REMITTANCE_INFO = {
  bankName: "玉山銀行（信義分行）",
  bankCode: "808",
  accountNumber: "0892-940-016888",
  accountHolder: "墨白朱青藝術股份有限公司（ARTINTO）",
  escrowNote:
    "此帳戶為 7 天鑑賞期履約資金託管（Escrow）專戶，請於下單後 48 小時內完成轉帳並回報帳號後五碼，管理員人工核帳確認後即啟動標準防護包材盒專車出貨。",
  paymentWindowHours: 48,
} as const;

export const CHECKOUT_SHIPPING_OPTIONS = [
  {
    id: "art-van",
    label: "台灣本島專業藝術專車（防撞木箱＋全險）",
    fee: 1500,
  },
  {
    id: "white-glove",
    label: "雙北白手套專人到府掛畫定位",
    fee: 2800,
  },
  {
    id: "asia-air",
    label: "亞洲國際防撞木箱空運（日/港/星）",
    fee: 8500,
  },
  {
    id: "gallery-pickup",
    label: "台北預約現場鑑賞自取",
    fee: 0,
  },
] as const;

export type OrderStatusValue =
  | "pending_payment"
  | "verifying"
  | "paid"
  | "cancelled";

export type PaymentMethodValue = "bank_transfer" | "credit_card";

export interface OrderDTO {
  order_id: string;
  artwork_id: string;
  buyer_user_id: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  shipping_address: string;
  shipping_label: string;
  artwork_price: number;
  shipping_fee: number;
  total_amount: number;
  payment_method: PaymentMethodValue;
  status: OrderStatusValue;
  payment_deadline: string;
  remittance_last_five: string | null;
  remittance_reported_at: string | null;
  remittance_note: string | null;
  admin_review_note: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  artwork: {
    artwork_id: string;
    title: string;
    artist_name: string;
    primary_image_url: string | null;
    medium: string;
    current_status: string;
    coa_serial_number: string | null;
  };
}

export function getOrderStatusMeta(status: OrderStatusValue): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  desc: string;
} {
  switch (status) {
    case "pending_payment":
      return {
        label: "待匯款（畫作已為您保留）",
        shortLabel: "待匯款",
        badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
        desc: "請於截止時間前完成銀行匯款，並填寫匯款帳號後五碼提交核帳。",
      };
    case "verifying":
      return {
        label: "已回報後五碼，待管理員人工核帳",
        shortLabel: "待人工核帳",
        badgeClass: "bg-sky-50 text-sky-900 border-sky-300",
        desc: "已收到您的匯款回報，財務專員將於 1 個工作日內核對入帳紀錄。",
      };
    case "paid":
      return {
        label: "核帳通過／已收款（進入 7 天鑑賞期託管與待出貨）",
        shortLabel: "已收款・7 天託管中",
        badgeClass: "bg-emerald-50 text-emerald-900 border-emerald-300",
        desc: "已確認款項入帳並完成作品典藏鎖定，現正安排標準防護包材盒專車出貨。",
      };
    case "cancelled":
      return {
        label: "已取消／逾時釋出",
        shortLabel: "已取消",
        badgeClass: "bg-[#E8E6E1] text-[#5C6360] border-[#DDDAD3]",
        desc: "此訂單因逾時未匯款或核帳未通過而取消，畫作已自動釋出恢復可購買狀態。",
      };
  }
}

export function formatDateTimeZh(iso: string | null | undefined): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  // 固定以 UTC+8（台北時間）格式化，確保 SSR 與瀏覽器端字元 100% 一致無 hydration mismatch
  const taipei = new Date(parsed.getTime() + 8 * 60 * 60 * 1000);
  const y = taipei.getUTCFullYear();
  const m = String(taipei.getUTCMonth() + 1).padStart(2, "0");
  const d = String(taipei.getUTCDate()).padStart(2, "0");
  const hh = String(taipei.getUTCHours()).padStart(2, "0");
  const mm = String(taipei.getUTCMinutes()).padStart(2, "0");
  return `${y}/${m}/${d} ${hh}:${mm}`;
}
