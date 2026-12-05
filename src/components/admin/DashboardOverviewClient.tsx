"use client";

import Link from "next/link";
import type { AdminCenterData } from "@/lib/admin";
import { formatDateTimeZh } from "@/lib/bank-info";
import { formatNTD } from "@/types/artwork";

interface Props {
  data: AdminCenterData;
  pendingKycCount: number;
}

function getOrderCodeBadge(status: string): {
  code: string;
  label: string;
  cls: string;
} {
  if (status === "verifying") {
    return {
      code: "PROOF_SUBMITTED",
      label: "已回報後五碼・待核帳",
      cls: "bg-[#9A3412]/10 text-[#9A3412] border-[#9A3412]/30",
    };
  }
  if (status === "pending_payment") {
    return {
      code: "PENDING_TRANSFER",
      label: "待買家匯款",
      cls: "bg-amber-50 text-amber-900 border-amber-300",
    };
  }
  if (status === "paid") {
    return {
      code: "PAID_ESCROW",
      label: "已收款託管",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  return {
    code: "EXPIRED",
    label: "已取消／逾時釋出",
    cls: "bg-stone-100 text-stone-600 border-stone-200",
  };
}

export function DashboardOverviewClient({ data, pendingKycCount }: Props) {
  const proofSubmittedOrders = data.orders.filter(
    (o) => o.status === "verifying"
  );
  const pendingTransferOrders = data.orders.filter(
    (o) => o.status === "pending_payment"
  );
  const totalPendingOrders =
    proofSubmittedOrders.length + pendingTransferOrders.length;

  // 緊急待辦：優先列出「已回報後五碼待核帳」再補「待匯款」，最多顯示前 5 筆
  const urgentOrders = [...proofSubmittedOrders, ...pendingTransferOrders].slice(
    0,
    5
  );
  const urgentArtworks = data.reviewQueue.slice(0, 5);

  const publishedExhibitionsCount = data.exhibitions.filter(
    (e) => e.is_published
  ).length;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] pb-16">
      {/* 頂部頁首 */}
      <section className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A3412] font-semibold">
              OPERATIONS COMMAND DASHBOARD
            </p>
            <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold tracking-wide text-[#1C1917]">
              墨境｜營運總覽 Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E]">
              即時監控銀行匯款人工核帳、作品防掉包實拍審核、藝術租賃合約與平台 GMV 佣金分潤狀態。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/orders"
              className="rounded-full bg-[#9A3412] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#7C2D12] transition-colors"
            >
              前往匯款核帳清單 →
            </Link>
            <Link
              href="/artworks"
              className="rounded-full border border-[#1C1917] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF9F6] transition-colors"
            >
              前往防掉包審核 →
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-7 space-y-7">
        {/* 1. 頂部 4 張核心 KPI 卡片 */}
        <section
          aria-label="核心營運 KPI"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {/* KPI 1: 待核帳匯款訂單數 */}
          <Link
            href="/orders"
            className="group rounded-2xl border border-[#9A3412]/30 bg-gradient-to-br from-white to-[#9A3412]/5 p-5 space-y-2 hover:border-[#9A3412] hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9A3412] font-semibold">
                待核帳匯款訂單數
              </p>
              <span className="text-xs text-[#9A3412] group-hover:translate-x-0.5 transition-transform">
                查看 →
              </span>
            </div>
            <p className="font-serif-gallery text-3xl font-semibold text-[#9A3412]">
              {totalPendingOrders}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#57534E]">
              <span className="rounded bg-[#9A3412]/10 px-2 py-0.5 font-medium text-[#9A3412]">
                已回報後五碼 {proofSubmittedOrders.length}
              </span>
              <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900">
                待匯款 {pendingTransferOrders.length}
              </span>
            </div>
          </Link>

          {/* KPI 2: 待審核作品數 */}
          <Link
            href="/artworks"
            className="group rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-2 hover:border-[#1C1917] hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-semibold">
                待審核作品數
              </p>
              <span className="text-xs text-[#57534E] group-hover:translate-x-0.5 transition-transform">
                審核 →
              </span>
            </div>
            <p className="font-serif-gallery text-3xl font-semibold text-[#1C1917]">
              {data.kpis.underReviewCount}
            </p>
            <p className="text-[11px] text-[#57534E]">
              狀態 Under_Review · 含初次上架與二次展售
            </p>
          </Link>

          {/* KPI 3: 進行中租賃合約數 */}
          <Link
            href="/rentals"
            className="group rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-2 hover:border-[#1C1917] hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-semibold">
                進行中租賃合約數
              </p>
              <span className="text-xs text-[#57534E] group-hover:translate-x-0.5 transition-transform">
                調度 →
              </span>
            </div>
            <p className="font-serif-gallery text-3xl font-semibold text-[#1C1917]">
              {data.kpis.activeRentalsCount}
            </p>
            <p className="text-[11px] text-[#57534E]">
              待處理 48H ROFR：{data.kpis.rofrPendingCount} 件 · 租賃明細{" "}
              {data.rentalOps.length} 件
            </p>
          </Link>

          {/* KPI 4: 本月累積成交額 (GMV) 與預估平台佣金 */}
          <Link
            href="/rentals"
            className="group rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-2 hover:border-emerald-700 hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-semibold">
                本月累積成交額 (GMV)
              </p>
              <span className="text-xs text-emerald-800 group-hover:translate-x-0.5 transition-transform">
                報表 →
              </span>
            </div>
            <p className="font-serif-gallery text-2xl font-semibold text-[#1C1917]">
              {formatNTD(data.kpis.monthlyGmv)}
            </p>
            <p className="text-[11px] text-emerald-800 font-medium">
              預估平台佣金 {formatNTD(data.kpis.estimatedPlatformCommission)}
              <span className="text-[#78716C] font-normal">
                {" "}
                · 版稅 {formatNTD(data.kpis.totalArtistRoyalties)}
              </span>
            </p>
          </Link>
        </section>

        {/* 2. 中段「緊急待辦看板」（左右並排） */}
        <section
          aria-label="緊急待辦看板"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          {/* 左側：最新回報後五碼待核帳訂單（前 5 筆） */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden flex flex-col">
            <div className="border-b border-[#E7E5E4] px-5 py-4 flex items-center justify-between gap-3 bg-[#FAF9F6]/60">
              <div>
                <h2 className="font-serif-gallery text-base font-semibold text-[#1C1917]">
                  最新回報後五碼待核帳訂單
                </h2>
                <p className="text-[11px] text-[#78716C] mt-0.5">
                  優先列出 PROOF_SUBMITTED 與 PENDING_TRANSFER（前 5 筆）
                </p>
              </div>
              <Link
                href="/orders"
                className="text-xs font-medium text-[#9A3412] hover:underline whitespace-nowrap"
              >
                全部訂單 ({data.orders.length}) →
              </Link>
            </div>

            {urgentOrders.length === 0 ? (
              <div className="p-10 text-center space-y-1.5 flex-1 flex flex-col justify-center">
                <p className="font-serif-gallery text-sm font-medium text-[#1C1917]">
                  目前沒有待核帳或待匯款訂單
                </p>
                <p className="text-xs text-[#78716C]">
                  所有銀行匯款訂單均已完成人工核帳或逾時自動釋出。
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4] flex-1">
                {urgentOrders.map((ord) => {
                  const statusInfo = getOrderCodeBadge(ord.status);
                  return (
                    <div
                      key={ord.order_id}
                      className="p-4 hover:bg-[#FAF9F6]/80 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 rounded-lg bg-stone-100 border border-[#E7E5E4] overflow-hidden shrink-0">
                          {ord.artwork.primary_image_url && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={ord.artwork.primary_image_url}
                              alt={ord.artwork.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-[#1C1917]">
                              {ord.order_id}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusInfo.cls}`}
                            >
                              {statusInfo.label}
                            </span>
                          </div>
                          <p className="text-xs text-[#1C1917] font-medium truncate">
                            {ord.artwork.title} · 買家 {ord.buyer_name}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#78716C]">
                            <span className="font-mono font-semibold text-[#9A3412]">
                              {formatNTD(ord.total_amount)}
                            </span>
                            {ord.remittance_last_five ? (
                              <span className="rounded bg-[#1C1917] px-1.5 py-0.5 font-mono text-[10px] text-[#FAF9F6]">
                                後五碼 {ord.remittance_last_five}
                              </span>
                            ) : (
                              <span>尚未回報後五碼</span>
                            )}
                            <span>截止 {formatDateTimeZh(ord.payment_deadline)}</span>
                          </div>
                        </div>
                      </div>

                      <Link
                        href={`/orders/${encodeURIComponent(ord.order_id)}`}
                        className="shrink-0 rounded-full border border-[#9A3412] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#9A3412] hover:bg-[#9A3412] hover:text-white transition-colors whitespace-nowrap"
                      >
                        快速核帳 →
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 右側：最新待審核上架／二次展售作品（前 5 筆） */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden flex flex-col">
            <div className="border-b border-[#E7E5E4] px-5 py-4 flex items-center justify-between gap-3 bg-[#FAF9F6]/60">
              <div>
                <h2 className="font-serif-gallery text-base font-semibold text-[#1C1917]">
                  最新待審核上架／二次展售作品
                </h2>
                <p className="text-[11px] text-[#78716C] mt-0.5">
                  需進行原圖與現況實拍防掉包比對（前 5 筆）
                </p>
              </div>
              <Link
                href="/artworks"
                className="text-xs font-medium text-[#9A3412] hover:underline whitespace-nowrap"
              >
                全部待審 ({data.reviewQueue.length}) →
              </Link>
            </div>

            {urgentArtworks.length === 0 ? (
              <div className="p-10 text-center space-y-1.5 flex-1 flex flex-col justify-center">
                <p className="font-serif-gallery text-sm font-medium text-[#1C1917]">
                  目前所有上架作品皆已完成防掉包審核
                </p>
                <p className="text-xs text-[#78716C]">
                  當創作者提交新作品或藏家發起二次展售時，將即時顯示於此待辦看板。
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E7E5E4] flex-1">
                {urgentArtworks.map((item) => (
                  <div
                    key={item.listingId}
                    className="p-4 hover:bg-[#FAF9F6]/80 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-12 w-12 rounded-lg bg-stone-100 border border-[#E7E5E4] overflow-hidden shrink-0">
                        {item.artwork.primary_image_url && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.artwork.primary_image_url}
                            alt={item.artwork.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#1C1917]">
                            {item.artwork.artwork_id}
                          </span>
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                            {item.listingType === "Platform_Relist"
                              ? "二次展售防掉包"
                              : "原創初次上架"}
                          </span>
                        </div>
                        <p className="text-xs text-[#1C1917] font-medium truncate">
                          {item.artwork.title}
                        </p>
                        <p className="text-[11px] text-[#78716C] font-mono">
                          {formatNTD(item.price)} · 追蹤買家 {item.watcherCount} 人
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/artworks"
                      className="shrink-0 rounded-full border border-[#1C1917] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF9F6] transition-colors whitespace-nowrap"
                    >
                      前往比對 →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 3. 平台其他模組快速狀態卡 */}
        <section
          aria-label="其他管理模組狀態"
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <Link
            href="/exhibitions"
            className="rounded-2xl border border-[#E7E5E4] bg-white p-5 hover:border-[#9A3412]/50 transition-colors flex items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
                EXHIBITION CMS
              </p>
              <h3 className="font-serif-gallery text-base font-semibold text-[#1C1917]">
                文案與策展管理
              </h3>
              <p className="text-xs text-[#57534E]">
                共 {data.exhibitions.length} 檔專題（已發佈{" "}
                {publishedExhibitionsCount} 檔）
              </p>
            </div>
            <span className="text-sm text-[#9A3412]">→</span>
          </Link>

          <Link
            href="/users"
            className="rounded-2xl border border-[#E7E5E4] bg-white p-5 hover:border-[#9A3412]/50 transition-colors flex items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
                USERS &amp; KYC
              </p>
              <h3 className="font-serif-gallery text-base font-semibold text-[#1C1917]">
                人員與 KYC 管理
              </h3>
              <p className="text-xs text-[#57534E]">
                賣家名錄 {data.sellers.length} 位 · 待審 KYC {pendingKycCount} 位
              </p>
            </div>
            <span className="text-sm text-[#9A3412]">→</span>
          </Link>

          <Link
            href="/rentals"
            className="rounded-2xl border border-[#E7E5E4] bg-white p-5 hover:border-[#9A3412]/50 transition-colors flex items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
                ROFR &amp; LEDGER
              </p>
              <h3 className="font-serif-gallery text-base font-semibold text-[#1C1917]">
                租賃調度與分潤報表
              </h3>
              <p className="text-xs text-[#57534E]">
                帳務分潤明細 {data.financialLedger.length} 筆 · 可匯出 CSV
              </p>
            </div>
            <span className="text-sm text-[#9A3412]">→</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
