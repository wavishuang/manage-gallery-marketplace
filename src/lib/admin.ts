import { prisma } from "@/lib/prisma";
import { getAllArtworksForStorefront } from "@/lib/artworks";
import { getAllExhibitions, type ExhibitionDTO } from "@/lib/exhibitions";
import { getOrdersList } from "@/lib/orders";
import type { OrderDTO } from "@/lib/bank-info";
import type { ArtworkDTO } from "@/types/artwork";

export interface AdminReviewItemDTO {
  artwork: ArtworkDTO;
  listingId: string;
  listingType: "Primary_Artist" | "Secondary_Dealer" | "Platform_Relist";
  sellerId: string;
  sellerBadge: "Artist" | "Gallery_Dealer" | "Collector";
  price: number;
  conditionReport: string | null;
  provenanceNote: string | null;
  originalPhotos: string[];
  submittedPhotos: string[];
  watcherCount: number;
  createdAt: string;
}

export interface AdminRentalOpDTO {
  logId: string;
  contractId: string;
  renterUserId: string;
  planType: "Monthly_Single" | "Annual_Swap";
  depositAmount: number;
  swapQuotaRemaining: number;
  artwork: ArtworkDTO;
  rentStartDate: string;
  expectedReturnDate: string | null;
  cumulativeRentPaid: number;
  rofrNoticeSentAt: string | null;
  rofrExpiresAt: string | null;
  swapStatus: string;
  packingProofPhotos: string[];
  queuedWatcherCount: number;
}

export interface AdminSellerRowDTO {
  sellerId: string;
  displayLabel: string;
  sellerBadge: "Artist" | "Gallery_Dealer" | "Collector";
  kycStatus: "Verified" | "Pending" | "Suspended";
  listingCount: number;
  totalCatalogValue: number;
}

export interface FinancialLedgerRowDTO {
  id: string;
  date: string;
  artworkId: string;
  artworkTitle: string;
  category: "Primary_Sale" | "Platform_Relist" | "Art_Rental";
  categoryLabel: string;
  counterparty: string;
  artistName: string;
  grossAmount: number;
  platformCommissionRate: number;
  platformCommission: number;
  royaltyRate: number;
  artistRoyalty: number;
  sellerPayoutRate: number;
  sellerPayout: number;
  displayDays?: number;
  status: string;
}

export interface AdminCenterData {
  kpis: {
    underReviewCount: number;
    activeRentalsCount: number;
    rofrPendingCount: number;
    monthlyGmv: number;
    estimatedPlatformCommission: number;
    totalArtistRoyalties: number;
  };
  reviewQueue: AdminReviewItemDTO[];
  rentalOps: AdminRentalOpDTO[];
  sellers: AdminSellerRowDTO[];
  financialLedger: FinancialLedgerRowDTO[];
  disputeSampleArtworks: ArtworkDTO[];
  exhibitions: ExhibitionDTO[];
  artworkOptions: ArtworkDTO[];
  orders: OrderDTO[];
}

const SELLER_LABELS: Record<string, string> = {
  "seller-artist-lin": "林澄川工作室 (Cheng-Chuan Lin)",
  "seller-artist-su": "蘇沐晴工作室 (Mu-Ching Su)",
  "seller-artist-chen": "陳柏均工作室 (Po-Chun Chen)",
  "seller-artist-kao": "高羽柔工作室 (Yu-Jou Kao)",
  "dealer-songshan-gallery": "松菸當代畫廊 (Songshan Contemporary)",
  "collector-wang-01": "私人藏家 Wang (台北大安)",
  "collector-wu-02": "私人藏家 Wu",
  "collector-chang-03": "私人藏家 Chang",
  "collector-lin-vip": "VIP 藏家 L. (信義區)",
};

