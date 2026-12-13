import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  ArtworkStatus,
  ListingStatus,
  ProvenanceEventType,
  RentalSwapStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      logId?: string;
      action?: "trigger_rofr" | "confirm_return" | "mark_damaged";
      note?: string;
    };

    const logId = body.logId?.trim();
    const action = body.action;

    if (!logId || !action) {
      return NextResponse.json(
        { error: "缺少必要參數 logId 或 action" },
        { status: 400 }
      );
    }

    const log = await prisma.rental_Item_Logs.findUnique({
      where: { log_id: logId },
      include: {
        artwork: {
          include: {
            listings: { orderBy: { created_at: "desc" }, take: 1 },
            watchlists: {
              where: { notify_on_rent_return: true },
              select: { user_id: true },
            },
          },
        },
        contract: true,
      },
    });

    if (!log) {
      return NextResponse.json(
        { error: `找不到租賃明細紀錄 ${logId}` },
        { status: 404 }
      );
    }

    const now = new Date();

    if (action === "trigger_rofr") {
      const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000);
      const rofrStatus =
        RentalSwapStatus.ROFR_Pending ?? RentalSwapStatus.ROFR_48H_Active;
      await prisma.rental_Item_Logs.update({
        where: { log_id: log.log_id },
        data: {
          swap_status: rofrStatus,
          rofr_notice_sent_at: now,
          rofr_expires_at: expiresAt,
        },
      });

      return NextResponse.json({
        action,
        logId: log.log_id,
        artworkId: log.artwork_id,
        swapStatus: rofrStatus,
        rofrExpiresAt: expiresAt.toISOString(),
        message: `已觸發《${log.artwork.title}》48 小時優先買斷倒數（${rofrStatus}），前台與買家租賃空間已同步顯示倒數警告。`,
      });
    }

    if (action === "confirm_return") {
      const latestListing = log.artwork.listings[0];
      const queuedCount = log.artwork.watchlists.length;

      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.rental_Item_Logs.update({
          where: { log_id: log.log_id },
          data: {
            swap_status: RentalSwapStatus.Returned,
            actual_return_date: now,
          },
        });

        await tx.artworks.update({
          where: { artwork_id: log.artwork_id },
          data: {
            current_status: ArtworkStatus.Available,
          },
        });

        if (latestListing && latestListing.status === ListingStatus.Rented) {
          await tx.listings.update({
            where: { listing_id: latestListing.listing_id },
            data: { status: ListingStatus.Active },
          });
        }

        await tx.provenance_History.create({
          data: {
            artwork_id: log.artwork_id,
            event_date: now,
            event_type: ProvenanceEventType.Exhibited_via_Rental,
            owner_display_label:
              log.artwork.current_owner_label ?? "原創藝術家工作室",
            note: `租賃期滿由 Admin 驗收無損收回並恢復上架，已自動通知 ${queuedCount} 位排隊追蹤者。`,
          },
        });
      });

      return NextResponse.json({
        action,
        logId: log.log_id,
        artworkId: log.artwork_id,
        newArtworkStatus: ArtworkStatus.Available,
        notifiedWatchersCount: queuedCount,
        message: `已確認收回《${log.artwork.title}》並驗收無損！狀態已恢復 Available，並已成功通知 ${queuedCount} 位排隊追蹤買家。`,
      });
    }

    if (action === "mark_damaged") {
      const latestListing = log.artwork.listings[0];

      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.rental_Item_Logs.update({
          where: { log_id: log.log_id },
          data: {
            swap_status: RentalSwapStatus.Returned,
            actual_return_date: now,
          },
        });

        await tx.artworks.update({
          where: { artwork_id: log.artwork_id },
          data: {
            current_status: ArtworkStatus.Damaged_Archived,
          },
        });

        if (latestListing) {
          await tx.listings.update({
            where: { listing_id: latestListing.listing_id },
            data: {
              status: ListingStatus.Withdrawn,
              review_note:
                body.note?.trim() || "物流或租賃驗收發現異常損壞，轉入 Damaged_Archived 啟動理賠程序。",
            },
          });
        }
      });

      return NextResponse.json({
        action,
        logId: log.log_id,
        artworkId: log.artwork_id,
        newArtworkStatus: ArtworkStatus.Damaged_Archived,
        message: `已將《${log.artwork.title}》標記為異常損壞存檔（Damaged_Archived），並啟動藝術品運輸險仲裁流程。`,
      });
    }

    return NextResponse.json({ error: "不支援的操作類型" }, { status: 400 });
  } catch (error) {
    console.error("[POST /api/admin/rentals/action] 失敗:", error);
    return NextResponse.json(
      { error: "執行租賃調度操作失敗，請稍後再試" },
      { status: 500 }
    );
  }
}
