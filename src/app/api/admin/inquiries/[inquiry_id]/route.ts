import { NextRequest, NextResponse } from "next/server";
import {
  updateAdminInquiry,
  type SpaceInquiryStatusValue,
} from "@/lib/inquiries";

const VALID_STATUSES: SpaceInquiryStatusValue[] = [
  "PENDING_CONTACT",
  "PROPOSAL_IN_PROGRESS",
  "CLOSED_WON",
  "ARCHIVED",
];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ inquiry_id: string }> }
) {
  try {
    const { inquiry_id } = await context.params;
    const inquiryId = decodeURIComponent(inquiry_id).trim();
    const body = (await request.json()) as {
      status?: SpaceInquiryStatusValue;
      admin_note?: string | null;
      assigned_curator?: string | null;
    };

    if (body.status && !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: "無效的工單處理狀態。" },
        { status: 400 }
      );
    }

    const result = await updateAdminInquiry(inquiryId, {
      status: body.status,
      admin_note:
        body.admin_note !== undefined ? body.admin_note?.trim() || null : undefined,
      assigned_curator:
        body.assigned_curator !== undefined
          ? body.assigned_curator?.trim() || null
          : undefined,
    });

    if (!result.inquiry) {
      return NextResponse.json(
        { error: `找不到空間專案工單 ${inquiryId}` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      inquiry: result.inquiry,
      needsDbSync: result.needsDbSync,
      message: `已更新工單 ${inquiryId} 處理狀態與策展備註。`,
    });
  } catch (error) {
    console.error("[PATCH /api/admin/inquiries/[inquiry_id]] 失敗:", error);
    return NextResponse.json(
      { error: "更新工單狀態失敗，請稍後再試。" },
      { status: 500 }
    );
  }
}
