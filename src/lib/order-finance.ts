import { prisma } from "@/lib/prisma";
import { getOrderById, getOrdersList } from "@/lib/orders";
import { getAdminUsersOverview } from "@/lib/users";
import type { OrderDTO } from "@/lib/bank-info";

export type OrderTradeType = "BUYOUT" | "RENTAL";

export interface OrderFinancialBreakdownDTO {
  tradeType: OrderTradeType;
  tradeTypeLabel: string;
  listingType: "Primary_Artist" | "Secondary_Dealer" | "Platform_Relist";
  listingTypeLabel: string;
  sellerId: string | null;
  sellerDisplayName: string;
  isAnonymous: boolean;
  customCommissionApplied: boolean;
  platformCommissionRate: number;
  platformCommissionAmount: number;
  artistRoyaltyRate: number;
  artistRoyaltyAmount: number;
  sellerPayoutRate: number;
  sellerPayoutAmount: number;
  proofImageUrl: string | null;
}

export interface EnrichedAdminOrderDTO extends OrderDTO {
  finance: OrderFinancialBreakdownDTO;
}

function extractProofImageUrl(note: string | null): string | null {
  if (!note) return null;
  const match = note.match(/https?:\/\/\S+\.(?:png|jpe?g|webp|gif)(?:\?\S*)?/i);
  return match ? match[0] : null;
}

function detectTradeType(
  shippingLabel: string,
  offerMode?: string | null
): OrderTradeType {
  const lower = shippingLabel.toLowerCase();
  if (
    lower.includes("租賃") ||
    lower.includes("月租") ||
    lower.includes("rental") ||
    offerMode === "RENT_ONLY"
  ) {
    return "RENTAL";
  }
  return "BUYOUT";
}

function mapListingTypeLabel(
  listingType: "Primary_Artist" | "Secondary_Dealer" | "Platform_Relist",
  tradeType: OrderTradeType
): string {
  if (tradeType === "RENTAL") return "藝術租賃拆帳";
  if (listingType === "Platform_Relist") return "二級轉售 (Platform Relist)";
  if (listingType === "Secondary_Dealer") return "簽約畫廊展售";
  return "一級原創直售 (Primary)";
}

export async function getEnrichedAdminOrders(): Promise<
  EnrichedAdminOrderDTO[]
> {
  const [orders, listings, usersOverview] = await Promise.all([
    getOrdersList(),
    prisma.listings.findMany({
      include: {
        artwork: {
          select: { is_anonymous: true },
        },
      },
      orderBy: { created_at: "desc" },
    }),
    getAdminUsersOverview(),
  ]);

  const listingByArtwork = new Map<string, (typeof listings)[number]>();
  for (const l of listings) {
    if (!listingByArtwork.has(l.artwork_id)) {
      listingByArtwork.set(l.artwork_id, l);
    }
  }

  const userById = new Map(usersOverview.users.map((u) => [u.userId, u]));

  return orders.map((order) => {
    const lst = listingByArtwork.get(order.artwork_id);
    const tradeType = detectTradeType(order.shipping_label, lst?.offer_mode);
    const listingType = lst?.listing_type ?? "Primary_Artist";
    const sellerId = lst?.seller_id ?? null;
    const sellerUser = sellerId ? userById.get(sellerId) : undefined;
    const isAnonymous = Boolean(lst?.artwork.is_anonymous);

    const hasCustomRate =
      sellerUser !== undefined && sellerUser.customCommissionRate !== null;

    const defaultPlatformRate =
      tradeType === "RENTAL"
        ? 0.3
        : listingType === "Platform_Relist"
          ? 0.15
          : 0.3;

    const platformCommissionRate = hasCustomRate
      ? sellerUser.customCommissionRate!
      : defaultPlatformRate;

    const artistRoyaltyRate =
      tradeType === "BUYOUT" &&
      listingType === "Platform_Relist" &&
      !isAnonymous
        ? 0.08
        : 0;

    const sellerPayoutRate = Math.max(
      0,
      1 - platformCommissionRate - artistRoyaltyRate
    );

    const basePrice = order.artwork_price;
    const platformCommissionAmount = Math.round(
      basePrice * platformCommissionRate
    );
    const artistRoyaltyAmount = Math.round(basePrice * artistRoyaltyRate);
    const sellerPayoutAmount = Math.max(
      0,
      basePrice - platformCommissionAmount - artistRoyaltyAmount
    );

    return {
      ...order,
      finance: {
        tradeType,
        tradeTypeLabel: tradeType === "RENTAL" ? "藝術租賃" : "買斷典藏",
        listingType,
        listingTypeLabel: mapListingTypeLabel(listingType, tradeType),
        sellerId,
        sellerDisplayName:
          sellerUser?.displayName ?? order.artwork.artist_name,
        isAnonymous,
        customCommissionApplied: hasCustomRate,
        platformCommissionRate,
        platformCommissionAmount,
        artistRoyaltyRate,
        artistRoyaltyAmount,
        sellerPayoutRate,
        sellerPayoutAmount,
        proofImageUrl: extractProofImageUrl(order.remittance_note),
      },
    };
  });
}

