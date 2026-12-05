"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateTimeZh } from "@/lib/bank-info";
import type { EnrichedAdminOrderDTO } from "@/lib/order-finance";
import { formatNTD } from "@/types/artwork";

type OrderFilterTab =
  | "ALL"
  | "pending_payment"
  | "verifying"
  | "paid"
  | "cancelled";

interface Props {
  initialOrders: EnrichedAdminOrderDTO[];
}

function getDisplayStatusBadge(status: EnrichedAdminOrderDTO["status"]): {
  code: string;
  label: string;
  cls: string;
} {
  switch (status) {
    case "pending_payment":
      return {
        code: "PENDING_TRANSFER",
        label: "待匯款",
        cls: "bg-amber-50 text-amber-900 border-amber-300",
      };
    case "verifying":
      return {
        code: "PROOF_SUBMITTED",
        label: "已回報後五碼待核帳",
        cls: "bg-[#9A3412]/10 text-[#9A3412] border-[#9A3412]/30",
      };
    case "paid":
      return {
        code: "PAID_ESCROW",
        label: "已收款託管 (14天)",
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "cancelled":
      return {
        code: "EXPIRED",
        label: "已取消／逾時釋出",
        cls: "bg-stone-100 text-stone-600 border-stone-200",
      };
  }
}

export function OrdersListClient({ initialOrders }: Props) {
  const router = useRouter();
  const [orders, setOrders] = useState<EnrichedAdminOrderDTO[]>(initialOrders);
  const [activeTab, setActiveTab] = useState<OrderFilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [releasingExpired, setReleasingExpired] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const counts = useMemo(
    () => ({
      ALL: orders.length,
      pending_payment: orders.filter((o) => o.status === "pending_payment")
        .length,
      verifying: orders.filter((o) => o.status === "verifying").length,
      paid: orders.filter((o) => o.status === "paid").length,
      cancelled: orders.filter((o) => o.status === "cancelled").length,
    }),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    let list = orders;
    if (activeTab !== "ALL") {
      list = list.filter((o) => o.status === activeTab);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.order_id.toLowerCase().includes(q) ||
          o.buyer_name.toLowerCase().includes(q) ||
          o.buyer_email.toLowerCase().includes(q) ||
          o.artwork.artwork_id.toLowerCase().includes(q) ||
          o.artwork.title.toLowerCase().includes(q) ||
          (o.remittance_last_five &&
            o.remittance_last_five.toLowerCase().includes(q))
      );
    }
    return list;
  }, [orders, activeTab, searchQuery]);

  const handleReleaseExpired = async () => {
    setReleasingExpired(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/orders/release-expired", {
        method: "POST",
      });
      const data = (await res.json()) as {
        releasedCount?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "掃描逾時訂單失敗");
      }
      setFeedback({
        tone: "success",
        text:
          data.message ??
          `已完成逾時訂單掃描，共釋出 ${data.releasedCount ?? 0} 筆逾時未匯款訂單。`,
      });
      if ((data.releasedCount ?? 0) > 0) {
        const refreshedRes = await fetch("/api/orders?buyerUserId=ALL", {
          cache: "no-store",
        });
        if (refreshedRes.ok) {
          router.refresh();
        }
        setOrders((prev) =>
          prev.map((o) => {
            if (
              o.status === "pending_payment" &&
              new Date(o.payment_deadline).getTime() < Date.now()
            ) {
              return { ...o, status: "cancelled" };
            }
            return o;
          })
        );
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "掃描失敗",
      });
    } finally {
      setReleasingExpired(false);
    }
  };

  const tabs: Array<{ id: OrderFilterTab; label: string; count: number }> = [
    { id: "ALL", label: "全部訂單", count: counts.ALL },
    {
      id: "pending_payment",
      label: "待匯款 (PENDING_TRANSFER)",
      count: counts.pending_payment,
    },
    {
      id: "verifying",
      label: "已回報後五碼待核帳 (PROOF_SUBMITTED)",
      count: counts.verifying,
    },
    {
      id: "paid",
      label: "已收款託管 (PAID_ESCROW)",
      count: counts.paid,
    },
    {
      id: "cancelled",
      label: "已完成 / 已取消",
      count: counts.cancelled,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] pb-20">
      {/* 頁首區 */}
      <section className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A3412] font-semibold">
              ORDERS &amp; BANK REMITTANCE ESCROW
            </p>
            <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold tracking-wide text-[#1C1917]">
              買賣與匯款清單
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E]">
              集中檢視平台藝術品買斷與租賃訂單，點擊任一訂單列即可進入「匯款詳情與人工核帳頁」核對帳號後五碼與三方分潤。
            </p>
          </div>

          <button
            type="button"
            disabled={releasingExpired}
            onClick={handleReleaseExpired}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#1C1917] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF9F6] disabled:opacity-50 transition-colors self-start lg:self-auto cursor-pointer"
          >
            {releasingExpired ? "掃描中..." : "⏱️ 立即掃描並釋出逾時未匯款訂單"}
          </button>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
              feedback.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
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

        {/* 主表格容器 */}
        <section className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden shadow-2xs">
          {/* 頂部狀態篩選頁籤 + 搜尋列 */}
          <div className="border-b border-[#E7E5E4] px-4 sm:px-6 pt-4 pb-3 space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="訂單狀態篩選"
                className="flex flex-wrap items-center gap-1.5"
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1C1917] text-[#FAF9F6]"
                          : "bg-[#FAF9F6] border border-[#E7E5E4] text-[#57534E] hover:border-[#1C1917]"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono font-semibold ${
                          active
                            ? "bg-[#9A3412] text-white"
                            : tab.id === "verifying" && tab.count > 0
                              ? "bg-[#9A3412] text-white"
                              : "bg-white text-[#57534E]"
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="w-full xl:w-72 shrink-0">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋訂單編號、買家姓名、作品編號或後五碼..."
                  className="w-full rounded-full border border-[#E7E5E4] bg-[#FAF9F6] px-4 py-1.5 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <p className="font-serif-gallery text-base font-medium text-[#1C1917]">
                目前查無符合條件的訂單紀錄
              </p>
              <p className="text-xs text-[#78716C]">
                請切換上方狀態頁籤或清除搜尋條件檢視其他買賣與匯款訂單。
              </p>
            </div>
          ) : (
            <>
              {/* 桌面版表格 */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E5E4] bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#78716C]">
                      <th className="py-3 px-3.5 font-medium whitespace-nowrap">訂單編號／時間</th>
                      <th className="py-3 px-2.5 font-medium whitespace-nowrap">類型</th>
                      <th className="py-3 px-3 font-medium">作品資訊</th>
                      <th className="py-3 px-3 font-medium">買家資訊</th>
                      <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                        應收總金額
                      </th>
                      <th className="py-3 px-3 font-medium whitespace-nowrap">匯款狀態</th>
                      <th className="py-3 px-2.5 font-medium whitespace-nowrap">後五碼</th>
                      <th className="py-3 px-3.5 font-medium text-right whitespace-nowrap">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E5E4] text-xs">
                    {filteredOrders.map((ord) => {
                      const statusMeta = getDisplayStatusBadge(ord.status);
                      const detailHref = `/orders/${encodeURIComponent(
                        ord.order_id
                      )}`;

                      return (
                        <tr
                          key={ord.order_id}
                          onClick={() => router.push(detailHref)}
                          className="hover:bg-[#FAF9F6] transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <p className="font-mono font-semibold text-[#1C1917] group-hover:text-[#9A3412] transition-colors">
                              {ord.order_id}
                            </p>
                            <p className="text-[10px] text-[#78716C] mt-0.5">
                              {formatDateTimeZh(ord.created_at)}
                            </p>
                          </td>

                          <td className="py-3 px-2.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                ord.finance.tradeType === "RENTAL"
                                  ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                                  : "bg-stone-100 text-[#1C1917] border border-stone-200"
                              }`}
                            >
                              {ord.finance.tradeTypeLabel}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2 max-w-[180px]">
                              <div className="h-9 w-9 rounded-lg bg-stone-100 border border-[#E7E5E4] overflow-hidden shrink-0">
                                {ord.artwork.primary_image_url && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={ord.artwork.primary_image_url}
                                    alt={ord.artwork.title}
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-[#1C1917] truncate">
                                  {ord.artwork.title}
                                </p>
                                <p className="font-mono text-[10px] text-[#78716C] truncate">
                                  {ord.artwork.artwork_id}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            <p className="font-medium text-[#1C1917] truncate max-w-[130px]">
                              {ord.buyer_name}
                            </p>
                            <p className="text-[10px] text-[#78716C] font-mono truncate max-w-[130px]">
                              {ord.buyer_email}
                            </p>
                          </td>

                          <td className="py-3 px-3 text-right font-mono font-semibold text-[#1C1917] whitespace-nowrap">
                            {formatNTD(ord.total_amount)}
                          </td>

                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${statusMeta.cls}`}
                            >
                              {statusMeta.label}
                            </span>
                            <p className="text-[10px] font-mono text-[#A8A29E] mt-0.5">
                              {statusMeta.code}
                            </p>
                          </td>

                          <td className="py-3 px-2.5 whitespace-nowrap">
                            {ord.remittance_last_five ? (
                              <span className="inline-flex rounded bg-[#1C1917] px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-[#FAF9F6]">
                                {ord.remittance_last_five}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#A8A29E]">
                                未回報
                              </span>
                            )}
                          </td>

                          <td
                            className="py-3 px-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Link
                              href={detailHref}
                              className={`inline-flex items-center rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                                ord.status === "verifying"
                                  ? "bg-[#9A3412] text-[#FAF9F6] hover:bg-[#7C2D12]"
                                  : "border border-[#1C1917] bg-white text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF9F6]"
                              }`}
                            >
                              匯款詳情 →
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 行動版卡片清單 */}
              <div className="md:hidden divide-y divide-[#E7E5E4]">
                {filteredOrders.map((ord) => {
                  const statusMeta = getDisplayStatusBadge(ord.status);
                  const detailHref = `/orders/${encodeURIComponent(
                    ord.order_id
                  )}`;

                  return (
                    <article key={ord.order_id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-[#1C1917]">
                            {ord.order_id}
                          </p>
                          <p className="text-[10px] text-[#78716C]">
                            {formatDateTimeZh(ord.created_at)}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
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
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#1C1917] truncate">
                            {ord.artwork.title}
                          </p>
                          <p className="text-[11px] text-[#57534E] truncate">
                            買家：{ord.buyer_name} · {ord.finance.tradeTypeLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-[#FAF9F6] px-3 py-2 text-xs">
                        <span className="font-mono font-semibold text-[#9A3412]">
                          {formatNTD(ord.total_amount)}
                        </span>
                        <span className="font-mono text-[11px] text-[#1C1917]">
                          後五碼：{ord.remittance_last_five ?? "未回報"}
                        </span>
                      </div>

                      <Link
                        href={detailHref}
                        className="block w-full text-center rounded-full bg-[#1C1917] py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#9A3412] transition-colors"
                      >
                        檢視匯款詳情與核帳 →
                      </Link>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
