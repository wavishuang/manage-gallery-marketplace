import { NextRequest, NextResponse } from "next/server";
import {
  createAdminInquiry,
  getAdminInquiriesOverview,
  type SpaceInquiryTypeValue,
} from "@/lib/inquiries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const overview = await getAdminInquiriesOverview();
    return NextResponse.json(overview);
  } catch (error) {
    console.error("[GET /api/admin/inquiries] 失敗:", error);
    return NextResponse.json(
      { error: "無法載入 B2B 空間專案與委託清單。" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      inquiry_type?: SpaceInquiryTypeValue;
      contact_name?: string;
      firm_name?: string;
      client_role?: string;
      email?: string;
      phone?: string;
      space_type?: string;
      budget_range?: string;
      wall_dimensions?: string;
      artwork_quantity?: string;
      target_timeline?: string;
      reference_artwork_id?: string;
      project_brief?: string;
      space_image_urls?: string[];
    };

    if (!body.contact_name?.trim() || !body.email?.trim()) {
      return NextResponse.json(
        { error: "請填寫聯絡人姓名與電子信箱。" },
        { status: 400 }
      );
    }

    const result = await createAdminInquiry({
      inquiry_type:
        body.inquiry_type === "ART_COMMISSION"
          ? "ART_COMMISSION"
          : "B2B_SPATIAL",
      contact_name: body.contact_name.trim(),
      firm_name: body.firm_name?.trim(),
      client_role: body.client_role?.trim(),
      email: body.email.trim(),
      phone: body.phone?.trim(),
      space_type: body.space_type?.trim() || "私人住宅／客廳主牆",
      budget_range: body.budget_range?.trim() || "NT$ 100,000 – 300,000",
      wall_dimensions: body.wall_dimensions?.trim(),
      artwork_quantity: body.artwork_quantity?.trim(),
      target_timeline: body.target_timeline?.trim(),
      reference_artwork_id: body.reference_artwork_id?.trim(),
      project_brief: body.project_brief?.trim(),
      space_image_urls: Array.isArray(body.space_image_urls)
        ? body.space_image_urls
        : [],
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/inquiries] 失敗:", error);
    return NextResponse.json(
      { error: "建立空間專案工單失敗，請稍後再試。" },
      { status: 500 }
    );
  }
}
