import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredBankOrders, serializeOrder } from "@/lib/orders";

// POST /api/admin/orders/[order_id]/verify-payment
// 人工核帳確認入帳（PAID_ESCROW）或逾時駁回並釋出作品（EXPIRED / Available）
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ order_id: string }> }
) {
  try {
    await releaseExpiredBankOrders();

    const { order_id } = await context.params;
    const orderId = decodeURIComponent(order_id).trim();
    const body = (await request.json()) as {
      action?: "verify" | "approve" | "reject" | "expire";
      note?: string;
    };

    const action = body.action;
    const note = body.note?.trim() || null;

    if (
      action !== "verify" &&
      action !== "approve" &&
      action !== "reject" &&
      action !== "expire"
    ) {
      return NextResponse.json(
        {
          error:
            "無效的核帳操作，僅支援 verify / approve（確認入帳）或 reject / expire（駁回並釋出）。",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.orders.findUnique({
      where: { order_id: orderId },
      include: {
        artwork: {
          include: {
            listings: { orderBy: { created_at: "desc" }, take: 1 },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: `找不到訂單編號 ${orderId}` },
        { status: 404 }
      );
    }

    if (existing.status === "paid" || existing.status === "cancelled") {
      return NextResponse.json(
        {
          error: `訂單 ${orderId} 已完成結案（目前狀態：${existing.status}），無法重複核帳或取消。`,
        },
        { status: 409 }
      );
    }

    const now = new Date();
    const isRentalOrder =
      existing.shipping_label.includes("租賃") ||
      existing.shipping_label.includes("月租") ||
      existing.shipping_label.toLowerCase().includes("rental") ||
      existing.artwork.listings[0]?.offer_mode === "RENT_ONLY";

    // 1. 確認網銀入帳（進入 7 天鑑賞期託管 PAID_ESCROW）
    if (action === "verify" || action === "approve") {
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.orders.update({
          where: { order_id: orderId },
          data: {
            status: "paid",
            paid_at: now,
            admin_review_note:
              note ??
              `【PAID_ESCROW】財務管理員確認網銀入帳（帳號後五碼：${existing.remittance_last_five ?? "臨櫃核對"}），已進入 7 天鑑賞期履約託管並通知賣家裝箱出貨。`,
          },
        });

        if (isRentalOrder) {
          await tx.artworks.update({
            where: { artwork_id: existing.artwork_id },
            data: { current_status: "Rented_Out" },
          });

          await tx.rental_Contracts.updateMany({
            where: {
              renter_user_id: existing.buyer_user_id,
              status: "Pending",
            },
            data: { status: "Active" },
          });

          await tx.listings.updateMany({
            where: {
              artwork_id: existing.artwork_id,
              status: "Active",
            },
            data: { status: "Rented" },
          });

          await tx.provenance_History.create({
            data: {
              artwork_id: existing.artwork_id,
              event_date: now,
              event_type: "Exhibited_via_Rental",
              owner_display_label: `${existing.buyer_name}（藝術租賃核帳啟用）`,
              note: `租賃訂單 ${orderId} 確認網銀入帳（後五碼 ${existing.remittance_last_five ?? "已核對"}），合約已啟用並安排作品配送。`,
            },
          });
        } else {
          await tx.artworks.update({
            where: { artwork_id: existing.artwork_id },
            data: {
              current_status: "Sold",
              current_owner_id: existing.buyer_user_id,
              current_owner_label: "台北私人藏家",
            },
          });

          await tx.listings.updateMany({
            where: {
              artwork_id: existing.artwork_id,
              status: "Active",
            },
            data: { status: "Sold" },
          });

          await tx.provenance_History.create({
            data: {
              artwork_id: existing.artwork_id,
              event_date: now,
              event_type: "Sold",
              owner_display_label: "台北私人藏家（銀行匯款 7 天鑑賞期託管核帳）",
              note: `訂單 ${orderId} 確認網銀入帳（後五碼 ${existing.remittance_last_five ?? "已核對"}），進入 PAID_ESCROW 7 天鑑賞期履約託管並通知賣家裝箱出貨。`,
            },
          });
        }
      });

      const refreshed = await prisma.orders.findUniqueOrThrow({
        where: { order_id: orderId },
        include: {
          artwork: {
            include: { artist: true },
          },
        },
      });

      return NextResponse.json({
        order: serializeOrder(refreshed),
        displayStatus: "PAID_ESCROW",
        payment_verified_at: now.toISOString(),
        message: isRentalOrder
          ? `訂單 ${orderId} 已確認網銀入帳（PAID_ESCROW）！租賃合約已啟用，作品 ${existing.artwork_id} 已轉為 Rented_Out。`
          : `訂單 ${orderId} 已確認網銀入帳（PAID_ESCROW）！已記錄核帳時間、啟動 7 天鑑賞期履約託管並通知賣家裝箱出貨，作品 ${existing.artwork_id} 已標記為已售出 (Sold)。`,
      });
    }

    // 2. 逾時未入帳／駁回並釋出作品（EXPIRED / Available）
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.orders.update({
        where: { order_id: orderId },
        data: {
          status: "cancelled",
          cancelled_at: now,
          admin_review_note:
            note ??
            "【EXPIRED】管理員核對網銀未見相符入帳紀錄（或已逾時），已駁回並取消訂單，畫作自動釋出恢復為 Available。",
        },
      });

      await tx.artworks.updateMany({
        where: {
          artwork_id: existing.artwork_id,
          current_status: "Reserved",
        },
        data: {
          current_status: "Available",
        },
      });
    });

    const refreshed = await prisma.orders.findUniqueOrThrow({
      where: { order_id: orderId },
      include: {
        artwork: {
          include: { artist: true },
        },
      },
    });

    return NextResponse.json({
      order: serializeOrder(refreshed),
      displayStatus: "EXPIRED",
      cancelled_at: now.toISOString(),
      message: `訂單 ${orderId} 已標記為逾時未入帳／駁回（EXPIRED），作品 ${existing.artwork_id} 已恢復為可購買狀態 (Available)。`,
    });
  } catch (error) {
    console.error("[POST /api/admin/orders/[order_id]/verify-payment] 失敗:", error);
    return NextResponse.json(
      { error: "執行匯款核帳作業時發生系統錯誤，請稍後再試。" },
      { status: 500 }
    );
  }
}
