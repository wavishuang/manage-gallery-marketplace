import { NextRequest, NextResponse } from "next/server";
import { AccountStatus, KycStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getAdminUsersOverview,
  getFallbackUserStore,
  isStaffRole,
  isUsersTableMissingError,
  type UserRoleValue,
} from "@/lib/users";

const ALLOWED_ROLES: UserRoleValue[] = [
  "BUYER",
  "ARTIST",
  "GALLERY",
  "COLLECTOR",
  "ADMIN",
  "CURATOR",
  "REVIEWER",
];

// GET /api/admin/users?role=ALL|ARTIST|GALLERY|COLLECTOR|BUYER|ADMIN|CURATOR|REVIEWER|STAFF|SELLERS&kycStatus=...&q=...
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await getAdminUsersOverview({
      role: searchParams.get("role"),
      kycStatus: searchParams.get("kycStatus"),
      accountStatus: searchParams.get("accountStatus"),
      q: searchParams.get("q"),
    });

    return NextResponse.json({
      count: data.users.length,
      kpis: data.kpis,
      users: data.users,
      schemaSyncRequired: data.schemaSyncRequired,
    });
  } catch (error) {
    console.error("[GET /api/admin/users] 失敗:", error);
    return NextResponse.json(
      { error: "無法取得人員管理清單" },
      { status: 500 }
    );
  }
}

// POST /api/admin/users — 超級管理員新增內部策展人 / 審核專員 / 管理員帳號
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      displayName?: string;
      email?: string;
      phone?: string;
      role?: string;
      staffPermissions?: string[];
      customCommissionRate?: number | null;
      commissionNote?: string;
    };

    const displayName = body.displayName?.trim();
    const email = body.email?.trim().toLowerCase();
    const roleRaw = (body.role?.trim().toUpperCase() ?? "CURATOR") as UserRoleValue;

    if (!displayName) {
      return NextResponse.json(
        { error: "請填寫人員姓名或顯示名稱" },
        { status: 400 }
      );
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "請填寫有效的電子郵件信箱" },
        { status: 400 }
      );
    }
    if (!ALLOWED_ROLES.includes(roleRaw)) {
      return NextResponse.json(
        { error: "無效的角色類型" },
        { status: 400 }
      );
    }

    const prefix = isStaffRole(roleRaw)
      ? `staff-${roleRaw.toLowerCase()}`
      : `user-${roleRaw.toLowerCase()}`;
    const userId = `${prefix}-${Date.now().toString(36).slice(-5)}`;
    const permissions = Array.isArray(body.staffPermissions)
      ? body.staffPermissions
          .map((p) => String(p).trim())
          .filter(Boolean)
      : roleRaw === "ADMIN"
        ? [
            "REVIEW_ARTWORKS",
            "MANAGE_EXHIBITIONS",
            "RECONCILE_ORDERS",
            "MANAGE_USERS",
            "MANAGE_RENTALS",
          ]
        : roleRaw === "CURATOR"
          ? ["MANAGE_EXHIBITIONS", "REVIEW_ARTWORKS"]
          : roleRaw === "REVIEWER"
            ? ["REVIEW_ARTWORKS", "RECONCILE_ORDERS"]
            : [];

    const now = new Date();
    const parsedRate =
      typeof body.customCommissionRate === "number" &&
      Number.isFinite(body.customCommissionRate) &&
      body.customCommissionRate >= 0 &&
      body.customCommissionRate <= 0.5
        ? body.customCommissionRate
        : null;

    let schemaSyncRequired = false;
    try {
      await prisma.users.create({
        data: {
          user_id: userId,
          display_name: displayName,
          email,
          phone: body.phone?.trim() || null,
          role: roleRaw as UserRole,
          kyc_status: isStaffRole(roleRaw)
            ? KycStatus.VERIFIED
            : KycStatus.PENDING,
          kyc_submitted_at: now,
          kyc_verified_at: isStaffRole(roleRaw) ? now : null,
          kyc_document_ref: isStaffRole(roleRaw)
            ? "超級管理員直接建檔授權"
            : "管理員建檔（待實名覆核）",
          kyc_note: isStaffRole(roleRaw) ? "平台後台團隊成員" : null,
          custom_commission_rate: parsedRate,
          commission_note: body.commissionNote?.trim() || null,
          account_status: AccountStatus.ACTIVE,
          staff_permissions: permissions,
        },
      });
    } catch (err) {
      if (isUsersTableMissingError(err)) {
        schemaSyncRequired = true;
        getFallbackUserStore().set(userId, {
          userId,
          displayName,
          email,
          phone: body.phone?.trim() || null,
          role: roleRaw,
          kycStatus: isStaffRole(roleRaw) ? "VERIFIED" : "PENDING",
          kycVerifiedAt: isStaffRole(roleRaw) ? now.toISOString() : null,
          kycNote: isStaffRole(roleRaw) ? "平台後台團隊成員" : "待實名覆核",
          customCommissionRate: parsedRate,
          commissionNote: body.commissionNote?.trim() || null,
          accountStatus: "ACTIVE",
          staffPermissions: permissions,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        });
      } else {
        throw err;
      }
    }

    const overview = await getAdminUsersOverview();
    const createdUser = overview.users.find((u) => u.userId === userId) ?? null;

    return NextResponse.json(
      {
        user: createdUser,
        kpis: overview.kpis,
        schemaSyncRequired,
        message: schemaSyncRequired
          ? `已新增後台人員「${displayName}」（目前為暫存模式，請至前台主專案執行 npx prisma db push 以永久寫入 Users 表）。`
          : `已成功建立帳號「${displayName}」（${roleRaw}）。`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/admin/users] 失敗:", error);
    return NextResponse.json(
      { error: "建立人員帳號失敗（可能 Email 已重複）" },
      { status: 500 }
    );
  }
}
