import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/auth";

// GET /api/admin/auth/me — 解析 admin_session 回傳目前登入管理員資訊
export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const user = await verifyAdminSessionToken(token);

  if (!user) {
    return NextResponse.json(
      { authenticated: false, error: "尚未登入或工作階段已過期。" },
      { status: 401 }
    );
  }

  return NextResponse.json({
    authenticated: true,
    user,
  });
}
