import { Prisma, UserRole, KycStatus, AccountStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type UserRoleValue =
  | "BUYER"
  | "ARTIST"
  | "GALLERY"
  | "COLLECTOR"
  | "ADMIN"
  | "CURATOR"
  | "REVIEWER";

export type KycStatusValue =
  | "UNVERIFIED"
  | "PENDING"
  | "VERIFIED"
  | "REJECTED"
  | "SUSPENDED";

export type AccountStatusValue = "ACTIVE" | "SUSPENDED";

export const STAFF_ROLES: UserRoleValue[] = ["ADMIN", "CURATOR", "REVIEWER"];
export const SELLER_ROLES: UserRoleValue[] = ["ARTIST", "GALLERY", "COLLECTOR"];

export const STAFF_PERMISSION_OPTIONS = [
  {
    code: "REVIEW_ARTWORKS",
    label: "作品真偽與上架審核",
    desc: "審核新提交作品、二級轉售實拍與退回修訂",
  },
  {
    code: "MANAGE_EXHIBITIONS",
    label: "策展專題與文案發佈",
    desc: "編輯策展文案、上傳封面圖與控制專題上下架",
  },
  {
    code: "RECONCILE_ORDERS",
    label: "銀行匯款核帳與託管撥款",
    desc: "核對買家後五碼、確認收款與釋出逾時訂單",
  },
  {
    code: "MANAGE_USERS",
    label: "人員 KYC 與費率權限控管",
    desc: "核准實名認證、調整專屬佣金與帳號停權",
  },
  {
    code: "MANAGE_RENTALS",
    label: "租賃排程與爭議仲裁",
    desc: "調度換畫物流、48H ROFR 與異常封存",
  },
] as const;

export interface UserListingSummaryDTO {
  listingId: string;
  artworkId: string;
  artworkTitle: string;
  artworkImage: string | null;
  listingType: string;
  status: string;
  price: number;
  createdAt: string;
}

export interface UserOrderSummaryDTO {
  orderId: string;
  artworkId: string;
  artworkTitle: string;
  roleInOrder: "BUYER" | "SELLER";
  counterpartyName: string;
  totalAmount: number;
  status: string;
  createdAt: string;
}

export interface AdminUserDTO {
  userId: string;
  displayName: string;
  email: string;
  phone: string | null;
  role: UserRoleValue;
  kycStatus: KycStatusValue;
  kycSubmittedAt: string | null;
  kycVerifiedAt: string | null;
  kycDocumentRef: string | null;
  kycNote: string | null;
  payoutBankCode: string | null;
  payoutBankName: string | null;
  payoutAccountMask: string | null;
  payoutAccountVerified: boolean;
  /** 特邀藝術家／畫廊專屬抽成比例 (0.00 ~ 0.50)，null 表示採用系統標準（一級 30% / 二級 15%） */
  customCommissionRate: number | null;
  commissionNote: string | null;
  commissionValidUntil: string | null;
  accountStatus: AccountStatusValue;
  suspensionReason: string | null;
  staffPermissions: string[];
  /** 統計指標 */
  artworkCount: number;
  activeListingCount: number;
  soldCount: number;
  cumulativeGmv: number;
  catalogValue: number;
  /** 關聯紀錄（供詳情抽屜呈現） */
  listings: UserListingSummaryDTO[];
  orders: UserOrderSummaryDTO[];
  location: string | null;
  source: "DB_USERS" | "DERIVED_PROFILE" | "STAFF_SEED";
  createdAt: string;
  updatedAt: string;
}

export interface UsersOverviewData {
  users: AdminUserDTO[];
  kpis: {
    totalUsers: number;
    pendingKycCount: number;
    verifiedArtistsAndGalleries: number;
    customCommissionCount: number;
    suspendedCount: number;
    staffCount: number;
  };
  schemaSyncRequired: boolean;
}

interface KnownSellerSeed {
  displayName: string;
  email: string;
  phone: string;
  kycDocumentRef: string;
  payoutBankCode: string;
  payoutBankName: string;
  payoutAccountMask: string;
  payoutAccountVerified: boolean;
  location: string;
}

const KNOWN_SELLER_PROFILES: Record<string, KnownSellerSeed> = {
  "seller-artist-lin": {
    displayName: "林澄川工作室 (Cheng-Chuan Lin)",
    email: "studio.lin@mojing-artist.tw",
    phone: "0912-345-611",
    kycDocumentRef: "TW-ID-A12****891（藝術家實名認證）",
    payoutBankCode: "822",
    payoutBankName: "中國信託商業銀行 敦南分行",
    payoutAccountMask: "****-****-48219",
    payoutAccountVerified: true,
    location: "台北・淡水工作室",
  },
  "seller-artist-su": {
    displayName: "蘇沐晴工作室 (Mu-Ching Su)",
    email: "studio.su@mojing-artist.tw",
    phone: "0928-410-223",
    kycDocumentRef: "TW-ID-F22****410（藝術家實名認證）",
    payoutBankCode: "013",
    payoutBankName: "國泰世華銀行 仁愛分行",
    payoutAccountMask: "****-****-73105",
    payoutAccountVerified: true,
    location: "台北・大安工作室",
  },
  "seller-artist-chen": {
    displayName: "陳柏均工作室 (Po-Chun Chen)",
    email: "studio.chen@mojing-artist.tw",
    phone: "0933-882-514",
    kycDocumentRef: "TW-ID-B12****309（藝術家實名認證）",
    payoutBankCode: "808",
    payoutBankName: "玉山商業銀行 市政分行",
    payoutAccountMask: "****-****-20418",
    payoutAccountVerified: true,
    location: "台中・西區工作室",
  },
  "seller-artist-kao": {
    displayName: "高羽柔工作室 (Yu-Jou Kao)",
    email: "studio.kao@mojing-artist.tw",
    phone: "0955-618-902",
    kycDocumentRef: "TW-ID-H22****776（藝術家實名認證）",
    payoutBankCode: "012",
    payoutBankName: "台北富邦銀行 內湖分行",
    payoutAccountMask: "****-****-99104",
    payoutAccountVerified: true,
    location: "台北・內湖工作室",
  },
  "dealer-songshan-gallery": {
    displayName: "松菸當代畫廊 (Songshan Contemporary)",
    email: "curator@songshan-contemporary.tw",
    phone: "02-2765-8810",
    kycDocumentRef: "TW-UBN-54829103（法人營業登記）",
    payoutBankCode: "004",
    payoutBankName: "臺灣銀行 松山分行",
    payoutAccountMask: "****-****-61209",
    payoutAccountVerified: true,
    location: "台北・信義松菸",
  },
  "collector-wang-01": {
    displayName: "私人藏家 Wang (台北大安)",
    email: "collector.wang@private-art.tw",
    phone: "0910-772-331",
    kycDocumentRef: "TW-ID-A12****552（待人工覆核證件）",
    payoutBankCode: "822",
    payoutBankName: "中國信託商業銀行 大安分行",
    payoutAccountMask: "****-****-11820",
    payoutAccountVerified: false,
    location: "台北・大安區",
  },
  "collector-wu-02": {
    displayName: "私人藏家 Wu",
    email: "collector.wu@private-art.tw",
    phone: "0921-510-884",
    kycDocumentRef: "TW-ID-C12****104（藏家實名認證）",
    payoutBankCode: "013",
    payoutBankName: "國泰世華銀行 松江分行",
    payoutAccountMask: "****-****-55391",
    payoutAccountVerified: true,
    location: "台北・中山區",
  },
  "collector-chang-03": {
    displayName: "私人藏家 Chang",
    email: "collector.chang@private-art.tw",
    phone: "0988-203-119",
    kycDocumentRef: "TW-ID-E22****618（藏家實名認證）",
    payoutBankCode: "808",
    payoutBankName: "玉山商業銀行 營業部",
    payoutAccountMask: "****-****-84920",
    payoutAccountVerified: true,
    location: "高雄・鼓山區",
  },
  "collector-lin-vip": {
    displayName: "VIP 藏家 L. (信義區)",
    email: "vip.lin@private-art.tw",
    phone: "0966-991-007",
    kycDocumentRef: "TW-ID-A22****990（VIP 藏家認證）",
    payoutBankCode: "012",
    payoutBankName: "台北富邦銀行 信義分行",
    payoutAccountMask: "****-****-33018",
    payoutAccountVerified: true,
    location: "台北・信義區",
  },
};

const DEFAULT_STAFF_SEEDS: Array<{
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  role: UserRoleValue;
  staffPermissions: string[];
}> = [
  {
    userId: "staff-admin-01",
    displayName: "林執中（超級管理員）",
    email: "director@mojing-gallery.tw",
    phone: "02-2700-8801",
    role: "ADMIN",
    staffPermissions: [
      "REVIEW_ARTWORKS",
      "MANAGE_EXHIBITIONS",
      "RECONCILE_ORDERS",
      "MANAGE_USERS",
      "MANAGE_RENTALS",
    ],
  },
  {
    userId: "staff-curator-01",
    displayName: "沈語澄（首席策展人）",
    email: "curator@mojing-gallery.tw",
    phone: "02-2700-8802",
    role: "CURATOR",
    staffPermissions: ["MANAGE_EXHIBITIONS", "REVIEW_ARTWORKS"],
  },
  {
    userId: "staff-reviewer-01",
    displayName: "周承翰（風控審核專員）",
    email: "risk.review@mojing-gallery.tw",
    phone: "02-2700-8803",
    role: "REVIEWER",
    staffPermissions: [
      "REVIEW_ARTWORKS",
      "RECONCILE_ORDERS",
      "MANAGE_RENTALS",
    ],
  },
];

// 當 Supabase 尚未由前台主專案執行 `npx prisma db push` 建立 Users 資料表時，
// 以此伺服器記憶體覆蓋層暫存人員操作（KYC 狀態仍會同步寫入真實 Listings 資料表）。
export interface FallbackUserOverride {
  userId: string;
  displayName?: string;
  email?: string;
  phone?: string | null;
  role?: UserRoleValue;
  kycStatus?: KycStatusValue;
  kycVerifiedAt?: string | null;
  kycNote?: string | null;
  payoutAccountVerified?: boolean;
  customCommissionRate?: number | null;
  commissionNote?: string | null;
  commissionValidUntil?: string | null;
  accountStatus?: AccountStatusValue;
  suspensionReason?: string | null;
  staffPermissions?: string[];
  deleted?: boolean;
  createdAt?: string;
  updatedAt: string;
}

const globalForUserFallback = globalThis as unknown as {
  __mojingUserFallbackStore?: Map<string, FallbackUserOverride>;
};

export function getFallbackUserStore(): Map<string, FallbackUserOverride> {
  if (!globalForUserFallback.__mojingUserFallbackStore) {
    globalForUserFallback.__mojingUserFallbackStore = new Map();
  }
  return globalForUserFallback.__mojingUserFallbackStore;
}

export function isUsersTableMissingError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2021" || error.code === "P2022";
  }
  if (error instanceof Error) {
    return (
      error.message.includes("does not exist") ||
      error.message.includes("P2021") ||
      error.message.includes("P2022")
    );
  }
  return false;
}

