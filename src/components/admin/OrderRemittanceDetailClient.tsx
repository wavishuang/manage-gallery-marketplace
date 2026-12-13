"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BANK_REMITTANCE_INFO, formatDateTimeZh } from "@/lib/bank-info";
import type { EnrichedAdminOrderDTO } from "@/lib/order-finance";
import { formatNTD } from "@/types/artwork";

interface Props {
  initialOrder: EnrichedAdminOrderDTO;
}

const ARTWORK_STATUS_LABELS: Record<string, string> = {
  Available: "可購買",
  Reserved: "保留中（待匯款）",
  Sold: "已售出",
  Rented_Out: "出租中",
  In_Collection: "私人收藏中",
  Under_Review: "審核中",
  Damaged_Archived: "異常封存",
};

function getStatusDisplay(status: EnrichedAdminOrderDTO["status"]): {
  label: string;
  cls: string;
  summary: string;
} {
  switch (status) {
    case "pending_payment":
      return {
        label: "待買家匯款",
        cls: "bg-[#2A5C6A]/10 text-[#2A5C6A] border-[#2A5C6A]/30",
        summary: "作品已鎖定保留，等待買家於繳款期限內匯款並回報帳號後五碼。",
      };
    case "verifying":
      return {
        label: "已回報後五碼・待人工核帳",
        cls: "bg-[#C63D2F]/10 text-[#C63D2F] border-[#C63D2F]/30",
        summary:
          "買家已提交匯款帳號後五碼，請比對玉山銀行專案託管帳戶入帳明細後執行下方核帳操作。",
      };
    case "paid":
      return {
        label: "已確認入帳・7 天鑑賞期託管中",
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
        summary:
          "已完成網銀入帳核實，資金進入 7 天鑑賞期履約託管（Escrow），並已通知賣家裝箱出貨。",
      };
    case "cancelled":
      return {
        label: "已取消／逾時釋出",
        cls: "bg-[#E8E6E1] text-[#5C6360] border-[#DDDAD3]",
        summary: "此筆訂單已取消或逾時未入帳，對應畫作庫存已自動釋出為可購買。",
      };
  }
}

