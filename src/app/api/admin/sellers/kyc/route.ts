import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { ArtworkStatus, ListingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "update_kyc" | "mark_artwork_damaged";
      sellerId?: string;
      kycStatus?: "Verified" | "Pending" | "Suspended";
      artworkId?: string;
      disputeNote?: string;
    };

    if (body.action === "mark_artwork_damaged" && body.artworkId) {
      const artworkId = body.artworkId.trim();
      const artwork = await prisma.artworks.findUnique({
        where: { artwork_id: artworkId },
        include: { listings: { orderBy: { created_at: "desc" }, take: 1 } },
      });
      if (!artwork) {
        return NextResponse.json({ error: "找不到指定作品" }, { status: 404 });
      }

      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.artworks.update({
          where: { artwork_id: artworkId },
          data: { current_status: ArtworkStatus.Damaged_Archived },
        });
        if (artwork.listings[0]) {
          await tx.listings.update({
            where: { listing_id: artwork.listings[0].listing_id },
            data: {
              status: ListingStatus.Withdrawn,
              review_note:
                body.disputeNote?.trim() ||
                "Admin 爭議仲裁中心判定損壞，轉入 Damaged_Archived 永久封存並啟動保險理賠。",
            },
          });
        }
      });

      return NextResponse.json({
        artworkId,
        newStatus: ArtworkStatus.Damaged_Archived,
        message: `已將 ${artworkId} 標記為異常損壞存檔（Damaged_Archived）。`,
      });
    }

    const sellerId = body.sellerId?.trim();
    const kycStatus = body.kycStatus;

    if (!sellerId || !kycStatus) {
      return NextResponse.json(
        { error: "缺少必要參數 sellerId 或 kycStatus" },
        { status: 400 }
      );
    }

    const isVerified = kycStatus === "Verified";
    const result = await prisma.listings.updateMany({
      where: { seller_id: sellerId },
      data: { seller_kyc_verified: isVerified },
    });

    return NextResponse.json({
      sellerId,
      kycStatus,
      sellerKycVerified: isVerified,
      updatedListingsCount: result.count,
      message: `已將賣家 ${sellerId} 的 KYC 狀態更新為「${kycStatus}」（同步更新 ${result.count} 筆上架紀錄）。`,
    });
  } catch (error) {
    console.error("[POST /api/admin/sellers/kyc] 失敗:", error);
    return NextResponse.json(
      { error: "更新 KYC 或爭議仲裁狀態失敗" },
      { status: 500 }
    );
  }
}