function mapBadgeToRole(badge: string): UserRoleValue {
  if (badge === "Artist") return "ARTIST";
  if (badge === "Gallery_Dealer") return "GALLERY";
  return "COLLECTOR";
}

export function isStaffRole(role: UserRoleValue): boolean {
  return STAFF_ROLES.includes(role);
}

export function getDefaultCommissionDescription(role: UserRoleValue): string {
  if (role === "COLLECTOR") return "系統標準：二級轉售 15%（含 8% 藝術家追續權另計）";
  if (role === "ARTIST" || role === "GALLERY") {
    return "系統標準：一級直售 30%／二級轉售 15%";
  }
  return "不適用賣家佣金";
}

export async function getAdminUsersOverview(filters?: {
  role?: string | null;
  kycStatus?: string | null;
  accountStatus?: string | null;
  q?: string | null;
}): Promise<UsersOverviewData> {
  let schemaSyncRequired = false;
  let dbUsers: Array<{
    user_id: string;
    display_name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    kyc_status: KycStatus;
    kyc_submitted_at: Date | null;
    kyc_verified_at: Date | null;
    kyc_document_ref: string | null;
    kyc_note: string | null;
    payout_bank_code: string | null;
    payout_bank_name: string | null;
    payout_account_mask: string | null;
    payout_account_verified: boolean;
    custom_commission_rate: Prisma.Decimal | null;
    commission_note: string | null;
    commission_valid_until: Date | null;
    account_status: AccountStatus;
    suspension_reason: string | null;
    staff_permissions: string[];
    created_at: Date;
    updated_at: Date;
  }> = [];

  try {
    dbUsers = await prisma.users.findMany({
      orderBy: { created_at: "desc" },
    });
  } catch (err) {
    if (isUsersTableMissingError(err)) {
      schemaSyncRequired = true;
    } else {
      throw err;
    }
  }

  const [artists, listings, orders] = await Promise.all([
    prisma.artists_Directory.findMany(),
    prisma.listings.findMany({
      include: {
        artwork: {
          select: {
            artwork_id: true,
            title: true,
            primary_image_url: true,
            current_status: true,
          },
        },
      },
      orderBy: { created_at: "desc" },
    }),
    prisma.orders.findMany({
      include: {
        artwork: {
          select: {
            artwork_id: true,
            title: true,
          },
        },
      },
      orderBy: { created_at: "desc" },
    }),
  ]);

  const artistBySellerId = new Map<string, (typeof artists)[number]>();
  for (const a of artists) {
    if (a.linked_seller_id) {
      artistBySellerId.set(a.linked_seller_id, a);
    }
  }

  // 建立作品最新賣家對應，方便將已付款 Orders 歸戶至賣家累積成交額
  const sellerByArtworkId = new Map<string, string>();
  for (const lst of listings) {
    if (!sellerByArtworkId.has(lst.artwork_id)) {
      sellerByArtworkId.set(lst.artwork_id, lst.seller_id);
    }
  }

  const userMap = new Map<string, AdminUserDTO>();

  // 1. 先載入資料庫中已存在的 Users 資料列
  for (const row of dbUsers) {
    const known = KNOWN_SELLER_PROFILES[row.user_id];
    const artistRec = artistBySellerId.get(row.user_id);
    userMap.set(row.user_id, {
      userId: row.user_id,
      displayName: row.display_name,
      email: row.email,
      phone: row.phone,
      role: row.role as UserRoleValue,
      kycStatus: row.kyc_status as KycStatusValue,
      kycSubmittedAt: row.kyc_submitted_at?.toISOString() ?? null,
      kycVerifiedAt: row.kyc_verified_at?.toISOString() ?? null,
      kycDocumentRef: row.kyc_document_ref ?? known?.kycDocumentRef ?? null,
      kycNote: row.kyc_note,
      payoutBankCode: row.payout_bank_code ?? known?.payoutBankCode ?? null,
      payoutBankName: row.payout_bank_name ?? known?.payoutBankName ?? null,
      payoutAccountMask:
        row.payout_account_mask ?? known?.payoutAccountMask ?? null,
      payoutAccountVerified: row.payout_account_verified,
      customCommissionRate:
        row.custom_commission_rate !== null
          ? Number(row.custom_commission_rate)
          : null,
      commissionNote: row.commission_note,
      commissionValidUntil: row.commission_valid_until?.toISOString() ?? null,
      accountStatus: row.account_status as AccountStatusValue,
      suspensionReason: row.suspension_reason,
      staffPermissions: row.staff_permissions,
      artworkCount: 0,
      activeListingCount: 0,
      soldCount: 0,
      cumulativeGmv: 0,
      catalogValue: 0,
      listings: [],
      orders: [],
      location: artistRec?.location ?? known?.location ?? null,
      source: "DB_USERS",
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    });
  }

  // 2. 從 Listings 與 Artists_Directory 彙整所有賣家並綁定統計資料
  const artworkCountSetByUser = new Map<string, Set<string>>();
  for (const lst of listings) {
    const sid = lst.seller_id;
    let user = userMap.get(sid);
    if (!user) {
      const known = KNOWN_SELLER_PROFILES[sid];
      const artistRec = artistBySellerId.get(sid);
      const role = mapBadgeToRole(lst.seller_badge);
      const nowIso = lst.created_at.toISOString();
      user = {
        userId: sid,
        displayName:
          known?.displayName ??
          (artistRec ? `${artistRec.display_name}工作室` : sid),
        email: known?.email ?? `${sid}@seller.mojing-gallery.tw`,
        phone: known?.phone ?? null,
        role,
        kycStatus: lst.seller_kyc_verified ? "VERIFIED" : "PENDING",
        kycSubmittedAt: nowIso,
        kycVerifiedAt: lst.seller_kyc_verified ? nowIso : null,
        kycDocumentRef:
          known?.kycDocumentRef ?? "實名證件影本已上傳（系統彙整）",
        kycNote: lst.seller_kyc_verified
          ? "已完成實名與收款帳戶驗證"
          : "待管理員審核實名證件與作品所有權證明",
        payoutBankCode: known?.payoutBankCode ?? "822",
        payoutBankName: known?.payoutBankName ?? "中國信託商業銀行",
        payoutAccountMask: known?.payoutAccountMask ?? "****-****-00000",
        payoutAccountVerified:
          known?.payoutAccountVerified ?? lst.seller_kyc_verified,
        customCommissionRate: null,
        commissionNote: null,
        commissionValidUntil: null,
        accountStatus: "ACTIVE",
        suspensionReason: null,
        staffPermissions: [],
        artworkCount: 0,
        activeListingCount: 0,
        soldCount: 0,
        cumulativeGmv: 0,
        catalogValue: 0,
        listings: [],
        orders: [],
        location: artistRec?.location ?? known?.location ?? null,
        source: "DERIVED_PROFILE",
        createdAt: nowIso,
        updatedAt: lst.updated_at.toISOString(),
      };
      userMap.set(sid, user);
    } else if (user.source === "DERIVED_PROFILE") {
      // 若同賣家有任何一筆上架為未驗證，顯示為 PENDING
      if (!lst.seller_kyc_verified && user.kycStatus === "VERIFIED") {
        user.kycStatus = "PENDING";
      }
    }

    const price = Number(lst.price ?? 0);
    const awSet = artworkCountSetByUser.get(sid) ?? new Set<string>();
    awSet.add(lst.artwork_id);
    artworkCountSetByUser.set(sid, awSet);
    user.artworkCount = awSet.size;

    if (lst.status === "Active" || lst.status === "Pending_Review") {
      user.activeListingCount += 1;
      user.catalogValue += price;
    }
    if (lst.status === "Sold") {
      user.soldCount += 1;
      user.cumulativeGmv += price;
    }

    user.listings.push({
      listingId: lst.listing_id,
      artworkId: lst.artwork_id,
      artworkTitle: lst.artwork.title,
      artworkImage: lst.artwork.primary_image_url,
      listingType: lst.listing_type,
      status: lst.status,
      price,
      createdAt: lst.created_at.toISOString(),
    });
  }

  // 3. 從 Orders 彙整買家紀錄，並將已收款 (paid) 訂單計入賣家累積成交額
  const countedSoldArtworksBySeller = new Map<string, Set<string>>();
  for (const lst of listings) {
    if (lst.status === "Sold") {
      const s = countedSoldArtworksBySeller.get(lst.seller_id) ?? new Set();
      s.add(lst.artwork_id);
      countedSoldArtworksBySeller.set(lst.seller_id, s);
    }
  }

  for (const ord of orders) {
    const buyerId = ord.buyer_user_id;
    let buyer = userMap.get(buyerId);
    if (!buyer) {
      buyer = {
        userId: buyerId,
        displayName: ord.buyer_name,
        email: ord.buyer_email,
        phone: ord.buyer_phone,
        role: "BUYER",
        kycStatus: "UNVERIFIED",
        kycSubmittedAt: null,
        kycVerifiedAt: null,
        kycDocumentRef: null,
        kycNote: "一般買家／藏家帳號（無須賣家 KYC）",
        payoutBankCode: null,
        payoutBankName: null,
        payoutAccountMask: null,
        payoutAccountVerified: false,
        customCommissionRate: null,
        commissionNote: null,
        commissionValidUntil: null,
        accountStatus: "ACTIVE",
        suspensionReason: null,
        staffPermissions: [],
        artworkCount: 0,
        activeListingCount: 0,
        soldCount: 0,
        cumulativeGmv: 0,
        catalogValue: 0,
        listings: [],
        orders: [],
        location: null,
        source: "DERIVED_PROFILE",
        createdAt: ord.created_at.toISOString(),
        updatedAt: ord.updated_at.toISOString(),
      };
      userMap.set(buyerId, buyer);
    }

    const totalAmount = Number(ord.total_amount);
    buyer.orders.push({
      orderId: ord.order_id,
      artworkId: ord.artwork_id,
      artworkTitle: ord.artwork.title,
      roleInOrder: "BUYER",
      counterpartyName: "墨白朱青託管交易",
      totalAmount,
      status: ord.status,
      createdAt: ord.created_at.toISOString(),
    });
    if (ord.status === "paid" && buyer.role === "BUYER") {
      buyer.cumulativeGmv += totalAmount;
    }

    const sellerId = sellerByArtworkId.get(ord.artwork_id);
    if (sellerId) {
      const seller = userMap.get(sellerId);
      if (seller) {
        seller.orders.push({
          orderId: ord.order_id,
          artworkId: ord.artwork_id,
          artworkTitle: ord.artwork.title,
          roleInOrder: "SELLER",
          counterpartyName: ord.buyer_name,
          totalAmount,
          status: ord.status,
          createdAt: ord.created_at.toISOString(),
        });
        if (ord.status === "paid") {
          const alreadyCounted = countedSoldArtworksBySeller
            .get(sellerId)
            ?.has(ord.artwork_id);
          if (!alreadyCounted) {
            seller.soldCount += 1;
            seller.cumulativeGmv += totalAmount;
          }
        }
      }
    }
  }

  // 4. 確保預設後台團隊成員存在（若資料庫尚未建立團隊成員）
  const hasAnyStaff = Array.from(userMap.values()).some((u) =>
    isStaffRole(u.role)
  );
  if (!hasAnyStaff) {
    const seedTime = "2026-01-15T02:00:00.000Z";
    for (const staff of DEFAULT_STAFF_SEEDS) {
      if (!userMap.has(staff.userId)) {
        userMap.set(staff.userId, {
          userId: staff.userId,
          displayName: staff.displayName,
          email: staff.email,
          phone: staff.phone,
          role: staff.role,
          kycStatus: "VERIFIED",
          kycSubmittedAt: seedTime,
          kycVerifiedAt: seedTime,
          kycDocumentRef: "內部員工編制認證",
          kycNote: "墨白朱青 ARTINTO平台內部營運團隊",
          payoutBankCode: null,
          payoutBankName: null,
          payoutAccountMask: null,
          payoutAccountVerified: false,
          customCommissionRate: null,
          commissionNote: null,
          commissionValidUntil: null,
          accountStatus: "ACTIVE",
          suspensionReason: null,
          staffPermissions: staff.staffPermissions,
          artworkCount: 0,
          activeListingCount: 0,
          soldCount: 0,
          cumulativeGmv: 0,
          catalogValue: 0,
          listings: [],
          orders: [],
          location: "台北總部",
          source: "STAFF_SEED",
          createdAt: seedTime,
          updatedAt: seedTime,
        });
      }
    }
  }

  // 5. 若處於未同步 Users 表模式，套用伺服器記憶體覆蓋層
  if (schemaSyncRequired) {
    const store = getFallbackUserStore();
    for (const [uid, ov] of store.entries()) {
      if (ov.deleted) {
        userMap.delete(uid);
        continue;
      }
      const existing = userMap.get(uid);
      if (existing) {
        if (ov.displayName !== undefined) existing.displayName = ov.displayName;
        if (ov.email !== undefined) existing.email = ov.email;
        if (ov.phone !== undefined) existing.phone = ov.phone;
        if (ov.role !== undefined) existing.role = ov.role;
        if (ov.kycStatus !== undefined) existing.kycStatus = ov.kycStatus;
        if (ov.kycVerifiedAt !== undefined)
          existing.kycVerifiedAt = ov.kycVerifiedAt;
        if (ov.kycNote !== undefined) existing.kycNote = ov.kycNote;
        if (ov.payoutAccountVerified !== undefined)
          existing.payoutAccountVerified = ov.payoutAccountVerified;
        if (ov.customCommissionRate !== undefined)
          existing.customCommissionRate = ov.customCommissionRate;
        if (ov.commissionNote !== undefined)
          existing.commissionNote = ov.commissionNote;
        if (ov.commissionValidUntil !== undefined)
          existing.commissionValidUntil = ov.commissionValidUntil;
        if (ov.accountStatus !== undefined)
          existing.accountStatus = ov.accountStatus;
        if (ov.suspensionReason !== undefined)
          existing.suspensionReason = ov.suspensionReason;
        if (ov.staffPermissions !== undefined)
          existing.staffPermissions = ov.staffPermissions;
        existing.updatedAt = ov.updatedAt;
      } else {
        userMap.set(uid, {
          userId: uid,
          displayName: ov.displayName ?? uid,
          email: ov.email ?? `${uid}@mojing-gallery.tw`,
          phone: ov.phone ?? null,
          role: ov.role ?? "CURATOR",
          kycStatus: ov.kycStatus ?? "VERIFIED",
          kycSubmittedAt: ov.createdAt ?? ov.updatedAt,
          kycVerifiedAt: ov.kycVerifiedAt ?? ov.updatedAt,
          kycDocumentRef: "內部新增帳號",
          kycNote: ov.kycNote ?? "由超級管理員建立",
          payoutBankCode: null,
          payoutBankName: null,
          payoutAccountMask: null,
          payoutAccountVerified: ov.payoutAccountVerified ?? false,
          customCommissionRate: ov.customCommissionRate ?? null,
          commissionNote: ov.commissionNote ?? null,
          commissionValidUntil: ov.commissionValidUntil ?? null,
          accountStatus: ov.accountStatus ?? "ACTIVE",
          suspensionReason: ov.suspensionReason ?? null,
          staffPermissions: ov.staffPermissions ?? [],
          artworkCount: 0,
          activeListingCount: 0,
          soldCount: 0,
          cumulativeGmv: 0,
          catalogValue: 0,
          listings: [],
          orders: [],
          location: "台北總部",
          source: "STAFF_SEED",
          createdAt: ov.createdAt ?? ov.updatedAt,
          updatedAt: ov.updatedAt,
        });
      }
    }
  }

  const allUsers = Array.from(userMap.values()).sort((a, b) => {
    // 待審核 KYC 優先，其次依累積成交與建立時間排序
    const aPending = a.kycStatus === "PENDING" ? 1 : 0;
    const bPending = b.kycStatus === "PENDING" ? 1 : 0;
    if (aPending !== bPending) return bPending - aPending;
    if (b.artworkCount !== a.artworkCount) return b.artworkCount - a.artworkCount;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const kpis = {
    totalUsers: allUsers.length,
    pendingKycCount: allUsers.filter(
      (u) => u.kycStatus === "PENDING" && !isStaffRole(u.role)
    ).length,
    verifiedArtistsAndGalleries: allUsers.filter(
      (u) =>
        (u.role === "ARTIST" || u.role === "GALLERY") &&
        u.kycStatus === "VERIFIED"
    ).length,
    customCommissionCount: allUsers.filter(
      (u) => u.customCommissionRate !== null
    ).length,
    suspendedCount: allUsers.filter((u) => u.accountStatus === "SUSPENDED")
      .length,
    staffCount: allUsers.filter((u) => isStaffRole(u.role)).length,
  };

  // 套用篩選條件
  let filtered = allUsers;
  const roleFilter = filters?.role?.trim().toUpperCase();
  if (roleFilter && roleFilter !== "ALL") {
    if (roleFilter === "STAFF") {
      filtered = filtered.filter((u) => isStaffRole(u.role));
    } else if (roleFilter === "SELLERS") {
      filtered = filtered.filter((u) => SELLER_ROLES.includes(u.role));
    } else {
      filtered = filtered.filter((u) => u.role === roleFilter);
    }
  }

  const kycFilter = filters?.kycStatus?.trim().toUpperCase();
  if (kycFilter && kycFilter !== "ALL") {
    filtered = filtered.filter((u) => u.kycStatus === kycFilter);
  }

  const accountFilter = filters?.accountStatus?.trim().toUpperCase();
  if (accountFilter && accountFilter !== "ALL") {
    filtered = filtered.filter((u) => u.accountStatus === accountFilter);
  }

  const q = filters?.q?.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.userId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.location && u.location.toLowerCase().includes(q))
    );
  }

  return {
    users: filtered,
    kpis,
    schemaSyncRequired,
  };
}
