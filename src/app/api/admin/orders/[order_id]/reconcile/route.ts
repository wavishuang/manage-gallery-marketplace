import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredBankOrders, serializeOrder } from "@/lib/orders";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ order_id: string }> }
) {
  try {
    await releaseExpiredBankOrders();

    const { order_id } = await context.params;
    const body = (await request.json()) as {
      action?: "approve" | "reject";
      note?: string;
    };

    const action = body.action;
    const note = body.note?.trim() || null;

    if (action !== "approve" && action !== "reject") {
      return NextResponse.json(
        { error: "無效的核帳指令，僅支援 approve 或 reject。" },
        { status: 400 }
      );
    }

    const existing = await prisma.orders.findUnique({
      where: { order_id },
      include: {
        artwork: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: `找不到訂單編號 ${order_id}` },
        { status: 404 }
      );
    }

    if (existing.status === "paid" || existing.status === "cancelled") {
      return NextResponse.json(
        { error: `訂單 ${order_id} 已處於終結狀態（${existing.status}），無法重複操作。` },
        { status: 409 }
      );
    }

    const now = new Date();

    if (action === "approve") {
      const updatedOrder = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const ord = await tx.orders.update({
          where: { order_id },
          data: {
            status: "paid",
            paid_at: now,
            admin_review_note:
              note ??
              `財務管理員人工核帳確認入帳（帳號後五碼：${existing.remittance_last_five ?? "臨櫃確認"}），啟動 7 天鑑賞期託管與防撞木箱出貨作業。`,
          },
          include: {
            artwork: {
              include: {
                artist: true,
              },
            },
          },
        });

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
          data: {
            status: "Sold",
          },
        });

        await tx.provenance_History.create({
          data: {
            artwork_id: existing.artwork_id,
            event_date: now,
            event_type: "Sold",
            owner_display_label: "台北私人藏家（銀行匯款託管核帳）",
            note: `訂單 ${order_id} 經平台人工核帳確認收款（後五碼 ${existing.remittance_last_five ?? "已核實"}），進入 7 天鑑賞期資金託管與待出貨流程。`,
          },
        });

        return ord;
      });

      // 重新讀取以確保回傳最新 artwork.current_status = "Sold"
      const refreshed = await prisma.orders.findUniqueOrThrow({
        where: { order_id: updatedOrder.order_id },
        include: {
          artwork: {
            include: {
              artist: true,
            },
          },
        },
      });

      return NextResponse.json({
        order: serializeOrder(refreshed),
        message: `訂單 ${order_id} 核帳通過！已標記為已收款 (paid)，畫作 ${existing.artwork_id} 已轉為已售出 (Sold) 並進入託管出貨流程。`,
      });
    }

    // action === "reject"（駁回 / 取消訂單並釋出畫作庫存）
    const updatedOrder = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const ord = await tx.orders.update({
        where: { order_id },
        data: {
          status: "cancelled",
          cancelled_at: now,
          admin_review_note:
            note ?? "管理員人工核帳未查獲相符入帳紀錄，已駁回並取消訂單，畫作自動釋出恢復可購買狀態。",
        },
        include: {
          artwork: {
            include: {
              artist: true,
            },
          },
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

      return ord;
    });

    const refreshed = await prisma.orders.findUniqueOrThrow({
      where: { order_id: updatedOrder.order_id },
      include: {
        artwork: {
          include: {
            artist: true,
          },
        },
      },
    });

    return NextResponse.json({
      order: serializeOrder(refreshed),
      message: `訂單 ${order_id} 已駁回取消，畫作 ${existing.artwork_id} 已釋出恢復為可購買 (Available) 狀態。`,
    });
  } catch (error) {
    console.error("[API admin/orders/reconcile] 核帳失敗:", error);
    return NextResponse.json(
      { error: "執行核帳作業時發生錯誤，請稍後再試。" },
      { status: 500 }
    );
  }
}
