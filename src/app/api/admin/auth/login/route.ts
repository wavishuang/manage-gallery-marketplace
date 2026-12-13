import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  shouldUseSecureCookie,
  signAdminSessionToken,
  timingSafeStringEqual,
  type AdminSessionRole,
  type AdminSessionUser,
} from "@/lib/auth";

const ALL_ADMIN_PERMISSIONS = [
  "REVIEW_ARTWORKS",
  "MANAGE_EXHIBITIONS",
  "RECONCILE_ORDERS",
  "MANAGE_USERS",
  "MANAGE_RENTALS",
];

// POST /api/admin/auth/login — 雙軌驗證（資料庫管理員／策展人 + .env.local 超級管理員）
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const rememberMe = Boolean(body.rememberMe);

    if (!email || !password) {
      return NextResponse.json(
        { error: "請輸入管理員電子信箱與密碼。" },
        { status: 400 }
      );
    }

    const superAdminEmail = (
      process.env.SUPER_ADMIN_EMAIL?.trim() || "admin@destiny-eye.com"
    ).toLowerCase();
    const superAdminPassword =
      process.env.SUPER_ADMIN_PASSWORD ?? "Admin@2026!";
    const staffInitialPassword =
      process.env.STAFF_INITIAL_PASSWORD?.trim() || null;

    let authenticatedUser: AdminSessionUser | null = null;

    // 軌道 1：優先比對資料庫 Users 表中的管理員／策展人／審核專員帳號
    try {
      const dbUser = await prisma.users.findUnique({
        where: { email },
      });

      if (
        dbUser &&
        dbUser.account_status === "ACTIVE" &&
        (dbUser.role === "ADMIN" ||
          dbUser.role === "CURATOR" ||
          dbUser.role === "REVIEWER")
      ) {
        const matchesSuperEmail = email === superAdminEmail;
        const matchesSuperPwd = await timingSafeStringEqual(
          password,
          superAdminPassword
        );
        const matchesStaffPwd =
          staffInitialPassword !== null
            ? await timingSafeStringEqual(password, staffInitialPassword)
            : false;

        if ((matchesSuperEmail && matchesSuperPwd) || matchesStaffPwd) {
          const resolvedRole: AdminSessionRole = matchesSuperEmail
            ? "SUPER_ADMIN"
            : (dbUser.role as AdminSessionRole);

          authenticatedUser = {
            sub: dbUser.user_id,
            name: dbUser.display_name,
            email: dbUser.email,
            role: resolvedRole,
            permissions:
              resolvedRole === "SUPER_ADMIN"
                ? ALL_ADMIN_PERMISSIONS
                : dbUser.staff_permissions,
          };
        }
      }
    } catch {
      // 若資料庫暫時查詢異常，自動交由軌道 2（超級管理員緊急登入）處理
    }

    // 軌道 2：比對 .env.local 超級管理員緊急／初始憑證（SUPER_ADMIN）
    if (!authenticatedUser) {
      const emailMatched = await timingSafeStringEqual(email, superAdminEmail);
      const passwordMatched = await timingSafeStringEqual(
        password,
        superAdminPassword
      );

      if (emailMatched && passwordMatched) {
        authenticatedUser = {
          sub: "super-admin-root",
          name: "墨白朱青超級管理員",
          email: superAdminEmail,
          role: "SUPER_ADMIN",
          permissions: ALL_ADMIN_PERMISSIONS,
        };
      }
    }

    if (!authenticatedUser) {
      return NextResponse.json(
        { error: "帳號或密碼不正確，請重新確認後再試。" },
        { status: 401 }
      );
    }

    const { token, maxAge } = await signAdminSessionToken(
      authenticatedUser,
      rememberMe
    );

    const response = NextResponse.json({
      authenticated: true,
      user: authenticatedUser,
      rememberMe,
      message: `歡迎回來，${authenticatedUser.name}。`,
    });

    response.cookies.set({
      name: ADMIN_SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(request),
      path: "/",
      maxAge,
    });

    return response;
  } catch (error) {
    console.error("[POST /api/admin/auth/login] 失敗:", error);
    return NextResponse.json(
      { error: "登入驗證發生異常，請稍後再試。" },
      { status: 500 }
    );
  }
}
