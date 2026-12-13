import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredBankOrders } from "@/lib/orders";
import { getAdminUsersOverview } from "@/lib/users";
import { getAdminInquiriesOverview } from "@/lib/inquiries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await releaseExpiredBankOrders();

    const [
      proofSubmittedOrders,
      pendingTransferOrders,
      underReviewArtworks,
      activeRentals,
      rofrPendingCount,
      usersOverview,
      inquiriesOverview,
    ] = await Promise.all([
      prisma.orders.count({ where: { status: "verifying" } }),
      prisma.orders.count({ where: { status: "pending_payment" } }),
      prisma.artworks.count({ where: { current_status: "Under_Review" } }),
      prisma.rental_Contracts.count({ where: { status: "Active" } }),
      prisma.rental_Item_Logs.count({
        where: {
          swap_status: { in: ["ROFR_Pending", "ROFR_48H_Active"] },
        },
      }),
      getAdminUsersOverview(),
      getAdminInquiriesOverview(),
    ]);

    return NextResponse.json({
      ordersPendingTotal: proofSubmittedOrders + pendingTransferOrders,
      proofSubmittedOrders,
      pendingTransferOrders,
      pendingInquiriesCount: inquiriesOverview.kpis.pendingCount,
      underReviewArtworks,
      activeRentals,
      rofrPendingCount,
      pendingKycCount: usersOverview.kpis.pendingKycCount,
    });
  } catch (error) {
    console.error("[GET /api/admin/sidebar-counts] 失敗:", error);
    return NextResponse.json(
      {
        ordersPendingTotal: 0,
        proofSubmittedOrders: 0,
        pendingTransferOrders: 0,
        pendingInquiriesCount: 0,
        underReviewArtworks: 0,
        activeRentals: 0,
        rofrPendingCount: 0,
        pendingKycCount: 0,
      },
      { status: 200 }
    );
  }
}
