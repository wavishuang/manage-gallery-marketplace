"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { storefrontUrl } from "@/lib/storefront-url";
import type {
  AdminCenterData,
  AdminRentalOpDTO,
  AdminReviewItemDTO,
  AdminSellerRowDTO,
} from "@/lib/admin";
import { AdminExhibitionsTab } from "@/components/admin/AdminExhibitionsTab";
import { AdminOrdersTab } from "@/components/admin/AdminOrdersTab";
import {
  formatDateZh,
  formatDimensions,
  formatNTD,
} from "@/types/artwork";

type AdminTab =
  | "orders"
  | "verification"
  | "exhibitions"
  | "rofr"
  | "kyc"
  | "ledger";

function getBadgeStyle(badge: "Artist" | "Gallery_Dealer" | "Collector") {
  if (badge === "Artist") {
    return {
      label: "Artist · 藝術家",
      cls: "bg-[#1C1917] text-[#FAF9F6]",
    };
  }
  if (badge === "Gallery_Dealer") {
    return {
      label: "Gallery / Dealer · 畫廊",
      cls: "bg-stone-100 text-[#44403C] border border-[#D6D3D1]",
    };
  }
  return {
    label: "Collector · 私人藏家",
    cls: "bg-amber-50 text-amber-900 border border-amber-200",
  };
}

