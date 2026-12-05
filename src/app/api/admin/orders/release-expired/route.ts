import { NextResponse } from "next/server";
import { releaseExpiredBankOrders } from "@/lib/orders";

export async function POST() {
  try {
    const result = await releaseExpiredBankOrders();
    return NextResponse.json({
      ...result,
      message:
        result.releasedCount > 0
          ? `已自動取消 ${result.releasedCount} 筆逾時未匯款訂單，並釋出 ${result.releasedArtworkIds.length} 件保留中畫作。`
          : "目前無逾時未匯款之保留訂單。",
    });
  } catch (error) {
    console.error("[API release-expired] 逾時釋出失敗:", error);
    return NextResponse.json(
      { error: "執行逾時訂單釋出檢查失敗。" },
      { status: 500 }
    );
  }
}
