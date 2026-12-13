import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  BANK_REMITTANCE_INFO,
  CHECKOUT_SHIPPING_OPTIONS,
  type OrderStatusValue,
} from "@/lib/bank-info";
import {
  generateOrderId,
  getOrdersList,
  releaseExpiredBankOrders,
  serializeOrder,
} from "@/lib/orders";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const buyerUserId = searchParams.get("buyerUserId") ?? undefined;
    const statusParam = searchParams.get("status") ?? undefined;
    const validStatuses: OrderStatusValue[] = [
      "pending_payment",
      "verifying",
      "paid",
      "cancelled",
    ];
    const status = validStatuses.includes(statusParam as OrderStatusValue)
      ? (statusParam as OrderStatusValue)
      : undefined;

    const orders = await getOrdersList({ buyerUserId, status });
    return NextResponse.json({ orders });
  } catch (error) {
    console.error("[API GET /api/orders] 讀取訂單失敗:", error);
    return NextResponse.json(
      { error: "無法讀取訂單清單，請稍後再試。" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // 結帳前先觸發惰性逾時釋出，避免已過期的保留單阻擋新買家
    await releaseExpiredBankOrders();

    const body = (await request.json()) as {
      artworkId?: string;
      buyerUserId?: string;
      buyerName?: string;
      buyerEmail?: string;
      buyerPhone?: string;
      shippingAddress?: string;
      shippingOptionId?: string;
      paymentMethod?: string;
    };

    const artworkId = body.artworkId?.trim() ?? "";
    const buyerUserId = body.buyerUserId?.trim() || "buyer-alice-01";
    const buyerName = body.buyerName?.trim() ?? "";
    const buyerEmail = body.buyerEmail?.trim() ?? "";
    const buyerPhone = body.buyerPhone?.trim() || null;
    const shippingAddress = body.shippingAddress?.trim() ?? "";

    if (!artworkId) {
      return NextResponse.json(
        { error: "請選擇要結帳的藝術作品。" },
        { status: 400 }
      );
    }
    if (buyerName.length < 2) {
      return NextResponse.json(
        { error: "請填寫收件人姓名（至少 2 個字元）。" },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) {
      return NextResponse.json(
        { error: "請輸入有效的電子郵件信箱。" },
        { status: 400 }
      );
    }
    if (shippingAddress.length < 5) {
      return NextResponse.json(
        { error: "請填寫完整的收件或點交地址。" },
        { status: 400 }
      );
    }

    const shippingOpt =
      CHECKOUT_SHIPPING_OPTIONS.find((s) => s.id === body.shippingOptionId) ??
      CHECKOUT_SHIPPING_OPTIONS[0];

    const paymentMethod =
      body.paymentMethod === "credit_card" ? "credit_card" : "bank_transfer";

    const artworkRow = await prisma.artworks.findUnique({
      where: { artwork_id: artworkId },
      include: {
        listings: {
          orderBy: { created_at: "desc" },
          take: 1,
        },
      },
    });

    if (!artworkRow) {
      return NextResponse.json(
        { error: `找不到作品編號 ${artworkId}` },
        { status: 404 }
      );
    }

    if (artworkRow.current_status !== "Available") {
      return NextResponse.json(
        {
          error:
            artworkRow.current_status === "Reserved"
              ? "此作品目前已被其他藏家保留（待匯款核帳中），暫時無法重複下單。"
              : "此作品目前非可購買狀態，無法建立訂單。",
        },
        { status: 409 }
      );
    }

    const artworkPrice = Number(artworkRow.listings[0]?.price ?? 0);
    if (artworkPrice <= 0) {
      return NextResponse.json(
        { error: "此作品目前未設定有效買斷售價，請聯繫客服。" },
        { status: 400 }
      );
    }

    const shippingFee = shippingOpt.fee;
    const totalAmount = artworkPrice + shippingFee;
    const now = new Date();
    const paymentDeadline = new Date(
      now.getTime() + BANK_REMITTANCE_INFO.paymentWindowHours * 60 * 60 * 1000
    );

    const createdOrder = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 原子條件更新：確保同一時間僅有一位買家可將 Available 鎖定為 Reserved
      const lockResult = await tx.artworks.updateMany({
        where: {
          artwork_id: artworkId,
          current_status: "Available",
        },
        data: {
          current_status: "Reserved",
        },
      });

      if (lockResult.count === 0) {
        throw new Error("CONFLICT_ALREADY_RESERVED");
      }

      const orderId = generateOrderId();
      return tx.orders.create({
        data: {
          order_id: orderId,
          artwork_id: artworkId,
          buyer_user_id: buyerUserId,
          buyer_name: buyerName,
          buyer_email: buyerEmail,
          buyer_phone: buyerPhone,
          shipping_address: shippingAddress,
          shipping_label: shippingOpt.label,
          artwork_price: artworkPrice,
          shipping_fee: shippingFee,
          total_amount: totalAmount,
          payment_method: paymentMethod,
          status: "pending_payment",
          payment_deadline: paymentDeadline,
        },
        include: {
          artwork: {
            include: {
              artist: true,
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        order: serializeOrder(createdOrder),
        bankInfo: BANK_REMITTANCE_INFO,
        message: "訂單已建立並為您保留此作品 24 小時，請完成銀行匯款並回報後五碼。",
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "CONFLICT_ALREADY_RESERVED"
    ) {
      return NextResponse.json(
        { error: "此作品剛剛已被其他藏家保留，無法重複下單。" },
        { status: 409 }
      );
    }
    console.error("[API POST /api/orders] 建立訂單失敗:", error);
    return NextResponse.json(
      { error: "建立訂單時發生異常，請稍後再試。" },
      { status: 500 }
    );
  }
}
