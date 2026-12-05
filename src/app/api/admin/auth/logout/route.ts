import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, shouldUseSecureCookie } from "@/lib/auth";

// POST /api/admin/auth/logout — 清除 admin_session Cookie
export async function POST(request: NextRequest) {
  const response = NextResponse.json({
    ok: true,
    message: "已安全登出管理後台。",
  });

  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 0,
  });

  return response;
}