export async function getAdminCenterData(): Promise<AdminCenterData> {
  const allArtworks = await getAllArtworksForStorefront();
  const [listings, contracts, rentalLogs, watches, exhibitions, orders] =
    await Promise.all([
      prisma.listings.findMany({ orderBy: { created_at: "desc" } }),
      prisma.rental_Contracts.findMany({ orderBy: { created_at: "desc" } }),
      prisma.rental_Item_Logs.findMany({
        include: { contract: true },
        orderBy: { created_at: "desc" },
      }),
      prisma.artwork_Watchlists.findMany({
        select: { artwork_id: true, notify_on_rent_return: true },
      }),
      getAllExhibitions({ includeUnpublished: true }),
      getOrdersList(),
    ]);

  const artworkMap = new Map<string, ArtworkDTO>();
  for (const aw of allArtworks) {
    artworkMap.set(aw.artwork_id, aw);
  }

  // 1. 待審核作品清單 (Under_Review)
  const reviewQueue: AdminReviewItemDTO[] = allArtworks
    .filter((aw) => aw.current_status === "Under_Review")
    .map((aw) => {
      const pendingListing =
        listings.find(
          (l) => l.artwork_id === aw.artwork_id && l.status === "Pending_Review"
        ) ?? listings.find((l) => l.artwork_id === aw.artwork_id);

      const originalPhotos = [
        ...(aw.primary_image_url ? [aw.primary_image_url] : []),
        ...aw.detail_image_urls,
      ];
      const submittedPhotos =
        pendingListing && pendingListing.current_photos.length > 0
          ? pendingListing.current_photos
          : originalPhotos;

      return {
        artwork: aw,
        listingId: pendingListing?.listing_id ?? `TEMP-${aw.artwork_id}`,
        listingType: pendingListing?.listing_type ?? "Platform_Relist",
        sellerId: pendingListing?.seller_id ?? aw.current_owner_id ?? "unknown",
        sellerBadge: pendingListing?.seller_badge ?? "Collector",
        price: Number(pendingListing?.price ?? 0),
        conditionReport: pendingListing?.condition_report ?? null,
        provenanceNote: pendingListing?.provenance_note ?? null,
        originalPhotos,
        submittedPhotos,
        watcherCount: aw.watchlistCount,
        createdAt: (
          pendingListing?.created_at ?? new Date(aw.created_at)
        ).toISOString(),
      };
    });

  // 2. 出租中優先買斷與換畫調度台
  const rentalOps: AdminRentalOpDTO[] = rentalLogs
    .map((log) => {
      const aw = artworkMap.get(log.artwork_id);
      if (!aw) return null;
      const queuedWatcherCount = watches.filter(
        (w) => w.artwork_id === log.artwork_id && w.notify_on_rent_return
      ).length;
      return {
        logId: log.log_id,
        contractId: log.contract_id,
        renterUserId: log.contract.renter_user_id,
        planType: log.contract.plan_type,
        depositAmount: Number(log.contract.deposit_amount),
        swapQuotaRemaining: log.contract.swap_quota_remaining,
        artwork: aw,
        rentStartDate: log.rent_start_date.toISOString(),
        expectedReturnDate: log.expected_return_date
          ? log.expected_return_date.toISOString()
          : null,
        cumulativeRentPaid: Number(log.cumulative_rent_paid),
        rofrNoticeSentAt: log.rofr_notice_sent_at
          ? log.rofr_notice_sent_at.toISOString()
          : null,
        rofrExpiresAt: log.rofr_expires_at
          ? log.rofr_expires_at.toISOString()
          : null,
        swapStatus: String(log.swap_status),
        packingProofPhotos: log.packing_proof_photos,
        queuedWatcherCount,
      };
    })
    .filter((x): x is AdminRentalOpDTO => x !== null);

  // 3. 賣家 KYC 名錄彙整
  const sellerBuckets = new Map<string, AdminSellerRowDTO>();
  for (const lst of listings) {
    const existing = sellerBuckets.get(lst.seller_id);
    const val = Number(lst.price ?? 0);
    if (!existing) {
      sellerBuckets.set(lst.seller_id, {
        sellerId: lst.seller_id,
        displayLabel: SELLER_LABELS[lst.seller_id] ?? lst.seller_id,
        sellerBadge: lst.seller_badge,
        kycStatus: lst.seller_kyc_verified ? "Verified" : "Pending",
        listingCount: 1,
        totalCatalogValue: val,
      });
    } else {
      existing.listingCount += 1;
      existing.totalCatalogValue += val;
      if (!lst.seller_kyc_verified) existing.kycStatus = "Pending";
    }
  }
  const sellers = Array.from(sellerBuckets.values());

  // 4. 多方金流分潤與追續權版稅結算報表
  // 商業規則：
  // - 一級直售：平台 30% / 藝術家或畫廊 70%
  // - 二級轉售 (Platform_Relist)：平台 15% / 原創藝術家追續權版稅 8% / 轉售藏家 77%
  // - 藝術租賃：平台 30% / 作品持有人 70%（按展示天數拆算顯示）
  const financialLedger: FinancialLedgerRowDTO[] = [];

  for (const lst of listings) {
    if (lst.status === "Rejected" || lst.status === "Draft") continue;
    const aw = artworkMap.get(lst.artwork_id);
    if (!aw) continue;
    const gross = Number(lst.price ?? 0);
    if (gross <= 0 || lst.offer_mode === "RENT_ONLY") continue;

    if (lst.listing_type === "Platform_Relist") {
      const platformRate = 0.15;
      const royaltyRate = aw.is_anonymous ? 0 : 0.08;
      const sellerRate = 1 - platformRate - royaltyRate;
      const platformCommission = Math.round(gross * platformRate);
      const artistRoyalty = Math.round(gross * royaltyRate);
      const sellerPayout = gross - platformCommission - artistRoyalty;

      financialLedger.push({
        id: `TX-${lst.listing_id}`,
        date: lst.created_at.toISOString(),
        artworkId: aw.artwork_id,
        artworkTitle: aw.title,
        category: "Platform_Relist",
        categoryLabel: "二級轉售 (Platform Relist)",
        counterparty: SELLER_LABELS[lst.seller_id] ?? lst.seller_id,
        artistName: aw.is_anonymous
          ? "佚名 (無追續權)"
          : aw.artist?.display_name ?? "原創藝術家",
        grossAmount: gross,
        platformCommissionRate: platformRate,
        platformCommission,
        royaltyRate,
        artistRoyalty,
        sellerPayoutRate: sellerRate,
        sellerPayout,
        status: lst.status,
      });
    } else {
      const platformRate = 0.3;
      const sellerRate = 0.7;
      const platformCommission = Math.round(gross * platformRate);
      const sellerPayout = gross - platformCommission;

      financialLedger.push({
        id: `TX-${lst.listing_id}`,
        date: lst.created_at.toISOString(),
        artworkId: aw.artwork_id,
        artworkTitle: aw.title,
        category: "Primary_Sale",
        categoryLabel:
          lst.seller_badge === "Gallery_Dealer"
            ? "簽約畫廊銷售"
            : "一級直售 (Primary)",
        counterparty: SELLER_LABELS[lst.seller_id] ?? lst.seller_id,
        artistName: aw.is_anonymous
          ? "佚名"
          : aw.artist?.display_name ?? "原創藝術家",
        grossAmount: gross,
        platformCommissionRate: platformRate,
        platformCommission,
        royaltyRate: 0,
        artistRoyalty: 0,
        sellerPayoutRate: sellerRate,
        sellerPayout,
        status: lst.status,
      });
    }
  }

  const nowMs = Date.now();
  for (const log of rentalLogs) {
    const aw = artworkMap.get(log.artwork_id);
    if (!aw) continue;
    const gross = Number(log.cumulative_rent_paid);
    const displayDays = Math.max(
      1,
      Math.round((nowMs - log.rent_start_date.getTime()) / (1000 * 60 * 60 * 24))
    );
    const platformCommission = Math.round(gross * 0.3);
    const sellerPayout = gross - platformCommission;

    financialLedger.push({
      id: `RENT-${log.log_id}`,
      date: log.rent_start_date.toISOString(),
      artworkId: aw.artwork_id,
      artworkTitle: aw.title,
      category: "Art_Rental",
      categoryLabel: "藝術租賃拆帳",
      counterparty: aw.current_owner_label ?? "作品持有人",
      artistName: aw.artist?.display_name ?? "原創藝術家",
      grossAmount: gross,
      platformCommissionRate: 0.3,
      platformCommission,
      royaltyRate: 0,
      artistRoyalty: 0,
      sellerPayoutRate: 0.7,
      sellerPayout,
      displayDays,
      status: String(log.swap_status),
    });
  }

  const monthlyGmv = financialLedger.reduce((sum, r) => sum + r.grossAmount, 0);
  const estimatedPlatformCommission = financialLedger.reduce(
    (sum, r) => sum + r.platformCommission,
    0
  );
  const totalArtistRoyalties = financialLedger.reduce(
    (sum, r) => sum + r.artistRoyalty,
    0
  );

  const rofrPendingCount = rentalOps.filter(
    (r) =>
      r.swapStatus === "ROFR_Pending" || r.swapStatus === "ROFR_48H_Active"
  ).length;

  return {
    kpis: {
      underReviewCount: reviewQueue.length,
      activeRentalsCount: contracts.filter((c) => c.status === "Active").length,
      rofrPendingCount,
      monthlyGmv,
      estimatedPlatformCommission,
      totalArtistRoyalties,
    },
    reviewQueue,
    rentalOps,
    sellers,
    financialLedger,
    disputeSampleArtworks: allArtworks.slice(0, 4),
    exhibitions,
    artworkOptions: allArtworks,
    orders,
  };
}
