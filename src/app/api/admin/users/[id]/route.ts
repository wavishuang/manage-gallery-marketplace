import { NextRequest, NextResponse } from "next/server";
import { AccountStatus, KycStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getAdminUsersOverview,
  getFallbackUserStore,
  isUsersTableMissingError,
  type AccountStatusValue,
  type KycStatusValue,
  type UserRoleValue,
} from "@/lib/users";

const VALID_ROLES: UserRoleValue[] = [
  "BUYER",
  "ARTIST",
  "GALLERY",
  "COLLECTOR",
  "ADMIN",
  "CURATOR",
  "REVIEWER",
];

const VALID_KYC: KycStatusValue[] = [
  "UNVERIFIED",
  "PENDING",
  "VERIFIED",
  "REJECTED",
  "SUSPENDED",
];

const VALID_ACCOUNT_STATUS: AccountStatusValue[] = ["ACTIVE", "SUSPENDED"];

// GET /api/admin/users/[id] — 取得單一會員／賣家／團隊成員完整詳情
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = decodeURIComponent(id).trim();
    const overview = await getAdminUsersOverview();
    const user = overview.users.find((u) => u.userId === userId);
    if (!user) {
      return NextResponse.json({ error: "找不到指定人員帳號" }, { status: 404 });
    }
    return NextResponse.json({
      user,
      schemaSyncRequired: overview.schemaSyncRequired,
    });
  } catch (error) {
    console.error("[GET /api/admin/users/[id]] 失敗:", error);
    return NextResponse.json(
      { error: "讀取人員詳情失敗" },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/users/[id] — KYC 審核 / 專屬佣金費率 / 停權恢復 / 角色權限調整
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = decodeURIComponent(id).trim();

    const overviewBefore = await getAdminUsersOverview();
    const target = overviewBefore.users.find((u) => u.userId === userId);
    if (!target) {
      return NextResponse.json({ error: "找不到指定人員帳號" }, { status: 404 });
    }

    const body = (await request.json()) as {
      kycStatus?: string;
      kycNote?: string | null;
      payoutAccountVerified?: boolean;
      /** 傳入 0 ~ 0.5 代表專屬費率；傳入 null 代表恢復系統標準費率 */
      customCommissionRate?: number | null;
      commissionNote?: string | null;
      commissionValidUntil?: string | null;
      accountStatus?: string;
      suspensionReason?: string | null;
      role?: string;
      staffPermissions?: string[];
      displayName?: string;
      phone?: string | null;
    };

    const nextKyc =
      body.kycStatus !== undefined
        ? (body.kycStatus.trim().toUpperCase() as KycStatusValue)
        : target.kycStatus;
    if (!VALID_KYC.includes(nextKyc)) {
      return NextResponse.json({ error: "無效的 KYC 狀態值" }, { status: 400 });
    }

    const nextAccountStatus =
      body.accountStatus !== undefined
        ? (body.accountStatus.trim().toUpperCase() as AccountStatusValue)
        : target.accountStatus;
    if (!VALID_ACCOUNT_STATUS.includes(nextAccountStatus)) {
      return NextResponse.json({ error: "無效的帳號狀態值" }, { status: 400 });
    }

    const nextRole =
      body.role !== undefined
        ? (body.role.trim().toUpperCase() as UserRoleValue)
        : target.role;
    if (!VALID_ROLES.includes(nextRole)) {
      return NextResponse.json({ error: "無效的角色權限值" }, { status: 400 });
    }

    let nextRate = target.customCommissionRate;
    if (body.customCommissionRate !== undefined) {
      if (body.customCommissionRate === null) {
        nextRate = null;
      } else {
        const num = Number(body.customCommissionRate);
        if (!Number.isFinite(num) || num < 0 || num > 0.5) {
          return NextResponse.json(
            { error: "專屬佣金費率需介於 0% 至 50%（0 ~ 0.5）之間" },
            { status: 400 }
          );
        }
        nextRate = Math.round(num * 10000) / 10000;
      }
    }

    const nextCommissionValidUntil =
      body.commissionValidUntil !== undefined
        ? body.commissionValidUntil && body.commissionValidUntil.trim()
          ? new Date(body.commissionValidUntil)
          : null
        : target.commissionValidUntil
          ? new Date(target.commissionValidUntil)
          : null;

    if (
      nextCommissionValidUntil &&
      Number.isNaN(nextCommissionValidUntil.getTime())
    ) {
      return NextResponse.json(
        { error: "費率到期日格式錯誤" },
        { status: 400 }
      );
    }

    const nextCommissionNote =
      body.commissionNote !== undefined
        ? body.commissionNote?.trim() || null
        : nextRate === null
          ? null
          : target.commissionNote;

    const nextKycNote =
      body.kycNote !== undefined
        ? body.kycNote?.trim() || null
        : target.kycNote;

    const nextPayoutVerified =
      body.payoutAccountVerified !== undefined
        ? Boolean(body.payoutAccountVerified)
        : body.kycStatus !== undefined
          ? nextKyc === "VERIFIED"
          : target.payoutAccountVerified;

    const nextSuspensionReason =
      body.suspensionReason !== undefined
        ? body.suspensionReason?.trim() || null
        : nextAccountStatus === "ACTIVE"
          ? null
          : target.suspensionReason;

    const nextPermissions =
      body.staffPermissions !== undefined
        ? body.staffPermissions.map((p) => String(p).trim()).filter(Boolean)
        : target.staffPermissions;

    const nextDisplayName =
      body.displayName !== undefined && body.displayName.trim()
        ? body.displayName.trim()
        : target.displayName;

    const nextPhone =
      body.phone !== undefined ? body.phone?.trim() || null : target.phone;

    const now = new Date();
    const nextKycVerifiedAt =
      nextKyc === "VERIFIED"
        ? target.kycVerifiedAt
          ? new Date(target.kycVerifiedAt)
          : now
        : null;

    // 1. 若變更了 KYC 狀態，永遠即時同步更新真實 Listings 資料表的 seller_kyc_verified
    let syncedListingsCount = 0;
    if (body.kycStatus !== undefined) {
      const syncResult = await prisma.listings.updateMany({
        where: { seller_id: userId },
        data: { seller_kyc_verified: nextKyc === "VERIFIED" },
      });
      syncedListingsCount = syncResult.count;
    }

    // 2. 寫入 Users 資料表（若尚未 db push，降級寫入伺服器覆蓋層並回傳提示）
    let schemaSyncRequired = false;
    try {
      await prisma.users.upsert({
        where: { user_id: userId },
        create: {
          user_id: userId,
          display_name: nextDisplayName,
          email: target.email,
          phone: nextPhone,
          role: nextRole as UserRole,
          kyc_status: nextKyc as KycStatus,
          kyc_submitted_at: target.kycSubmittedAt
            ? new Date(target.kycSubmittedAt)
            : now,
          kyc_verified_at: nextKycVerifiedAt,
          kyc_document_ref: target.kycDocumentRef,
          kyc_note: nextKycNote,
          payout_bank_code: target.payoutBankCode,
          payout_bank_name: target.payoutBankName,
          payout_account_mask: target.payoutAccountMask,
          payout_account_verified: nextPayoutVerified,
          custom_commission_rate: nextRate,
          commission_note: nextCommissionNote,
          commission_valid_until: nextCommissionValidUntil,
          account_status: nextAccountStatus as AccountStatus,
          suspension_reason: nextSuspensionReason,
          staff_permissions: nextPermissions,
        },
        update: {
          display_name: nextDisplayName,
          phone: nextPhone,
          role: nextRole as UserRole,
          kyc_status: nextKyc as KycStatus,
          kyc_verified_at: nextKycVerifiedAt,
          kyc_note: nextKycNote,
          payout_account_verified: nextPayoutVerified,
          custom_commission_rate: nextRate,
          commission_note: nextCommissionNote,
          commission_valid_until: nextCommissionValidUntil,
          account_status: nextAccountStatus as AccountStatus,
          suspension_reason: nextSuspensionReason,
          staff_permissions: nextPermissions,
        },
      });
    } catch (err) {
      if (isUsersTableMissingError(err)) {
        schemaSyncRequired = true;
        const store = getFallbackUserStore();
        const prev = store.get(userId);
        store.set(userId, {
          ...prev,
          userId,
          displayName: nextDisplayName,
          email: target.email,
          phone: nextPhone,
          role: nextRole,
          kycStatus: nextKyc,
          kycVerifiedAt: nextKycVerifiedAt?.toISOString() ?? null,
          kycNote: nextKycNote,
          payoutAccountVerified: nextPayoutVerified,
          customCommissionRate: nextRate,
          commissionNote: nextCommissionNote,
          commissionValidUntil: nextCommissionValidUntil?.toISOString() ?? null,
          accountStatus: nextAccountStatus,
          suspensionReason: nextSuspensionReason,
          staffPermissions: nextPermissions,
          updatedAt: now.toISOString(),
        });
      } else {
        throw err;
      }
    }

    const overviewAfter = await getAdminUsersOverview();
    const updatedUser =
      overviewAfter.users.find((u) => u.userId === userId) ?? null;

    const actionLabels: string[] = [];
    if (body.kycStatus !== undefined) {
      actionLabels.push(
        `KYC 狀態更新為 ${nextKyc}${
          syncedListingsCount > 0
            ? `（已同步更新 ${syncedListingsCount} 筆作品上架認證）`
            : ""
        }`
      );
    }
    if (body.customCommissionRate !== undefined) {
      actionLabels.push(
        nextRate === null
          ? "已恢復系統標準抽成費率（一級 30%／二級 15%）"
          : `專屬佣金費率設定為 ${(nextRate * 100).toFixed(1)}%`
      );
    }
    if (body.accountStatus !== undefined) {
      actionLabels.push(
        nextAccountStatus === "SUSPENDED" ? "帳號已停權" : "帳號已恢復正常使用"
      );
    }
    if (body.role !== undefined || body.staffPermissions !== undefined) {
      actionLabels.push(`角色權限更新為 ${nextRole}`);
    }

    return NextResponse.json({
      user: updatedUser,
      kpis: overviewAfter.kpis,
      syncedListingsCount,
      schemaSyncRequired,
      message:
        actionLabels.length > 0
          ? `已更新「${nextDisplayName}」：${actionLabels.join("、")}。`
          : `已儲存「${nextDisplayName}」的資料變更。`,
    });
  } catch (error) {
    console.error("[PATCH /api/admin/users/[id]] 失敗:", error);
    return NextResponse.json(
      { error: "更新人員狀態或權限失敗" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/users/[id] — 刪除內部測試／團隊帳號（禁止刪除有上架作品或訂單紀錄之賣家／買家）
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = decodeURIComponent(id).trim();
    const overview = await getAdminUsersOverview();
    const target = overview.users.find((u) => u.userId === userId);
    if (!target) {
      return NextResponse.json({ error: "找不到指定人員帳號" }, { status: 404 });
    }

    if (target.listings.length > 0 || target.orders.length > 0) {
      return NextResponse.json(
        {
          error:
            "此帳號擁有歷史上架作品或訂單交易紀錄，為確保履歷完整禁止刪除，請改用「停權帳號」。",
        },
        { status: 400 }
      );
    }

    let schemaSyncRequired = false;
    try {
      await prisma.users.delete({ where: { user_id: userId } });
    } catch (err) {
      if (isUsersTableMissingError(err)) {
        schemaSyncRequired = true;
        getFallbackUserStore().set(userId, {
          userId,
          deleted: true,
          updatedAt: new Date().toISOString(),
        });
      } else {
        throw err;
      }
    }

    const after = await getAdminUsersOverview();
    return NextResponse.json({
      deletedId: userId,
      kpis: after.kpis,
      schemaSyncRequired,
      message: `已移除人員帳號「${target.displayName}」。`,
    });
  } catch (error) {
    console.error("[DELETE /api/admin/users/[id]] 失敗:", error);
    return NextResponse.json(
      { error: "移除人員帳號失敗" },
      { status: 500 }
    );
  }
}
