"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { storefrontUrl } from "@/lib/storefront-url";
import {
  formatDateTimeZh,
  getOrderStatusMeta,
  type OrderDTO,
  type OrderStatusValue,
} from "@/lib/bank-info";
import { formatNTD } from "@/types/artwork";

interface AdminOrdersTabProps {
  initialOrders: OrderDTO[];
  onNotify: (tone: "success" | "warning" | "error", text: string) => void;
  onOrdersCountChange?: (verifyingCount: number) => void;
}

export function AdminOrdersTab({
  initialOrders,
  onNotify,
  onOrdersCountChange,
}: AdminOrdersTabProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<"ALL" | OrderStatusValue>(
    "ALL"
  );
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [checkingExpired, setCheckingExpired] = useState(false);
  const [noteByOrder, setNoteByOrder] = useState<Record<string, string>>({});

  const counts = useMemo(
    () => ({
      all: orders.length,
      verifying: orders.filter((o) => o.status === "verifying").length,
      pending_payment: orders.filter((o) => o.status === "pending_payment")
        .length,
      paid: orders.filter((o) => o.status === "paid").length,
      cancelled: orders.filter((o) => o.status === "cancelled").length,
    }),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === "ALL") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const updateOrderList = (next: OrderDTO[]) => {
    setOrders(next);
    onOrdersCountChange?.(
      next.filter(
        (o) => o.status === "verifying" || o.status === "pending_payment"
      ).length
    );
  };

  const handleReconcile = async (
    order: OrderDTO,
    action: "approve" | "reject"
  ) => {
    if (busyOrderId) return;
    setBusyOrderId(order.order_id);

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.order_id)}/reconcile`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            note: noteByOrder[order.order_id]?.trim() || undefined,
          }),
        }
      );

      const data = (await res.json()) as {
        order?: OrderDTO;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.order) {
        onNotify("error", data.error ?? "核帳作業失敗，請稍後再試。");
      } else {
        const updated = data.order;
        updateOrderList(
          orders.map((o) => (o.order_id === updated.order_id ? updated : o))
        );
        onNotify(
          action === "approve" ? "success" : "warning",
          data.message ?? "已完成核帳作業。"
        );
        router.refresh();
      }
    } catch {
      onNotify("error", "網路連線異常，請稍後再試。");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleReleaseExpired = async () => {
    if (checkingExpired) return;
    setCheckingExpired(true);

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
        onNotify("error", data.error ?? "檢查逾時訂單失敗。");
      } else {
        const listRes = await fetch("/api/orders");
        if (listRes.ok) {
          const listData = (await listRes.json()) as { orders?: OrderDTO[] };
          if (Array.isArray(listData.orders)) {
            updateOrderList(listData.orders);
          }
        }
        onNotify(
          (data.releasedCount ?? 0) > 0 ? "warning" : "success",
          data.message ?? "已完成逾時未匯款檢查。"
        );
        router.refresh();
      }
    } catch {
      onNotify("error", "網路連線異常，請稍後再試。");
    } finally {
      setCheckingExpired(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#C63D2F] font-semibold">
            BANK TRANSFER ESCROW RECONCILIATION
          </p>
          <h2 className="font-serif-gallery text-xl sm:text-2xl font-semibold text-[#0B3D36] mt-1">
            待核帳訂單與銀行匯款人工對帳中心
          </h2>
          <p className="text-xs text-[#5C6360] mt-1">
            核對買家回報的「匯款帳號後五碼」與專戶入帳紀錄：確認收款後將畫作標記為已售出 (Sold)；駁回或逾時 24 小時未匯款則自動釋出畫作恢復可購買 (Available)。
          </p>
        </div>

        <button
          type="button"
          disabled={checkingExpired}
          onClick={handleReleaseExpired}
          className="rounded-full border border-[#0B3D36] bg-white px-4 py-2 text-xs font-medium text-[#0B3D36] hover:bg-[#0B3D36] hover:text-[#F7F5EF] disabled:opacity-50 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
        >
          {checkingExpired ? "檢查中..." : "⏱ 立即檢查並釋出逾時未匯款訂單"}
        </button>
      </div>

      {/* 狀態快速篩選膠囊 */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "ALL", label: `全部訂單 (${counts.all})` },
            { id: "verifying", label: `待人工核帳 verifying (${counts.verifying})` },
            {
              id: "pending_payment",
              label: `待買家匯款 pending_payment (${counts.pending_payment})`,
            },
            { id: "paid", label: `核帳已收款 paid (${counts.paid})` },
            { id: "cancelled", label: `已取消／逾時 cancelled (${counts.cancelled})` },
          ] as const
        ).map((pill) => {
          const active = statusFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? "bg-[#C63D2F] text-white border-[#C63D2F]"
                  : "bg-white text-[#5C6360] border-[#DDDAD3] hover:border-[#0B3D36] hover:text-[#0B3D36]"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DDDAD3] bg-white p-12 text-center space-y-2">
          <p className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
            此分類目前沒有銀行匯款訂單
          </p>
          <p className="text-xs text-[#5C6360]">
            買家於{" "}
            <a
              href={storefrontUrl("/checkout")}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C63D2F] underline"
            >
              前台結帳頁 (/checkout) ↗
            </a>{" "}
            下單並回報後五碼後，訂單將即時出現在此核帳清單。
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const statusMeta = getOrderStatusMeta(order.status);
            const isBusy = busyOrderId === order.order_id;
            const canReconcile =
              order.status === "verifying" ||
              order.status === "pending_payment";

            return (
              <article
                key={order.order_id}
                className={`rounded-2xl border bg-white p-5 sm:p-6 space-y-4 shadow-xs ${
                  order.status === "verifying"
                    ? "border-sky-300 ring-1 ring-sky-200"
                    : "border-[#DDDAD3]"
                }`}
              >
                {/* 上列：訂單編號、畫作資訊、狀態與金額 */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#DDDAD3]">
                  <div className="flex items-start gap-4 min-w-0">
                    {order.artwork.primary_image_url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={order.artwork.primary_image_url}
                        alt={order.artwork.title}
                        className="h-16 w-20 rounded-xl object-cover bg-stone-100 shrink-0"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#0B3D36]">
                          {order.order_id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.shortLabel} ({order.status})
                        </span>
                        <span className="rounded-full bg-[#F7F5EF] border border-[#DDDAD3] px-2 py-0.5 font-mono text-[10px] text-[#5C6360]">
                          畫作狀態：{order.artwork.current_status}
                        </span>
                      </div>
                      <a
                        href={storefrontUrl(`/artwork/${order.artwork_id}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-serif-gallery text-base font-semibold text-[#0B3D36] hover:text-[#C63D2F] block truncate"
                      >
                        {order.artwork.title}（{order.artwork_id}） ↗
                      </a>
                      <p className="text-xs text-[#5C6360]">
                        建立時間：{formatDateTimeZh(order.created_at)} · 匯款截止：
                        {formatDateTimeZh(order.payment_deadline)}
                      </p>
                    </div>
                  </div>

                  <div className="lg:text-right shrink-0">
                    <p className="text-[11px] text-[#5C6360]">應收總金額</p>
                    <p className="font-serif-gallery text-2xl font-semibold text-[#C63D2F]">
                      {formatNTD(order.total_amount)}
                    </p>
                    <p className="text-[11px] text-[#5C6360]">
                      畫價 {formatNTD(order.artwork_price)} + 運費{" "}
                      {formatNTD(order.shipping_fee)}
                    </p>
                  </div>
                </div>

                {/* 中列：買家資訊 + 後五碼核對專區 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-4 space-y-1">
                    <p className="text-[11px] font-semibold text-[#5C6360] uppercase tracking-wider">
                      買家與收件資訊
                    </p>
                    <p className="font-semibold text-[#0B3D36] text-sm">
                      {order.buyer_name}
                    </p>
                    <p className="text-[#5C6360]">
                      {order.buyer_email}
                      {order.buyer_phone ? ` · ${order.buyer_phone}` : ""}
                    </p>
                    <p className="text-[#5C6360]">
                      {order.shipping_address}（{order.shipping_label}）
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border p-4 space-y-1.5 ${
                      order.remittance_last_five
                        ? "border-sky-200 bg-sky-50/50"
                        : "border-[#DDDAD3] bg-[#F7F5EF]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#5C6360] uppercase tracking-wider">
                        買家回報匯款後五碼
                      </p>
                      {order.remittance_reported_at && (
                        <span className="font-mono text-[10px] text-[#5C6360]">
                          回報於 {formatDateTimeZh(order.remittance_reported_at)}
                        </span>
                      )}
                    </div>

                    {order.remittance_last_five ? (
                      <>
                        <p className="font-mono text-2xl font-bold tracking-[0.28em] text-[#0B3D36]">
                          {order.remittance_last_five}
                        </p>
                        {order.remittance_note && (
                          <p className="text-xs text-[#5C6360]">
                            買家備註：{order.remittance_note}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-amber-800 pt-1">
                        買家尚未回報匯款帳號後五碼（保留中，等待買家轉帳回報）。
                      </p>
                    )}
                  </div>
                </div>

                {/* 下列：管理員核帳操作區 或 結案備註 */}
                {canReconcile ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#DDDAD3]">
                    <input
                      type="text"
                      value={noteByOrder[order.order_id] ?? ""}
                      onChange={(e) =>
                        setNoteByOrder((prev) => ({
                          ...prev,
                          [order.order_id]: e.target.value,
                        }))
                      }
                      placeholder="選填核帳或駁回備註（例如：已核對玉山網銀入帳無誤／查無入帳紀錄）"
                      className="flex-1 min-w-0 rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs text-[#0B3D36] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReconcile(order, "reject")}
                        className="rounded-full border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isBusy ? "處理中..." : "✕ 駁回 / 取消訂單"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReconcile(order, "approve")}
                        className="rounded-full bg-emerald-800 px-5 py-2 text-xs font-medium text-white hover:bg-emerald-900 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isBusy ? "核帳中..." : "✓ 確認收款（核帳通過）"}
                      </button>
                    </div>
                  </div>
                ) : (
                  order.admin_review_note && (
                    <div className="rounded-xl bg-[#F7F5EF] border border-[#DDDAD3] px-4 py-2.5 text-xs text-[#5C6360]">
                      <strong className="text-[#0B3D36]">核帳／結案紀錄：</strong>
                      {order.admin_review_note}
                    </div>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
