"use client";

import Link from "next/link";
import type { AdminCenterData } from "@/lib/admin";
import type { AdminInquiriesOverview } from "@/lib/inquiries";
import { formatDateTimeZh } from "@/lib/bank-info";
import { formatNTD } from "@/types/artwork";

interface Props {
  data: AdminCenterData;
  pendingKycCount: number;
  inquiriesOverview: AdminInquiriesOverview;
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
      cls: "bg-[#C63D2F]/10 text-[#C63D2F] border-[#C63D2F]/30",
    };
  }
  if (status === "pending_payment") {
    return {
      code: "PENDING_TRANSFER",
      label: "待買家匯款",
      cls: "bg-[#2A5C6A]/10 text-[#2A5C6A] border-[#2A5C6A]/30",
    };
  }
  if (status === "paid") {
    return {
      code: "PAID_ESCROW",
      label: "已收款・7 天託管中",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  return {
    code: "EXPIRED",
    label: "已取消／逾時釋出",
    cls: "bg-[#E8E6E1] text-[#5C6360] border-[#DDDAD3]",
  };
}

export function DashboardOverviewClient({
  data,
  pendingKycCount,
  inquiriesOverview,
}: Props) {
  const proofSubmittedOrders = data.orders.filter(
    (o) => o.status === "verifying"
  );
  const pendingTransferOrders = data.orders.filter(
    (o) => o.status === "pending_payment"
  );
  const totalPendingOrders =
    proofSubmittedOrders.length + pendingTransferOrders.length;

  const urgentOrders = [...proofSubmittedOrders, ...pendingTransferOrders].slice(
    0,
    5
  );
  const urgentArtworks = data.reviewQueue.slice(0, 3);
  const urgentInquiries = inquiriesOverview.inquiries
    .filter(
      (i) =>
        i.status === "PENDING_CONTACT" || i.status === "PROPOSAL_IN_PROGRESS"
    )
    .slice(0, 3);

  const publishedExhibitionsCount = data.exhibitions.filter(
    (e) => e.is_published
  ).length;

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#1E1E20] pb-16">
      {/* 頂部頁首 */}
      <section className="border-b border-[#DDDAD3] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#2A5C6A] font-semibold">
              ARTINTO OPERATIONS COMMAND CENTER
            </p>
            <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold tracking-wide text-[#0B3D36]">
              墨白朱青｜營運總覽 Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6360]">
              即時監控銀行匯款 7 天鑑賞期人工核帳、B2B 空間專案與藝術家委託工單、作品防掉包實拍審核與本月成交額分潤。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/orders"
              className="rounded-full bg-[#C63D2F] px-4 py-2 text-xs font-medium text-[#F7F5EF] hover:bg-[#A83226] transition-colors"
            >
              前往匯款核帳清單 →
            </Link>
            <Link
              href="/inquiries"
              className="rounded-full border border-[#2A5C6A] bg-white px-4 py-2 text-xs font-medium text-[#2A5C6A] hover:bg-[#2A5C6A] hover:text-[#F7F5EF] transition-colors"
            >
              處理 B2B 空間專案 →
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
            className="group rounded-2xl border border-[#C63D2F]/35 bg-gradient-to-br from-white to-[#C63D2F]/5 p-5 space-y-2 hover:border-[#C63D2F] hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] tracking-[0.12em] text-[#C63D2F] font-semibold">
                待核帳匯款訂單數
              </p>
              <span className="text-xs text-[#C63D2F] group-hover:translate-x-0.5 transition-transform">
                核帳 →
              </span>
            </div>
            <p className="font-serif-gallery text-3xl font-semibold text-[#C63D2F] font-tabular">
              {totalPendingOrders}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C6360] font-tabular">
              <span className="rounded bg-[#C63D2F]/10 px-2 py-0.5 font-medium text-[#C63D2F]">
                已回報後五碼 {proofSubmittedOrders.length}
              </span>
              <span className="rounded bg-[#E8E6E1] px-2 py-0.5 text-[#1E1E20]">
                待匯款 {pendingTransferOrders.length}
              </span>
            </div>
          </Link>

          {/* KPI 2: 待處理 B2B 空間專案／委託單數 */}
          <Link
            href="/inquiries"
            className="group rounded-2xl border border-[#2A5C6A]/35 bg-gradient-to-br from-white to-[#2A5C6A]/5 p-5 space-y-2 hover:border-[#2A5C6A] hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] tracking-[0.12em] text-[#2A5C6A] font-semibold">
                待處理 B2B 空間專案／委託
              </p>
              <span className="text-xs text-[#2A5C6A] group-hover:translate-x-0.5 transition-transform">
                跟進 →
              </span>
            </div>
            <p className="font-serif-gallery text-3xl font-semibold text-[#2A5C6A] font-tabular">
              {inquiriesOverview.kpis.pendingCount +
                inquiriesOverview.kpis.inProgressCount}
            </p>
            <p className="text-[11px] text-[#5C6360] font-tabular">
              待聯繫 {inquiriesOverview.kpis.pendingCount} 件 · 提案中{" "}
              {inquiriesOverview.kpis.inProgressCount} 件 · 已成交{" "}
              {inquiriesOverview.kpis.closedWonCount} 件
            </p>
          </Link>

          {/* KPI 3: 待審核上架／二次展售作品數 */}
          <Link
            href="/artworks"
            className="group rounded-2xl border border-[#DDDAD3] bg-white p-5 space-y-2 hover:border-[#0B3D36] hover:shadow-sm transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] tracking-[0.12em] text-[#5C6360] font-semibold">
                待審核上架／二次展售作品
              </p>
              <span className="text-xs text-[#0B3D36] group-hover:translate-x-0.5 transition-transform">
                審核 →
              </span>
            </div>
            <p className="font-serif-gallery text-3xl font-semibold text-[#0B3D36] font-tabular">
              {data.kpis.underReviewCount}
            </p>
            <p className="text-[11px] text-[#5C6360]">
              Under_Review · 防掉包實拍比對待審
            </p>
          </Link>

          {/* KPI 4: 本月累積成交額 (GMV) 與預估平台佣金 */}
          <Link
            href="/rentals"
            className="group rounded-2xl border border-[#0B3D36] bg-[#0B3D36] text-[#F7F5EF] p-5 space-y-2 hover:bg-[#082F29] transition-all"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] tracking-[0.12em] text-[#E8E6E1]/80 font-semibold">
                本月累積成交額 (GMV)
              </p>
              <span className="text-xs text-[#F7F5EF] group-hover:translate-x-0.5 transition-transform">
                報表 →
              </span>
            </div>
            <p className="font-serif-gallery text-2xl font-semibold text-[#F7F5EF] font-tabular">
              {formatNTD(data.kpis.monthlyGmv)}
            </p>
            <p className="text-[11px] text-[#E8E6E1]/90 font-tabular">
              預估佣金 {formatNTD(data.kpis.estimatedPlatformCommission)}
              <span className="text-[#E8E6E1]/70">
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
          <div className="rounded-2xl border border-[#DDDAD3] bg-white overflow-hidden flex flex-col">
            <div className="border-b border-[#DDDAD3] px-5 py-4 flex items-center justify-between gap-3 bg-[#F7F5EF]/70">
              <div>
                <h2 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                  最新回報後五碼待核帳訂單
                </h2>
                <p className="text-[11px] text-[#5C6360] mt-0.5">
                  優先列出已回報後五碼待核帳與待匯款訂單（前 5 筆）
                </p>
              </div>
              <Link
                href="/orders"
                className="text-xs font-medium text-[#C63D2F] hover:underline whitespace-nowrap font-tabular"
              >
                全部訂單 ({data.orders.length}) →
              </Link>
            </div>

            {urgentOrders.length === 0 ? (
              <div className="p-10 text-center space-y-1.5 flex-1 flex flex-col justify-center">
                <p className="font-serif-gallery text-sm font-medium text-[#0B3D36]">
                  目前沒有待核帳或待匯款訂單
                </p>
                <p className="text-xs text-[#5C6360]">
                  所有銀行匯款訂單均已完成人工核帳或逾時自動釋出。
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#DDDAD3] flex-1">
                {urgentOrders.map((ord) => {
                  const statusInfo = getOrderCodeBadge(ord.status);
                  return (
                    <div
                      key={ord.order_id}
                      className="p-4 hover:bg-[#F7F5EF]/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 rounded-lg bg-[#E8E6E1] border border-[#DDDAD3] overflow-hidden shrink-0">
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
                            <span className="font-mono text-xs font-semibold text-[#0B3D36] font-tabular">
                              {ord.order_id}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusInfo.cls}`}
                            >
                              {statusInfo.label}
                            </span>
                          </div>
                          <p className="text-xs text-[#1E1E20] font-medium truncate">
                            {ord.artwork.title} · 買家 {ord.buyer_name}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5C6360] font-tabular">
                            <span className="font-mono font-semibold text-[#C63D2F]">
                              {formatNTD(ord.total_amount)}
                            </span>
                            {ord.remittance_last_five ? (
                              <span className="rounded bg-[#0B3D36] px-1.5 py-0.5 font-mono text-[10px] text-[#F7F5EF]">
                                後五碼 {ord.remittance_last_five}
                              </span>
                            ) : (
                              <span>尚未回報後五碼</span>
                            )}
                            <span>
                              截止 {formatDateTimeZh(ord.payment_deadline)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <Link
                        href={`/orders/${encodeURIComponent(ord.order_id)}`}
                        className="shrink-0 rounded-full border border-[#C63D2F] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#C63D2F] hover:bg-[#C63D2F] hover:text-[#F7F5EF] transition-colors whitespace-nowrap"
                      >
                        匯款詳情 →
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 右側：最新 B2B 空間選畫需求與待審核作品 */}
          <div className="space-y-6">
            {/* B2B 空間專案與委託待辦 */}
            <div className="rounded-2xl border border-[#DDDAD3] bg-white overflow-hidden">
              <div className="border-b border-[#DDDAD3] px-5 py-4 flex items-center justify-between gap-3 bg-[#F7F5EF]/70">
                <div>
                  <h2 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                    最新 B2B 空間選畫與風格委託需求
                  </h2>
                  <p className="text-[11px] text-[#5C6360] mt-0.5">
                    設計師／建案空間詢價與藝術家客製委託（待聯繫與提案中）
                  </p>
                </div>
                <Link
                  href="/inquiries"
                  className="text-xs font-medium text-[#2A5C6A] hover:underline whitespace-nowrap font-tabular"
                >
                  全部工單 ({inquiriesOverview.kpis.totalCount}) →
                </Link>
              </div>

              {urgentInquiries.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#5C6360]">
                  目前所有 B2B 空間專案與委託工單均已完成處理。
                </div>
              ) : (
                <div className="divide-y divide-[#DDDAD3]">
                  {urgentInquiries.map((inq) => (
                    <div
                      key={inq.inquiry_id}
                      className="p-4 hover:bg-[#F7F5EF]/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-[#0B3D36] font-tabular">
                            {inq.inquiry_id}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              inq.inquiry_type === "B2B_SPATIAL"
                                ? "bg-[#2A5C6A] text-[#F7F5EF]"
                                : "bg-[#0B3D36] text-[#F7F5EF]"
                            }`}
                          >
                            {inq.inquiry_type === "B2B_SPATIAL"
                              ? "B2B 空間"
                              : "風格委託"}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#1E1E20] truncate">
                          {inq.firm_name || inq.contact_name} · {inq.space_type}
                        </p>
                        <p className="text-[11px] text-[#5C6360] truncate font-tabular">
                          預算：{inq.budget_range}
                        </p>
                      </div>
                      <Link
                        href="/inquiries"
                        className="shrink-0 rounded-full border border-[#2A5C6A] bg-white px-3 py-1.5 text-[11px] font-medium text-[#2A5C6A] hover:bg-[#2A5C6A] hover:text-[#F7F5EF] transition-colors whitespace-nowrap"
                      >
                        檢視工單 →
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 待審核上架／二次展售作品 */}
            <div className="rounded-2xl border border-[#DDDAD3] bg-white overflow-hidden">
              <div className="border-b border-[#DDDAD3] px-5 py-4 flex items-center justify-between gap-3 bg-[#F7F5EF]/70">
                <div>
                  <h2 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                    待審核上架／二次展售作品
                  </h2>
                  <p className="text-[11px] text-[#5C6360] mt-0.5">
                    原圖與現況實拍防掉包比對待審清單
                  </p>
                </div>
                <Link
                  href="/artworks"
                  className="text-xs font-medium text-[#C63D2F] hover:underline whitespace-nowrap font-tabular"
                >
                  全部待審 ({data.reviewQueue.length}) →
                </Link>
              </div>

              {urgentArtworks.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#5C6360]">
                  目前所有上架作品皆已完成防掉包實拍審核。
                </div>
              ) : (
                <div className="divide-y divide-[#DDDAD3]">
                  {urgentArtworks.map((item) => (
                    <div
                      key={item.listingId}
                      className="p-4 hover:bg-[#F7F5EF]/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-11 w-11 rounded-lg bg-[#E8E6E1] border border-[#DDDAD3] overflow-hidden shrink-0">
                          {item.artwork.primary_image_url && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={item.artwork.primary_image_url}
                              alt={item.artwork.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <span className="font-mono text-[11px] font-semibold text-[#0B3D36] font-tabular">
                            {item.artwork.artwork_id}
                          </span>
                          <p className="text-xs text-[#1E1E20] font-medium truncate">
                            {item.artwork.title}
                          </p>
                          <p className="text-[11px] text-[#5C6360] font-tabular">
                            {formatNTD(item.price)} · 追蹤 {item.watcherCount} 人
                          </p>
                        </div>
                      </div>
                      <Link
                        href="/artworks"
                        className="shrink-0 rounded-full border border-[#0B3D36] bg-white px-3 py-1.5 text-[11px] font-medium text-[#0B3D36] hover:bg-[#0B3D36] hover:text-[#F7F5EF] transition-colors whitespace-nowrap"
                      >
                        比對 →
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. 平台其他模組快速狀態卡 */}
        <section
          aria-label="其他管理模組狀態"
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <Link
            href="/exhibitions"
            className="rounded-2xl border border-[#DDDAD3] bg-white p-5 hover:border-[#0B3D36] transition-colors flex items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="text-[11px] tracking-[0.14em] text-[#2A5C6A] font-medium">
                策展專題系統 CMS
              </p>
              <h3 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                文案與策展管理
              </h3>
              <p className="text-xs text-[#5C6360] font-tabular">
                共 {data.exhibitions.length} 檔專題（已發佈{" "}
                {publishedExhibitionsCount} 檔）
              </p>
            </div>
            <span className="text-sm text-[#C63D2F]">→</span>
          </Link>

          <Link
            href="/users"
            className="rounded-2xl border border-[#DDDAD3] bg-white p-5 hover:border-[#0B3D36] transition-colors flex items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="text-[11px] tracking-[0.14em] text-[#2A5C6A] font-medium">
                人員權限與實名中心
              </p>
              <h3 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                人員與 KYC 管理
              </h3>
              <p className="text-xs text-[#5C6360] font-tabular">
                賣家名錄 {data.sellers.length} 位 · 待審 KYC {pendingKycCount} 位
              </p>
            </div>
            <span className="text-sm text-[#C63D2F]">→</span>
          </Link>

          <Link
            href="/rentals"
            className="rounded-2xl border border-[#DDDAD3] bg-white p-5 hover:border-[#0B3D36] transition-colors flex items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="text-[11px] tracking-[0.14em] text-[#2A5C6A] font-medium">
                Phase 2 租賃與分潤中心
              </p>
              <h3 className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                租賃與 ROFR 調度
              </h3>
              <p className="text-xs text-[#5C6360] font-tabular">
                進行中合約 {data.kpis.activeRentalsCount} 筆 · 帳務明細{" "}
                {data.financialLedger.length} 筆
              </p>
            </div>
            <span className="text-sm text-[#C63D2F]">→</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