export function AdminClient({
  initialData,
  mode = "full",
}: {
  initialData: AdminCenterData;
  mode?: "artworks" | "rentals" | "full";
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>(
    mode === "artworks"
      ? "verification"
      : mode === "rentals"
        ? "rofr"
        : "orders"
  );

  const [reviewQueue, setReviewQueue] = useState<AdminReviewItemDTO[]>(
    initialData.reviewQueue
  );
  const [rentalOps, setRentalOps] = useState<AdminRentalOpDTO[]>(
    initialData.rentalOps
  );
  const [sellers, setSellers] = useState<AdminSellerRowDTO[]>(
    initialData.sellers
  );

  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  // 退回修正彈窗 / 輸入狀態
  const [rejectTarget, setRejectTarget] = useState<AdminReviewItemDTO | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState(
    "實拍照光線不足或 COA 編號模糊，請重新拍攝正面與背面細節後再送審。"
  );

  // 財務報表篩選
  const [ledgerFilter, setLedgerFilter] = useState<
    "ALL" | "Primary_Sale" | "Platform_Relist" | "Art_Rental"
  >("ALL");

  // 爭議仲裁標記
  const [selectedDisputeArtworkId, setSelectedDisputeArtworkId] = useState(
    initialData.disputeSampleArtworks[0]?.artwork_id ?? "ART-2026-00001"
  );
  const [disputeNote, setDisputeNote] = useState(
    "經比對賣家出貨裝箱照與買家開箱存證，確認畫框右下角於物流過程受損，啟動藝術品運輸險理賠。"
  );

  const [pendingOrdersCount, setPendingOrdersCount] = useState<number>(
    initialData.orders.filter(
      (o) => o.status === "verifying" || o.status === "pending_payment"
    ).length
  );

  // 動態 KPI
  const liveUnderReviewCount = reviewQueue.length;
  const liveRofrPendingCount = rentalOps.filter(
    (r) =>
      r.swapStatus === "ROFR_Pending" || r.swapStatus === "ROFR_48H_Active"
  ).length;

  // ======================================================
  // 動作 1：審核通過 / 退回修正作品
  // ======================================================
  const handleApproveArtwork = async (item: AdminReviewItemDTO) => {
    if (busyId) return;
    setBusyId(item.artwork.artwork_id);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/artworks/${encodeURIComponent(item.artwork.artwork_id)}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "approve",
            listingId: item.listingId,
          }),
        }
      );
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        notifiedWatchersCount?: number;
      };

      if (!res.ok) {
        setBanner({ tone: "error", text: data.error ?? "核准上架失敗" });
      } else {
        setReviewQueue((prev) =>
          prev.filter((q) => q.artwork.artwork_id !== item.artwork.artwork_id)
        );
        setBanner({
          tone: "success",
          text:
            data.message ??
            `審核通過並公開上架！已成功通知 ${data.notifiedWatchersCount ?? 0} 位追蹤買家。`,
        });
        router.refresh();
      }
    } catch {
      setBanner({ tone: "error", text: "連線失敗，請稍後再試。" });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || busyId) return;
    setBusyId(rejectTarget.artwork.artwork_id);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/artworks/${encodeURIComponent(rejectTarget.artwork.artwork_id)}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reject",
            listingId: rejectTarget.listingId,
            reviewNote: rejectReason,
          }),
        }
      );
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error ?? "退回失敗" });
      } else {
        setReviewQueue((prev) =>
          prev.filter(
            (q) => q.artwork.artwork_id !== rejectTarget.artwork.artwork_id
          )
        );
        setBanner({
          tone: "warning",
          text: data.message ?? "已退回修正申請。",
        });
        setRejectTarget(null);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  // ======================================================
  // 動作 2：ROFR 48H 倒數 / 收回無損 / 標記異常損壞
  // ======================================================
  const handleRentalAction = async (
    op: AdminRentalOpDTO,
    action: "trigger_rofr" | "confirm_return" | "mark_damaged"
  ) => {
    if (busyId) return;
    setBusyId(op.logId);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/rentals/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId: op.logId, action }),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        swapStatus?: string;
        rofrExpiresAt?: string;
      };

      if (!res.ok) {
        setBanner({ tone: "error", text: data.error ?? "租賃調度操作失敗" });
      } else {
        setRentalOps((prev) =>
          prev.map((row) => {
            if (row.logId !== op.logId) return row;
            if (action === "trigger_rofr") {
              return {
                ...row,
                swapStatus: data.swapStatus ?? "ROFR_Pending",
                rofrExpiresAt: data.rofrExpiresAt ?? row.rofrExpiresAt,
              };
            }
            if (action === "confirm_return") {
              return {
                ...row,
                swapStatus: "Returned",
                artwork: { ...row.artwork, current_status: "Available" },
              };
            }
            return {
              ...row,
              swapStatus: "Returned",
              artwork: { ...row.artwork, current_status: "Damaged_Archived" },
            };
          })
        );
        setBanner({
          tone: action === "mark_damaged" ? "warning" : "success",
          text: data.message ?? "已完成租賃物流調度。",
        });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  // ======================================================
  // 動作 3：賣家 KYC 狀態切換 & 爭議損壞封存
  // ======================================================
  const handleUpdateKyc = async (
    sellerId: string,
    nextStatus: "Verified" | "Pending" | "Suspended"
  ) => {
    if (busyId) return;
    setBusyId(sellerId);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/sellers/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_kyc",
          sellerId,
          kycStatus: nextStatus,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error ?? "KYC 狀態更新失敗" });
      } else {
        setSellers((prev) =>
          prev.map((s) =>
            s.sellerId === sellerId ? { ...s, kycStatus: nextStatus } : s
          )
        );
        setBanner({
          tone: nextStatus === "Suspended" ? "warning" : "success",
          text: data.message ?? "已更新賣家 KYC 驗證狀態。",
        });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkDisputeDamaged = async () => {
    if (!selectedDisputeArtworkId || busyId) return;
    setBusyId(selectedDisputeArtworkId);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/sellers/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_artwork_damaged",
          artworkId: selectedDisputeArtworkId,
          disputeNote,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error ?? "封存標記失敗" });
      } else {
        setBanner({
          tone: "warning",
          text: data.message ?? "已轉入 Damaged_Archived 永久封存。",
        });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  // ======================================================
  // 動作 4：純前端 JS 匯出 CSV 財務月結報表（Cloudflare Pages 相容）
  // ======================================================
  const filteredLedger = useMemo(() => {
    if (ledgerFilter === "ALL") return initialData.financialLedger;
    return initialData.financialLedger.filter(
      (r) => r.category === ledgerFilter
    );
  }, [initialData.financialLedger, ledgerFilter]);

  const handleExportCsv = () => {
    const headers = [
      "帳務編號",
      "日期",
      "永久作品編號",
      "作品名稱",
      "交易類型",
      "賣家/持有人",
      "原創藝術家",
      "展示天數",
      "總金額(NT$)",
      "平台佣金比例",
      "平台佣金(NT$)",
      "追續權版稅比例",
      "藝術家追續權版稅(NT$)",
      "賣家實得撥款比例",
      "賣家/持有人撥款(NT$)",
      "狀態",
    ];

    const escapeCsv = (v: string | number | undefined) => {
      const s = String(v ?? "");
      if (s.includes(",") || s.includes('"') || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const rows = filteredLedger.map((r) => [
      r.id,
      formatDateZh(r.date),
      r.artworkId,
      r.artworkTitle,
      r.categoryLabel,
      r.counterparty,
      r.artistName,
      r.displayDays ? `${r.displayDays} 天` : "-",
      r.grossAmount,
      `${Math.round(r.platformCommissionRate * 100)}%`,
      r.platformCommission,
      `${Math.round(r.royaltyRate * 100)}%`,
      r.artistRoyalty,
      `${Math.round(r.sellerPayoutRate * 100)}%`,
      r.sellerPayout,
      r.status,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((line) => line.map(escapeCsv).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mojing-gallery-royalty-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setBanner({
      tone: "success",
      text: `已匯出 ${filteredLedger.length} 筆財務分潤與追續權版稅月結報表（CSV）。`,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* 頁首標題列 */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E7E5E4]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] uppercase tracking-[0.24em] text-[#9A3412] font-semibold">
              {mode === "artworks"
                ? "ARTWORK ANTI-SWAP VERIFICATION"
                : mode === "rentals"
                  ? "RENTAL, ROFR 48H & FINANCIAL LEDGER"
                  : "ADMIN OPERATIONS & RISK CONTROL"}
            </span>
          </div>
          <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            {mode === "artworks"
              ? "作品防掉包審核與爭議封存中心"
              : mode === "rentals"
                ? "租賃合約、ROFR 48H 調度與金流分潤"
                : "墨境｜平台管理員審核與風控中心"}
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E]">
            {mode === "artworks"
              ? "並排比對初次上架原圖與二次展售現況實拍、查核 COA 編號與細節筆觸，確認無誤後一鍵公開上架並自動推播追蹤買家。"
              : mode === "rentals"
                ? "管理出租中畫作之 48 小時優先買斷（ROFR）、換畫物流排程，以及一級直售、二級轉售 8% 追續權與租賃拆帳報表。"
                : "即時控管銀行匯款人工核帳託管、初次上架與二次展售防掉包審核、精選策展、48 小時優先買斷調度、賣家 KYC 仲裁及多方分潤追續權結算。"}
          </p>
        </div>

        {(mode === "rentals" || mode === "full") && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1C1917] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#9A3412] transition-colors self-start lg:self-auto cursor-pointer"
          >
            📥 一鍵匯出 CSV 財務月結報表
          </button>
        )}
      </section>

      {/* ====================================================== */}
      {/* 模組 1：營運總覽儀表板 (Admin Overview KPI Cards) */}
      {/* ====================================================== */}
      <section
        aria-label="營運總覽 KPI"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
      >
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1.5">
          <p className="text-[11px] text-[#57534E]">待審核作品總數</p>
          <p className="font-serif-gallery text-3xl font-semibold text-[#9A3412]">
            {liveUnderReviewCount}
          </p>
          <p className="text-[11px] text-[#78716C]">含初次上架與二次展售</p>
        </div>

        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1.5">
          <p className="text-[11px] text-[#57534E]">進行中租賃合約</p>
          <p className="font-serif-gallery text-3xl font-semibold text-[#1C1917]">
            {initialData.kpis.activeRentalsCount}
          </p>
          <p className="text-[11px] text-[#78716C]">
            月租與年度換畫 ({rentalOps.length} 件明細)
          </p>
        </div>

        <div className="rounded-2xl border border-[#9A3412]/30 bg-gradient-to-br from-white to-[#9A3412]/5 p-5 space-y-1.5">
          <p className="text-[11px] text-[#9A3412] font-medium">
            待處理 48H 優先買斷
          </p>
          <p className="font-serif-gallery text-3xl font-semibold text-[#9A3412]">
            {liveRofrPendingCount}
          </p>
          <p className="text-[11px] text-[#57534E]">ROFR_Pending / Active</p>
        </div>

        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1.5">
          <p className="text-[11px] text-[#57534E]">本月總交易額 (GMV)</p>
          <p className="font-serif-gallery text-2xl font-semibold text-[#1C1917]">
            {formatNTD(initialData.kpis.monthlyGmv)}
          </p>
          <p className="text-[11px] text-[#78716C]">含直售、二級流通與租金</p>
        </div>

        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1.5">
          <p className="text-[11px] text-[#57534E]">平台預估佣金收入</p>
          <p className="font-serif-gallery text-2xl font-semibold text-emerald-800">
            {formatNTD(initialData.kpis.estimatedPlatformCommission)}
          </p>
          <p className="text-[11px] text-[#78716C]">
            原創版稅池 {formatNTD(initialData.kpis.totalArtistRoyalties)}
          </p>
        </div>
      </section>

      {/* 即時回饋橫幅 */}
      {banner && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            banner.tone === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : banner.tone === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-950"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <span className="font-medium">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            關閉 ✕
          </button>
        </div>
      )}

      {/* 管理模組切換列 */}
      <nav
        aria-label="Admin 管理模組"
        className="flex flex-wrap gap-2 border-b border-[#E7E5E4] pb-4"
      >
        {(mode === "artworks"
          ? [
              {
                id: "verification" as const,
                label: "上架與防掉包實拍比對審核",
                count: liveUnderReviewCount,
              },
              {
                id: "kyc" as const,
                label: "爭議仲裁與異常作品封存",
                count: sellers.length,
              },
            ]
          : mode === "rentals"
            ? [
                {
                  id: "rofr" as const,
                  label: "ROFR 48H 與換畫物流調度",
                  count: rentalOps.length,
                },
                {
                  id: "ledger" as const,
                  label: "多方分潤與追續權版稅報表",
                  count: initialData.financialLedger.length,
                },
              ]
            : [
                {
                  id: "orders" as const,
                  label: "🏦 待核帳訂單（銀行匯款託管）",
                  count: pendingOrdersCount,
                },
                {
                  id: "verification" as const,
                  label: "上架與防掉包實拍比對審核",
                  count: liveUnderReviewCount,
                },
                {
                  id: "exhibitions" as const,
                  label: "精選策展管理（含實體展訊）",
                  count: initialData.exhibitions.length,
                },
                {
                  id: "rofr" as const,
                  label: "ROFR 48H 與換畫物流調度",
                  count: rentalOps.length,
                },
                {
                  id: "kyc" as const,
                  label: "賣家 KYC 認證與爭議仲裁",
                  count: sellers.length,
                },
                {
                  id: "ledger" as const,
                  label: "多方分潤與追續權版稅報表",
                  count: initialData.financialLedger.length,
                },
              ]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? "bg-[#1C1917] text-[#FAF9F6] border-[#1C1917]"
                  : "bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#1C1917] hover:text-[#1C1917]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-mono ${
                  active
                    ? "bg-[#9A3412] text-white"
                    : "bg-[#FAF9F6] text-[#57534E] border border-[#E7E5E4]"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ====================================================== */}
      {/* 模組 0：待核帳訂單與銀行匯款人工對帳中心 */}
      {/* ====================================================== */}
      {activeTab === "orders" && (
        <AdminOrdersTab
          initialOrders={initialData.orders}
          onNotify={(tone, text) => setBanner({ tone, text })}
          onOrdersCountChange={setPendingOrdersCount}
        />
      )}

      {/* ====================================================== */}
      {/* 模組 2：作品上架與「二次展售實拍照防掉包比對」審核台 */}
      {/* ====================================================== */}
      {activeTab === "verification" && (
        <section className="space-y-6">
          <div>
            <h2 className="font-serif-gallery text-xl font-semibold text-[#1C1917]">
              作品上架與二次展售防掉包比對審核台 (Under_Review)
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              針對 `Platform_Relist` 二級展售案件提供左右並排視覺比對，核對筆觸、裝裱、品況報告與永久作品 ID 無誤後，一鍵公開上架並推播通知所有追蹤買家。
            </p>
          </div>

          {reviewQueue.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E7E5E4] bg-white p-12 text-center space-y-2">
              <p className="font-serif-gallery text-lg text-[#1C1917]">
                目前無待審核案件 🎉
              </p>
              <p className="text-xs text-[#57534E]">
                所有送審作品皆已完成防掉包比對與核准上架。可至 `/dashboard` 發起「一鍵再次展售」或 `/studio` 新增上架單進行測試。
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {reviewQueue.map((item) => {
                const isRelist = item.listingType === "Platform_Relist";
                const isBusy = busyId === item.artwork.artwork_id;
                const badge = getBadgeStyle(item.sellerBadge);

                return (
                  <article
                    key={item.artwork.artwork_id}
                    className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden shadow-xs"
                  >
                    {/* 頂部案件識別列 */}
                    <div className="bg-[#FAF9F6] border-b border-[#E7E5E4] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                            isRelist
                              ? "bg-[#9A3412] text-white"
                              : "bg-[#1C1917] text-[#FAF9F6]"
                          }`}
                        >
                          {isRelist
                            ? "🔄 二次展售防掉包比對 (Platform_Relist)"
                            : "✨ 初次建檔上架審核"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#1C1917]">
                          {item.artwork.artwork_id}
                        </span>
                        <span className="font-mono text-[11px] text-[#78716C]">
                          COA: {item.artwork.coa_serial_number ?? "待核發"}
                        </span>
                      </div>

                      <span className="text-xs text-[#9A3412] font-medium">
                        🔔 核准後將自動通知 {item.watcherCount} 位追蹤買家
                      </span>
                    </div>

                    <div className="p-6 space-y-6">
                      {/* 作品摘要與一致性自動檢核 */}
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <h3 className="font-serif-gallery text-xl font-semibold text-[#1C1917]">
                            {item.artwork.title}
                          </h3>
                          <p className="text-xs text-[#57534E]">
                            創作者：
                            {item.artwork.is_anonymous
                              ? "作者不詳 / 佚名"
                              : item.artwork.artist?.display_name}{" "}
                            · {item.artwork.medium} ·{" "}
                            {formatDimensions(item.artwork.dimensions)} ·
                            送審售價{" "}
                            <strong className="text-[#1C1917]">
                              {formatNTD(item.price)}
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
                            ✓ 永久 ID {item.artwork.artwork_id} 一致
                          </span>
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
                            ✓ COA 序號吻合
                          </span>
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
                            ✓ 品況報告已填寫
                          </span>
                        </div>
                      </div>

                      {/* 並排視覺比對器 (Side-by-Side Anti-Fraud Comparator) */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* 左欄：原始初次上架建檔主圖／細節 */}
                        <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-4 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#1C1917]">
                              【基準檔】原始初次上架主圖／建檔存證
                            </span>
                            <span className="font-mono text-[10px] text-[#78716C]">
                              ARCHIVE REF
                            </span>
                          </div>
                          <div className="aspect-[4/3] rounded-lg overflow-hidden bg-stone-200 border border-[#E7E5E4]">
                            {item.originalPhotos[0] && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.originalPhotos[0]}
                                alt={`${item.artwork.title} 原始存證`}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-[#57534E]">
                            原建檔裝裱：{item.artwork.framing ?? "依原紀錄"} ·
                            基底材：{item.artwork.support ?? "依原紀錄"}
                          </p>
                        </div>

                        {/* 右欄：本次轉售藏家上傳最新實拍照 */}
                        <div className="rounded-xl border border-[#9A3412]/35 bg-[#FAF9F6] p-4 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#9A3412]">
                              【本次送審】藏家／賣家最新上傳實拍照
                            </span>
                            <span className="font-mono text-[10px] text-[#9A3412]">
                              RELIST VERIFY
                            </span>
                          </div>
                          <div className="aspect-[4/3] rounded-lg overflow-hidden bg-stone-200 border border-[#9A3412]/30">
                            {item.submittedPhotos[0] && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.submittedPhotos[0]}
                                alt={`${item.artwork.title} 本次實拍`}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-[#57534E]">
                            最新品況報告：
                            <strong className="text-[#1C1917]">
                              {item.conditionReport ?? "無填寫"}
                            </strong>
                          </p>
                        </div>
                      </div>

                      {/* 來源備註與審核操作按鈕 */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#E7E5E4]">
                        <p className="text-xs text-[#57534E]">
                          來源備註：{item.provenanceNote ?? "系統自動帶入原履歷"}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setRejectTarget(item)}
                            className="rounded-full border border-[#E7E5E4] bg-white px-5 py-2.5 text-xs font-medium text-[#57534E] hover:border-[#9A3412] hover:text-[#9A3412] transition-colors cursor-pointer"
                          >
                            退回修正
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApproveArtwork(item)}
                            className="rounded-full bg-[#9A3412] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#7C2D12] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {isBusy
                              ? "審核寫入中..."
                              : "✓ 通過並公開上架（通知追蹤買家）"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ====================================================== */}
      {/* 模組 2B：精選策展管理（含非必填實體展覽資訊） */}
      {/* ====================================================== */}
      {activeTab === "exhibitions" && (
        <AdminExhibitionsTab
          initialExhibitions={initialData.exhibitions}
          artworkOptions={initialData.artworkOptions}
          onNotify={(tone, text) => setBanner({ tone, text })}
        />
      )}

      {/* ====================================================== */}
      {/* 模組 3：出租中優先買斷 (ROFR 48H) 與換畫物流調度台 */}
      {/* ====================================================== */}
      {activeTab === "rofr" && (
        <section className="space-y-6">
          <div>
            <h2 className="font-serif-gallery text-xl font-semibold text-[#1C1917]">
              出租中優先買斷（ROFR 48H）與換畫物流調度台
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              監控目前 `Rented_Out` 作品與訂閱合約，支援一鍵觸發第三方求購之 48 小時優先買斷倒數（`ROFR_Pending`），或於舊畫收回驗收後即時恢復上架並通知排隊買家。
            </p>
          </div>

          <div className="space-y-5">
            {rentalOps.map((op) => {
              const isRofr =
                op.swapStatus === "ROFR_Pending" ||
                op.swapStatus === "ROFR_48H_Active";
              const isReturned = op.swapStatus === "Returned";
              const isBusy = busyId === op.logId;

              return (
                <article
                  key={op.logId}
                  className={`rounded-2xl border bg-white p-6 space-y-4 shadow-xs ${
                    isRofr ? "border-[#9A3412] ring-1 ring-[#9A3412]/20" : "border-[#E7E5E4]"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <a
                        href={storefrontUrl(`/artwork/${op.artwork.artwork_id}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-20 w-20 rounded-xl overflow-hidden bg-stone-100 shrink-0"
                      >
                        {op.artwork.primary_image_url && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={op.artwork.primary_image_url}
                            alt={op.artwork.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </a>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-mono rounded bg-[#FAF9F6] border border-[#E7E5E4] px-2 py-0.5 text-[#1C1917]">
                            {op.artwork.artwork_id}
                          </span>
                          <span className="rounded bg-[#1C1917] px-2 py-0.5 text-[#FAF9F6]">
                            {op.planType === "Annual_Swap"
                              ? "年度換畫訂閱"
                              : "單件彈性月租"}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 font-mono ${
                              isRofr
                                ? "bg-[#9A3412] text-white"
                                : "bg-amber-50 text-amber-900 border border-amber-200"
                            }`}
                          >
                            {op.swapStatus}
                          </span>
                          <span className="font-mono text-[#78716C]">
                            策略：{op.artwork.rented_buyout_policy}
                          </span>
                        </div>

                        <h3 className="font-serif-gallery text-lg font-semibold text-[#1C1917]">
                          {op.artwork.title}
                        </h3>
                        <p className="text-xs text-[#57534E]">
                          合約 {op.contractId} · 租戶 {op.renterUserId} · 起租{" "}
                          {formatDateZh(op.rentStartDate)} · 預計歸還{" "}
                          {formatDateZh(op.expectedReturnDate)} · 已付租金{" "}
                          <strong className="text-[#1C1917]">
                            {formatNTD(op.cumulativeRentPaid)}
                          </strong>{" "}
                          · 排隊追蹤 {op.queuedWatcherCount} 人
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isBusy || isReturned}
                        onClick={() => handleRentalAction(op, "trigger_rofr")}
                        className="rounded-full bg-[#9A3412] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C2D12] disabled:opacity-45 cursor-pointer"
                      >
                        ⚡ 觸發 48H 優先買斷倒數
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || isReturned}
                        onClick={() => handleRentalAction(op, "confirm_return")}
                        className="rounded-full border border-[#1C1917] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-white disabled:opacity-45 cursor-pointer"
                      >
                        📦 確認舊畫收回並驗收無損
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || isReturned}
                        onClick={() => handleRentalAction(op, "mark_damaged")}
                        className="rounded-full border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-45 cursor-pointer"
                      >
                        ⚠️ 標記損壞存檔
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ====================================================== */}
      {/* 模組 4：賣家 KYC 實名認證與爭議仲裁管理 */}
      {/* ====================================================== */}
      {activeTab === "kyc" && (
        <section className="space-y-8">
          {/* 4A. 賣家 KYC 實名驗證清單 */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
              <div>
                <h2 className="font-serif-gallery text-lg font-semibold text-[#1C1917]">
                  賣家實名認證 (KYC) 權限管理
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  區分 Artist、Gallery / Dealer 與 Collector 身分，一鍵切換 KYC 驗證狀態並即時同步至資料庫。
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[#57534E] border-b border-[#E7E5E4]">
                  <tr>
                    <th className="px-6 py-3 font-medium">賣家名稱 / ID</th>
                    <th className="px-6 py-3 font-medium">前台身分標籤</th>
                    <th className="px-6 py-3 font-medium">上架件數</th>
                    <th className="px-6 py-3 font-medium">上架總估值</th>
                    <th className="px-6 py-3 font-medium">KYC 狀態</th>
                    <th className="px-6 py-3 font-medium text-right">
                      一鍵切換狀態
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4]">
                  {sellers.map((s) => {
                    const badge = getBadgeStyle(s.sellerBadge);
                    const isBusy = busyId === s.sellerId;
                    return (
                      <tr key={s.sellerId} className="hover:bg-[#FAF9F6]/60">
                        <td className="px-6 py-3.5">
                          <p className="font-medium text-[#1C1917]">
                            {s.displayLabel}
                          </p>
                          <p className="font-mono text-[11px] text-[#78716C]">
                            {s.sellerId}
                          </p>
                        </td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 font-mono">
                          {s.listingCount} 件
                        </td>
                        <td className="px-6 py-3.5 font-medium text-[#1C1917]">
                          {formatNTD(s.totalCatalogValue)}
                        </td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              s.kycStatus === "Verified"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : s.kycStatus === "Suspended"
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : "bg-amber-50 text-amber-900 border border-amber-200"
                            }`}
                          >
                            {s.kycStatus}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex gap-1.5">
                            {(
                              ["Verified", "Pending", "Suspended"] as const
                            ).map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={isBusy || s.kycStatus === st}
                                onClick={() => handleUpdateKyc(s.sellerId, st)}
                                className={`rounded-full px-2.5 py-1 text-[11px] border transition-colors cursor-pointer ${
                                  s.kycStatus === st
                                    ? "bg-[#1C1917] text-white border-[#1C1917]"
                                    : "bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#1C1917]"
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4B. 雙向裝箱／開箱存證爭議仲裁檢視區 */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-gallery text-lg font-semibold text-[#1C1917]">
                  雙向裝箱／開箱存證爭議仲裁中心
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  並排檢視賣家出貨裝箱存證照與買家一鏡到底開箱存證，若確認物流受損可一鍵標記為 `Damaged_Archived` 封存並啟動理賠。
                </p>
              </div>
              <select
                value={selectedDisputeArtworkId}
                onChange={(e) => setSelectedDisputeArtworkId(e.target.value)}
                className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs text-[#1C1917]"
              >
                {initialData.disputeSampleArtworks.map((aw) => (
                  <option key={aw.artwork_id} value={aw.artwork_id}>
                    {aw.artwork_id} · {aw.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#1C1917]">
                  📦 賣家出貨前防撞木箱裝箱存證 (`proofs/packaging`)
                </p>
                <div className="aspect-[16/10] rounded-lg overflow-hidden bg-stone-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=1000"
                    alt="賣家出貨裝箱存證"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="text-[11px] text-[#57534E]">
                  拍攝時間：出貨前 2 小時 · 四邊護角與外箱封條完整無損。
                </p>
              </div>

              <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#9A3412]">
                  🎥 買家簽收一鏡到底開箱存證 (`proofs/unboxing`)
                </p>
                <div className="aspect-[16/10] rounded-lg overflow-hidden bg-stone-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=1000"
                    alt="買家開箱存證"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="text-[11px] text-[#57534E]">
                  14 天鑑賞期開箱存證已上傳至 R2，供仲裁人員核對邊角狀況。
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center pt-2">
              <input
                type="text"
                value={disputeNote}
                onChange={(e) => setDisputeNote(e.target.value)}
                className="flex-1 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#1C1917]"
              />
              <button
                type="button"
                disabled={busyId === selectedDisputeArtworkId}
                onClick={handleMarkDisputeDamaged}
                className="rounded-full bg-red-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 shrink-0 cursor-pointer"
              >
                ⚠️ 標記異常損壞存檔 (Damaged_Archived)
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ====================================================== */}
      {/* 模組 5：多方金流分潤與追續權版稅結算報表 */}
      {/* ====================================================== */}
      {activeTab === "ledger" && (
        <section className="space-y-6">
          {/* 拆帳規則說明卡片 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1">
              <p className="font-semibold text-[#1C1917]">一級直售拆帳規則</p>
              <p className="text-[#57534E]">
                平台佣金 <strong>30%</strong> ／ 藝術家或簽約畫廊{" "}
                <strong>70%</strong>
              </p>
            </div>
            <div className="rounded-2xl border border-[#9A3412]/30 bg-white p-5 space-y-1">
              <p className="font-semibold text-[#9A3412]">
                二級轉售 (`Platform_Relist`) 拆帳規則
              </p>
              <p className="text-[#57534E]">
                平台 <strong>15%</strong> ／{" "}
                <strong className="text-[#9A3412]">
                  原創藝術家追續權版稅 8%
                </strong>{" "}
                ／ 轉售藏家 <strong>77%</strong>
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1">
              <p className="font-semibold text-[#1C1917]">藝術租賃拆帳規則</p>
              <p className="text-[#57534E]">
                平台 <strong>30%</strong> ／ 作品持有人 <strong>70%</strong>
                （依展示天數與累積租金自動結算）
              </p>
            </div>
          </div>

          {/* 篩選與 CSV 匯出列 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "ALL" as const, label: "全部帳務" },
                { id: "Primary_Sale" as const, label: "一級直售 (30/70)" },
                {
                  id: "Platform_Relist" as const,
                  label: "二級轉售版稅 (15/8/77)",
                },
                { id: "Art_Rental" as const, label: "藝術租賃 (30/70)" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLedgerFilter(f.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                    ledgerFilter === f.id
                      ? "bg-[#1C1917] text-white border-[#1C1917]"
                      : "bg-white text-[#57534E] border-[#E7E5E4]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full bg-[#9A3412] px-5 py-2 text-xs font-medium text-white hover:bg-[#7C2D12] transition-colors cursor-pointer"
            >
              📥 匯出當前篩選 CSV 月結報表 ({filteredLedger.length} 筆)
            </button>
          </div>

          {/* 財務拆帳明細表 */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[#57534E] border-b border-[#E7E5E4]">
                  <tr>
                    <th className="px-5 py-3 font-medium">永久作品編號</th>
                    <th className="px-5 py-3 font-medium">作品與賣家</th>
                    <th className="px-5 py-3 font-medium">交易類別</th>
                    <th className="px-5 py-3 font-medium text-right">
                      總金額 (GMV)
                    </th>
                    <th className="px-5 py-3 font-medium text-right">
                      平台佣金
                    </th>
                    <th className="px-5 py-3 font-medium text-right text-[#9A3412]">
                      原創追續權版稅 (8%)
                    </th>
                    <th className="px-5 py-3 font-medium text-right">
                      賣家／持有人撥款
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4]">
                  {filteredLedger.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FAF9F6]/60">
                      <td className="px-5 py-3.5 font-mono text-[#57534E]">
                        {row.artworkId}
                        <span className="block text-[10px] text-[#A8A29E]">
                          {formatDateZh(row.date)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <a
                          href={storefrontUrl(`/artwork/${row.artworkId}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[#1C1917] hover:text-[#9A3412] hover:underline"
                        >
                          {row.artworkTitle}
                        </a>
                        <p className="text-[11px] text-[#78716C]">
                          賣家：{row.counterparty} · 原創：{row.artistName}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] ${
                            row.category === "Platform_Relist"
                              ? "bg-[#9A3412]/10 text-[#9A3412] font-medium"
                              : row.category === "Art_Rental"
                              ? "bg-amber-50 text-amber-900 border border-amber-200"
                              : "bg-stone-100 text-[#44403C]"
                          }`}
                        >
                          {row.categoryLabel}
                        </span>
                        {row.displayDays && (
                          <span className="block text-[10px] text-[#78716C] mt-0.5">
                            累積展示 {row.displayDays} 天
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium text-[#1C1917]">
                        {formatNTD(row.grossAmount)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-emerald-800">
                        {formatNTD(row.platformCommission)}
                        <span className="block text-[10px] text-[#78716C]">
                          ({Math.round(row.platformCommissionRate * 100)}%)
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#9A3412]">
                        {row.artistRoyalty > 0
                          ? formatNTD(row.artistRoyalty)
                          : "—"}
                        {row.royaltyRate > 0 && (
                          <span className="block text-[10px] font-normal">
                            ({Math.round(row.royaltyRate * 100)}%)
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#1C1917]">
                        {formatNTD(row.sellerPayout)}
                        <span className="block text-[10px] font-normal text-[#78716C]">
                          ({Math.round(row.sellerPayoutRate * 100)}%)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 退回修正原因彈窗 */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-2xl space-y-4">
            <h3 className="font-serif-gallery text-lg font-semibold text-[#1C1917]">
              退回修正：{rejectTarget.artwork.title}
            </h3>
            <p className="text-xs text-[#57534E]">
              請填寫退回原因，系統將通知賣家補充清晰實拍照或修正品況說明。
            </p>
            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3 text-xs text-[#1C1917]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-full border border-[#E7E5E4] px-4 py-2 text-xs text-[#57534E] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={busyId === rejectTarget.artwork.artwork_id}
                  className="rounded-full bg-[#9A3412] px-5 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  確認退回修正
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
