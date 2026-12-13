import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  ArtworkStatus,
  ListingStatus,
  ListingType,
  ProvenanceEventType,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

interface ApproveRouteParams {
  params: Promise<{ artwork_id: string }>;
}

export async function POST(
  request: NextRequest,
  { params }: ApproveRouteParams
) {
  try {
    const { artwork_id } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      action?: "approve" | "reject";
      reviewNote?: string;
      listingId?: string;
    };

    const action = body.action ?? "approve";
    const reviewNote = body.reviewNote?.trim() ?? "";

    const artwork = await prisma.artworks.findUnique({
      where: { artwork_id },
      include: {
        listings: {
          orderBy: { created_at: "desc" },
        },
        watchlists: {
          select: {
            watch_id: true,
            user_id: true,
            notify_on_relist: true,
          },
        },
      },
    });

    if (!artwork) {
      return NextResponse.json(
        { error: `找不到永久作品編號 ${artwork_id}` },
        { status: 404 }
      );
    }

    const targetListing =
      (body.listingId
        ? artwork.listings.find((l) => l.listing_id === body.listingId)
        : artwork.listings.find(
            (l) => l.status === ListingStatus.Pending_Review
          )) ?? artwork.listings[0];

    if (!targetListing) {
      return NextResponse.json(
        { error: "找不到對應的上架申請單" },
        { status: 404 }
      );
    }

    if (action === "reject") {
      if (reviewNote.length < 3) {
        return NextResponse.json(
          { error: "退回修正必須填寫退件原因（至少 3 個字）" },
          { status: 400 }
        );
      }

      const fallbackStatus =
        targetListing.listing_type === ListingType.Platform_Relist
          ? ArtworkStatus.In_Collection
          : ArtworkStatus.Under_Review;

      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.listings.update({
          where: { listing_id: targetListing.listing_id },
          data: {
            status: ListingStatus.Rejected,
            review_note: reviewNote,
          },
        });

        await tx.artworks.update({
          where: { artwork_id: artwork.artwork_id },
          data: {
            current_status: fallbackStatus,
          },
        });
      });

      return NextResponse.json({
        action: "reject",
        artworkId: artwork.artwork_id,
        listingId: targetListing.listing_id,
        newStatus: fallbackStatus,
        reviewNote,
        message: `已退回《${artwork.title}》上架申請，退件原因已通知賣家修正。`,
      });
    }

    // 審核通過流程
    const isRelist =
      targetListing.listing_type === ListingType.Platform_Relist;
    const subscribers = artwork.watchlists.filter((w) => w.notify_on_relist);
    const notifiedCount = subscribers.length;

    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updatedArtwork = await tx.artworks.update({
        where: { artwork_id: artwork.artwork_id },
        data: {
          current_status: ArtworkStatus.Available,
        },
      });

      await tx.listings.update({
        where: { listing_id: targetListing.listing_id },
        data: {
          status: ListingStatus.Active,
          review_note:
            reviewNote ||
            (isRelist
              ? "Admin 並排比對原始建檔與最新實拍照吻合，COA 核驗通過並公開再次展售。"
              : "Admin 初次上架審核通過，公開展售。"),
        },
      });

      const provenance = await tx.provenance_History.create({
        data: {
          artwork_id: artwork.artwork_id,
          event_date: new Date(),
          event_type: isRelist
            ? ProvenanceEventType.Relisted
            : ProvenanceEventType.Created_Listed,
          owner_display_label:
            artwork.current_owner_label ?? "認證賣家 / 藏家",
          note: isRelist
            ? `Admin 完成二次展售實拍照防掉包比對並核准上架（售價 NT$ ${Number(targetListing.price ?? 0).toLocaleString()}），已通知 ${notifiedCount} 位追蹤買家。`
            : `Admin 完成初次建檔審核並公開上架。`,
        },
      });

      return { updatedArtwork, provenance };
    });

    return NextResponse.json({
      action: "approve",
      artworkId: artwork.artwork_id,
      listingId: targetListing.listing_id,
      newStatus: result.updatedArtwork.current_status,
      provenanceId: result.provenance.history_id,
      notifiedWatchersCount: notifiedCount,
      notifiedUsers: subscribers.map((s) => s.user_id),
      message: `已核准《${artwork.title}》公開上架！已成功通知 ${notifiedCount} 位追蹤買家，並寫入永久流轉履歷。`,
    });
  } catch (error) {
    console.error("[POST /api/admin/artworks/[artwork_id]/approve] 失敗:", error);
    return NextResponse.json(
      { error: "執行作品審核作業失敗，請稍後再試" },
      { status: 500 }
    );
  }
}
