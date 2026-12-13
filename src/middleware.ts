import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  sanitizeRedirectPath,
  verifyAdminSessionToken,
} from "@/lib/auth";

const PUBLIC_API_PATHS = new Set([
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
]);

function isStaticAsset(pathname: string): boolean {
  if (
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt"
  ) {
    return true;
  }
  return /\.(?:png|jpe?g|gif|svg|webp|ico|css|js|woff2?|ttf|map)$/i.test(
    pathname
  );
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  // 允許登入與登出公開 API 通過
  if (PUBLIC_API_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifyAdminSessionToken(token);

  // 已登入訪客造訪 /login -> 自動導回首頁或原目標路徑
  if (pathname === "/login") {
    if (session) {
      const target = sanitizeRedirectPath(
        request.nextUrl.searchParams.get("redirect")
      );
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  // 未登入者攔截邏輯
  if (!session) {
    // 所有受保護 API（/api/admin/*、/api/upload、/api/orders 等）回傳 401 JSON
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error: "未授權存取，請先登入墨白朱青管理後台。",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      );
    }

    // 所有後台頁面自動導向 /login 並帶上 ?redirect= 參數
    const loginUrl = new URL("/login", request.url);
    const fullTarget = `${pathname}${search || ""}`;
    loginUrl.searchParams.set("redirect", fullTarget);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * 攔截所有頁面與 API 路由，排除 Next.js 內部靜態檔案與圖片優化路徑
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
