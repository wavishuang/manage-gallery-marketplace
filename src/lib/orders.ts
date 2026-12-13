import { prisma } from "@/lib/prisma";
import type { OrderDTO, OrderStatusValue } from "@/lib/bank-info";
import type { Prisma } from "@prisma/client";

type OrderWithArtwork = Prisma.OrdersGetPayload<{
  include: {
    artwork: {
      include: {
        artist: true;
      };
    };
  };
}>;

interface ExpiredOrderRow {
  order_id: string;
  artwork_id: string;
}

export function serializeOrder(row: OrderWithArtwork): OrderDTO {
  const artistName = row.artwork.is_anonymous
    ? "作者不詳 / 佚名 (Anonymous)"
    : row.artwork.artist?.display_name ?? "原創藝術家";

  return {
    order_id: row.order_id,
    artwork_id: row.artwork_id,
    buyer_user_id: row.buyer_user_id,
    buyer_name: row.buyer_name,
    buyer_email: row.buyer_email,
    buyer_phone: row.buyer_phone,
    shipping_address: row.shipping_address,
    shipping_label: row.shipping_label,
    artwork_price: Number(row.artwork_price),
    shipping_fee: Number(row.shipping_fee),
    total_amount: Number(row.total_amount),
    payment_method: row.payment_method,
    status: row.status,
    payment_deadline: row.payment_deadline.toISOString(),
    remittance_last_five: row.remittance_last_five,
    remittance_reported_at: row.remittance_reported_at
      ? row.remittance_reported_at.toISOString()
      : null,
    remittance_note: row.remittance_note,
    admin_review_note: row.admin_review_note,
    paid_at: row.paid_at ? row.paid_at.toISOString() : null,
    cancelled_at: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
    artwork: {
      artwork_id: row.artwork.artwork_id,
      title: row.artwork.title,
      artist_name: artistName,
      primary_image_url: row.artwork.primary_image_url,
      medium: row.artwork.medium,
      current_status: row.artwork.current_status,
      coa_serial_number: row.artwork.coa_serial_number,
    },
  };
}

/**
 * 逾時未匯款自動釋出（惰性檢查 / 可由查詢或排程觸發）：
 * 凡狀態仍為 pending_payment 且超過 payment_deadline 的訂單，
 * 自動轉為 cancelled，並將處於 Reserved 保留中的對應畫作釋出恢復為 Available。
 */
export async function releaseExpiredBankOrders(): Promise<{
  releasedCount: number;
  releasedOrderIds: string[];
  releasedArtworkIds: string[];
}> {
  const now = new Date();

  const expiredOrders: ExpiredOrderRow[] = await prisma.orders.findMany({
    where: {
      status: "pending_payment",
      payment_deadline: { lt: now },
    },
    select: {
      order_id: true,
      artwork_id: true,
    },
  });

  if (expiredOrders.length === 0) {
    return {
      releasedCount: 0,
      releasedOrderIds: [],
      releasedArtworkIds: [],
    };
  }

  const orderIds: string[] = expiredOrders.map(
    (o: ExpiredOrderRow) => o.order_id
  );
  const artworkIds: string[] = Array.from(
    new Set<string>(expiredOrders.map((o: ExpiredOrderRow) => o.artwork_id))
  );

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.orders.updateMany({
      where: {
        order_id: { in: orderIds },
        status: "pending_payment",
      },
      data: {
        status: "cancelled",
        cancelled_at: now,
        admin_review_note: "逾時未完成匯款，系統已自動取消訂單並釋出畫作庫存。",
      },
    });

    await tx.artworks.updateMany({
      where: {
        artwork_id: { in: artworkIds },
        current_status: "Reserved",
      },
      data: {
        current_status: "Available",
      },
    });
  });

  return {
    releasedCount: orderIds.length,
    releasedOrderIds: orderIds,
    releasedArtworkIds: artworkIds,
  };
}

export async function getOrdersList(params?: {
  buyerUserId?: string;
  status?: OrderStatusValue;
}): Promise<OrderDTO[]> {
  await releaseExpiredBankOrders();

  const where: Prisma.OrdersWhereInput = {};
  if (params?.buyerUserId && params.buyerUserId !== "ALL") {
    where.buyer_user_id = params.buyerUserId;
  }
  if (params?.status) {
    where.status = params.status;
  }

  const rows: OrderWithArtwork[] = await prisma.orders.findMany({
    where,
    include: {
      artwork: {
        include: {
          artist: true,
        },
      },
    },
    orderBy: { created_at: "desc" },
  });

  return rows.map((row: OrderWithArtwork) => serializeOrder(row));
}

export async function getOrderById(orderId: string): Promise<OrderDTO | null> {
  await releaseExpiredBankOrders();

  const row: OrderWithArtwork | null = await prisma.orders.findUnique({
    where: { order_id: orderId },
    include: {
      artwork: {
        include: {
          artist: true,
        },
      },
    },
  });

  return row ? serializeOrder(row) : null;
}

export function generateOrderId(): string {
  const year = new Date().getFullYear();
  const suffix = String(Math.floor(10000 + Math.random() * 90000));
  return `ORD-${year}-${suffix}`;
}