export function OrderRemittanceDetailClient({ initialOrder }: Props) {
  const router = useRouter();
  const [order, setOrder] = useState<EnrichedAdminOrderDTO>(initialOrder);
  const [reviewNote, setReviewNote] = useState(
    initialOrder.admin_review_note ?? ""
  );
  const [submittingAction, setSubmittingAction] = useState<
    "verify" | "expire" | null
  >(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const statusMeta = getStatusDisplay(order.status);
  const isFinalized = order.status === "paid" || order.status === "cancelled";

  const handleReconcile = async (action: "verify" | "expire") => {
    const confirmMsg =
      action === "verify"
        ? `確定已於玉山銀行專案託管帳戶核對到 ${formatNTD(
            order.total_amount
          )}（後五碼：${
            order.remittance_last_five ?? "無"
          }）入帳，並進入 7 天鑑賞期託管（Escrow）與通知賣家出貨？`
        : `確定將訂單 ${order.order_id} 標記為「逾時未入帳／駁回」，並將作品 ${order.artwork.artwork_id} 釋出恢復為可購買狀態？`;

    if (!window.confirm(confirmMsg)) return;

    setSubmittingAction(action);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.order_id)}/verify-payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            note: reviewNote.trim() || undefined,
          }),
        }
      );

      const data = (await res.json()) as {
        order?: EnrichedAdminOrderDTO;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error ?? "核帳請求失敗");
      }

      if (data.order) {
        setOrder((prev) => ({
          ...data.order!,
          finance: prev.finance,
        }));
        setReviewNote(data.order.admin_review_note ?? "");
      }

      setFeedback({
        tone: "success",
        text: data.message ?? "核帳作業已完成。",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "核帳作業失敗，請稍後再試。",
      });
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#1E1E20] pb-20">
      {/* 頂部麵包屑與訂單狀態列 */}
      <section className="border-b border-[#DDDAD3] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#5C6360]">
              <Link href="/orders" className="hover:text-[#C63D2F] font-medium">
                ← 返回買賣與匯款清單
              </Link>
              <span>/</span>
              <span className="font-mono text-[#0B3D36] font-semibold font-tabular">
                {order.order_id}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  order.finance.tradeType === "RENTAL"
                    ? "bg-[#2A5C6A]/10 text-[#2A5C6A] border border-[#2A5C6A]/30"
                    : "bg-[#F7F5EF] text-[#0B3D36] border border-[#DDDAD3]"
                }`}
              >
                {order.finance.tradeTypeLabel}
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.cls}`}
              >
                {statusMeta.label}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#0B3D36]">
              匯款對帳憑證與 7 天託管核帳詳情
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6360]">
              {statusMeta.summary}
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
              feedback.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-[#C63D2F]/35 bg-[#C63D2F]/10 text-[#A83226]"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* 左右雙欄主體 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 左欄（7 欄）：買家匯款與對帳憑證 */}
          <div className="lg:col-span-7 space-y-5">
            <section className="rounded-2xl border border-[#DDDAD3] bg-white p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#DDDAD3] pb-3">
                <div>
                  <p className="text-[11px] tracking-[0.18em] text-[#C63D2F] font-semibold">
                    匯款憑證與人工對帳
                  </p>
                  <h2 className="font-serif-gallery text-lg font-semibold text-[#0B3D36] mt-0.5">
                    買家匯款與對帳憑證
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#5C6360] font-tabular">
                  {order.order_id}
                </span>
              </div>

              {/* 帳號後五碼顯眼區塊 */}
              <div className="rounded-2xl border border-[#C63D2F]/30 bg-gradient-to-br from-[#F7F5EF] to-[#C63D2F]/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold tracking-wider text-[#C63D2F]">
                    買家填寫之匯款帳號後五碼
                  </p>
                  <p className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.22em] text-[#0B3D36] font-tabular">
                    {order.remittance_last_five ?? "尚未回報"}
                  </p>
                </div>

                <div className="space-y-1 sm:text-right text-xs">
                  <p className="text-[#5C6360]">回報匯款時間</p>
                  <p className="font-mono font-semibold text-[#1E1E20] font-tabular">
                    {formatDateTimeZh(order.remittance_reported_at)}
                  </p>
                </div>
              </div>

              {/* 關鍵時間與對帳欄位 */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3.5">
                  <dt className="text-[11px] text-[#5C6360]">下單建立時間</dt>
                  <dd className="font-mono font-semibold text-[#1E1E20] mt-1 font-tabular">
                    {formatDateTimeZh(order.created_at)}
                  </dd>
                </div>

                <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3.5">
                  <dt className="text-[11px] text-[#5C6360]">
                    48 小時繳款截止時限
                  </dt>
                  <dd className="font-mono font-semibold text-[#C63D2F] mt-1 font-tabular">
                    {formatDateTimeZh(order.payment_deadline)}
                  </dd>
                </div>

                <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3.5 sm:col-span-2">
                  <dt className="text-[11px] text-[#5C6360]">
                    買家匯款備註／轉帳帳號資訊
                  </dt>
                  <dd className="text-xs text-[#1E1E20] mt-1 leading-relaxed">
                    {order.remittance_note || "買家未填寫額外匯款備註。"}
                  </dd>
                </div>
              </dl>

              {/* 匯款截圖檢視 */}
              <div className="rounded-xl border border-dashed border-[#DDDAD3] bg-[#F7F5EF] p-4 space-y-2">
                <p className="text-[11px] font-semibold text-[#5C6360]">
                  匯款截圖／水單附件
                </p>
                {order.finance.proofImageUrl ? (
                  <div className="overflow-hidden rounded-lg border border-[#DDDAD3] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={order.finance.proofImageUrl}
                      alt="買家匯款水單截圖"
                      className="max-h-72 w-full object-contain"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[#5C6360]">
                    本筆訂單由買家提交帳號後五碼回報（無附圖截圖），請直接與下方玉山銀行專案託管專戶網銀入帳明細進行核對。
                  </p>
                )}
              </div>
            </section>

            {/* 平台收款銀行帳戶對照資訊 */}
            <section className="rounded-2xl border border-[#DDDAD3] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#DDDAD3] pb-3">
                <h3 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                  平台收款銀行帳戶對照資訊（專案託管專戶）
                </h3>
                <span className="rounded-full bg-[#0B3D36] px-2.5 py-0.5 text-[10px] text-[#F7F5EF]">
                  7 天履約託管
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <dt className="text-[11px] text-[#5C6360]">收款銀行與代碼</dt>
                  <dd className="font-semibold text-[#1E1E20] mt-0.5">
                    ({BANK_REMITTANCE_INFO.bankCode}){" "}
                    {BANK_REMITTANCE_INFO.bankName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#5C6360]">專案託管帳號</dt>
                  <dd className="font-mono font-semibold text-[#C63D2F] mt-0.5 font-tabular">
                    {BANK_REMITTANCE_INFO.accountNumber}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] text-[#5C6360]">收款戶名</dt>
                  <dd className="font-semibold text-[#0B3D36] mt-0.5">
                    {BANK_REMITTANCE_INFO.accountHolder}
                  </dd>
                </div>
              </dl>
            </section>

            {/* 買家聯絡與藝術物流配送資訊 */}
            <section className="rounded-2xl border border-[#DDDAD3] bg-white p-5 sm:p-6 space-y-4">
              <h3 className="font-serif-gallery text-base font-semibold text-[#0B3D36] border-b border-[#DDDAD3] pb-3">
                買家聯絡與藝術物流配送資訊
              </h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <dt className="text-[11px] text-[#5C6360]">買家姓名／帳號</dt>
                  <dd className="font-medium text-[#1E1E20] mt-0.5">
                    {order.buyer_name}（
                    <span className="font-mono text-[#5C6360]">
                      {order.buyer_user_id}
                    </span>
                    ）
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#5C6360]">聯絡信箱／電話</dt>
                  <dd className="font-mono text-[#1E1E20] mt-0.5">
                    {order.buyer_email}
                    {order.buyer_phone ? ` · ${order.buyer_phone}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#5C6360]">物流配送方式</dt>
                  <dd className="font-medium text-[#1E1E20] mt-0.5">
                    {order.shipping_label}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#5C6360]">收件地址</dt>
                  <dd className="text-[#1E1E20] mt-0.5">
                    {order.shipping_address}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* 右欄（5 欄）：訂單金額與三方分潤明細 */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-2xl border border-[#DDDAD3] bg-white p-5 space-y-4">
              <p className="text-[11px] tracking-[0.18em] text-[#2A5C6A] font-semibold">
                託管作品資訊
              </p>
              <div className="flex items-start gap-3.5">
                <div className="h-20 w-20 rounded-xl bg-[#E8E6E1] border border-[#DDDAD3] overflow-hidden shrink-0">
                  {order.artwork.primary_image_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={order.artwork.primary_image_url}
                      alt={order.artwork.title}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 space-y-1 text-xs">
                  <p className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                    {order.artwork.title}
                  </p>
                  <p className="text-[#5C6360]">
                    藝術家：{order.artwork.artist_name}
                  </p>
                  <p className="text-[11px] text-[#5C6360]">
                    <span className="font-mono font-tabular">
                      {order.artwork.artwork_id}
                    </span>{" "}
                    · 狀態：
                    {ARTWORK_STATUS_LABELS[order.artwork.current_status] ??
                      order.artwork.current_status}
                  </p>
                  {order.artwork.coa_serial_number && (
                    <p className="font-mono text-[11px] text-[#5C6360] font-tabular">
                      雙語 COA 證書編號：{order.artwork.coa_serial_number}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 應收金額與三方拆帳分潤明細 */}
            <section className="rounded-2xl border border-[#DDDAD3] bg-white p-5 sm:p-6 space-y-5">
              <div className="border-b border-[#DDDAD3] pb-3">
                <p className="text-[11px] tracking-[0.18em] text-[#C63D2F] font-semibold">
                  交易金額與三方拆帳明細
                </p>
                <h2 className="font-serif-gallery text-lg font-semibold text-[#0B3D36] mt-0.5">
                  訂單金額與分潤明細
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-[#5C6360]">
                  <span>
                    {order.finance.tradeType === "RENTAL"
                      ? "租賃租金基準"
                      : "作品典藏定價"}
                  </span>
                  <span className="font-mono font-medium text-[#1E1E20] font-tabular">
                    {formatNTD(order.artwork_price)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5C6360]">
                  <span>
                    {order.finance.tradeType === "RENTAL"
                      ? "租賃保證押金／物流費"
                      : "標準防護包材盒專車運費與全險"}
                  </span>
                  <span className="font-mono font-medium text-[#1E1E20] font-tabular">
                    {formatNTD(order.shipping_fee)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#DDDAD3] pt-3 text-sm font-semibold">
                  <span className="text-[#0B3D36]">網銀應實收總金額</span>
                  <span className="font-mono text-xl text-[#C63D2F] font-tabular">
                    {formatNTD(order.total_amount)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[#0B3D36]">
                    預估三方拆帳金額（依作品定價計算）
                  </p>
                  <span className="rounded bg-white border border-[#DDDAD3] px-2 py-0.5 text-[10px] text-[#2A5C6A] font-medium">
                    {order.finance.listingTypeLabel}
                  </span>
                </div>

                <div className="space-y-2 pt-1 font-tabular">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5C6360]">
                      平台佣金（
                      {(order.finance.platformCommissionRate * 100).toFixed(1)}%
                      {order.finance.customCommissionApplied
                        ? " · 特邀專屬費率"
                        : ""}
                      ）
                    </span>
                    <span className="font-mono font-semibold text-[#0B3D36]">
                      {formatNTD(order.finance.platformCommissionAmount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#5C6360]">
                      原創藝術家追續權版稅（
                      {(order.finance.artistRoyaltyRate * 100).toFixed(0)}%）
                    </span>
                    <span className="font-mono font-semibold text-[#2A5C6A]">
                      {formatNTD(order.finance.artistRoyaltyAmount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#DDDAD3] pt-2">
                    <span className="font-medium text-[#1E1E20]">
                      賣家實得淨額（
                      {(order.finance.sellerPayoutRate * 100).toFixed(1)}% ·{" "}
                      {order.finance.sellerDisplayName}）
                    </span>
                    <span className="font-mono font-semibold text-[#1E1E20]">
                      {formatNTD(order.finance.sellerPayoutAmount)}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#5C6360] leading-relaxed pt-1">
                  ※ 確認入帳後，賣家實得款項與藝術家追續權版稅將鎖定於 7 天鑑賞期履約託管帳戶（Escrow），待買家簽收滿 7 天無爭議後自動排程撥款。
                </p>
              </div>
            </section>
          </div>
        </div>

        {/* 底部核帳操作區 */}
        <section className="rounded-2xl border border-[#DDDAD3] bg-white p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DDDAD3] pb-3">
            <div>
              <h2 className="font-serif-gallery text-lg font-semibold text-[#0B3D36]">
                財務人工核帳操作與稽核紀錄
              </h2>
              <p className="text-xs text-[#5C6360]">
                所有核帳操作皆會寫入不可竄改之作品流轉履歷並同步更新畫作庫存狀態。
              </p>
            </div>
            {order.paid_at && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-mono text-emerald-800 font-tabular">
                核帳入帳時間：{formatDateTimeZh(order.paid_at)}
              </span>
            )}
            {order.cancelled_at && (
              <span className="rounded-full bg-[#E8E6E1] border border-[#DDDAD3] px-3 py-1 text-[11px] font-mono text-[#5C6360] font-tabular">
                取消釋出時間：{formatDateTimeZh(order.cancelled_at)}
              </span>
            )}
          </div>

          {isFinalized ? (
            <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-4 space-y-2 text-xs">
              <p className="font-semibold text-[#0B3D36]">
                本筆訂單已完成核帳結案（{statusMeta.label}）
              </p>
              <p className="text-[#5C6360] leading-relaxed">
                審核備註：{order.admin_review_note || "無額外備註。"}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-verify-note"
                  className="block text-xs font-medium text-[#0B3D36]"
                >
                  財務核帳備註（選填，將記錄於訂單與作品流轉履歷）
                </label>
                <textarea
                  id="admin-verify-note"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="例如：已核對玉山網銀入帳紀錄，後五碼與實收金額相符，啟動 7 天鑑賞期託管並通知賣家安排標準防護包材盒出貨。"
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3 text-xs text-[#1E1E20] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => handleReconcile("verify")}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#C63D2F] px-6 py-3 text-xs sm:text-sm font-semibold text-[#F7F5EF] hover:bg-[#A83226] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submittingAction === "verify"
                    ? "核帳入帳處理中..."
                    : "✅ 確認網銀入帳（進入 7 天鑑賞期託管 Escrow）"}
                </button>

                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={() => handleReconcile("expire")}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#0B3D36]/40 bg-white px-5 py-3 text-xs sm:text-sm font-medium text-[#1E1E20] hover:border-[#C63D2F] hover:text-[#C63D2F] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submittingAction === "expire"
                    ? "取消釋出處理中..."
                    : "❌ 逾時未入帳／駁回並釋出作品"}
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