export async function getEnrichedAdminOrderById(
  orderId: string
): Promise<EnrichedAdminOrderDTO | null> {
  const order = await getOrderById(orderId);
  if (!order) return null;

  const [lst, usersOverview] = await Promise.all([
    prisma.listings.findFirst({
      where: { artwork_id: order.artwork_id },
      include: { artwork: { select: { is_anonymous: true } } },
      orderBy: { created_at: "desc" },
    }),
    getAdminUsersOverview(),
  ]);

  const tradeType = detectTradeType(order.shipping_label, lst?.offer_mode);
  const listingType = lst?.listing_type ?? "Primary_Artist";
  const sellerId = lst?.seller_id ?? null;
  const sellerUser = sellerId
    ? usersOverview.users.find((u) => u.userId === sellerId)
    : undefined;
  const isAnonymous = Boolean(lst?.artwork.is_anonymous);

  const hasCustomRate =
    sellerUser !== undefined && sellerUser.customCommissionRate !== null;

  const defaultPlatformRate =
    tradeType === "RENTAL"
      ? 0.3
      : listingType === "Platform_Relist"
        ? 0.15
        : 0.3;

  const platformCommissionRate = hasCustomRate
    ? sellerUser.customCommissionRate!
    : defaultPlatformRate;

  const artistRoyaltyRate =
    tradeType === "BUYOUT" &&
    listingType === "Platform_Relist" &&
    !isAnonymous
      ? 0.08
      : 0;

  const sellerPayoutRate = Math.max(
    0,
    1 - platformCommissionRate - artistRoyaltyRate
  );

  const basePrice = order.artwork_price;
  const platformCommissionAmount = Math.round(
    basePrice * platformCommissionRate
  );
  const artistRoyaltyAmount = Math.round(basePrice * artistRoyaltyRate);
  const sellerPayoutAmount = Math.max(
    0,
    basePrice - platformCommissionAmount - artistRoyaltyAmount
  );

  return {
    ...order,
    finance: {
      tradeType,
      tradeTypeLabel: tradeType === "RENTAL" ? "藝術租賃" : "買斷典藏",
      listingType,
      listingTypeLabel: mapListingTypeLabel(listingType, tradeType),
      sellerId,
      sellerDisplayName:
        sellerUser?.displayName ?? order.artwork.artist_name,
      isAnonymous,
      customCommissionApplied: hasCustomRate,
      platformCommissionRate,
      platformCommissionAmount,
      artistRoyaltyRate,
      artistRoyaltyAmount,
      sellerPayoutRate,
      sellerPayoutAmount,
      proofImageUrl: extractProofImageUrl(order.remittance_note),
    },
  };
}
