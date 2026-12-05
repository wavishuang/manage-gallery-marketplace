import { prisma } from "@/lib/prisma";
import { releaseExpiredBankOrders } from "@/lib/orders";
import type {
  ActiveRentalDTO,
  ArtistExhibition,
  ArtistSummaryDTO,
  ArtworkDetailDTO,
  ArtworkDimensions,
  ArtworkDTO,
  ListingDTO,
  ProvenanceDTO,
} from "@/types/artwork";

function parseDimensions(raw: unknown): ArtworkDimensions {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    return {
      height_cm: Number(obj.height_cm) || 80,
      width_cm: Number(obj.width_cm) || 100,
      depth_cm: obj.depth_cm != null ? Number(obj.depth_cm) : undefined,
      framed_height_cm:
        obj.framed_height_cm != null ? Number(obj.framed_height_cm) : undefined,
      framed_width_cm:
        obj.framed_width_cm != null ? Number(obj.framed_width_cm) : undefined,
    };
  }
  return { height_cm: 80, width_cm: 100, depth_cm: 4 };
}

function parseExhibitions(raw: unknown): ArtistExhibition[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      year: Number(item.year) || 2025,
      title: String(item.title ?? ""),
      venue: String(item.venue ?? ""),
    }));
}

function toNumberOrNull(val: unknown): number | null {
  if (val == null) return null;
  const num = Number(val);
  return Number.isNaN(num) ? null : num;
}

export async function getAllArtworksForStorefront(): Promise<ArtworkDTO[]> {
  try {
    await releaseExpiredBankOrders();
  } catch {
    // 靜默容錯，不阻塞主畫廊讀取
  }

  const rows = await prisma.artworks.findMany({
    include: {
      artist: true,
      listings: {
        orderBy: { created_at: "desc" },
      },
      watchlists: {
        select: {
          watch_id: true,
          has_expressed_interest: true,
        },
      },
      rental_item_logs: {
        where: {
          swap_status: {
            notIn: ["Returned", "Bought_Out"],
          },
        },
        include: {
          contract: true,
        },
        orderBy: { created_at: "desc" },
        take: 1,
      },
      _count: {
        select: {
          provenance_history: true,
        },
      },
    },
    orderBy: { artwork_id: "asc" },
  });

  return rows.map((row) => {
    const primaryListing = row.listings[0] ?? null;
    const latestRental = row.rental_item_logs[0] ?? null;

    const artist: ArtistSummaryDTO | null = row.artist
      ? {
          artist_id: row.artist.artist_id,
          display_name: row.artist.display_name,
          bio: row.artist.bio,
          artist_statement: row.artist.artist_statement,
          location: row.artist.location,
          cv_exhibitions: parseExhibitions(row.artist.cv_exhibitions),
          studio_photos: row.artist.studio_photos,
          linked_seller_id: row.artist.linked_seller_id,
        }
      : null;

    const activeListing: ListingDTO | null = primaryListing
      ? {
          listing_id: primaryListing.listing_id,
          seller_id: primaryListing.seller_id,
          seller_badge: primaryListing.seller_badge,
          seller_kyc_verified: primaryListing.seller_kyc_verified,
          listing_type: primaryListing.listing_type,
          offer_mode: primaryListing.offer_mode,
          price: toNumberOrNull(primaryListing.price),
          condition_report: primaryListing.condition_report,
          provenance_note: primaryListing.provenance_note,
          current_photos: primaryListing.current_photos,
          status: primaryListing.status,
          review_note: primaryListing.review_note,
          created_at: primaryListing.created_at.toISOString(),
        }
      : null;

    const activeRental: ActiveRentalDTO | null = latestRental
      ? {
          log_id: latestRental.log_id,
          contract_id: latestRental.contract_id,
          plan_type: latestRental.contract.plan_type,
          rent_start_date: latestRental.rent_start_date.toISOString(),
          expected_return_date: latestRental.expected_return_date
            ? latestRental.expected_return_date.toISOString()
            : null,
          cumulative_rent_paid: Number(latestRental.cumulative_rent_paid),
          buyout_credit_rate: Number(latestRental.buyout_credit_rate),
          rofr_notice_sent_at: latestRental.rofr_notice_sent_at
            ? latestRental.rofr_notice_sent_at.toISOString()
            : null,
          rofr_expires_at: latestRental.rofr_expires_at
            ? latestRental.rofr_expires_at.toISOString()
            : null,
          swap_status: latestRental.swap_status,
        }
      : null;

    return {
      artwork_id: row.artwork_id,
      artist_id: row.artist_id,
      is_anonymous: row.is_anonymous,
      artist,
      title: row.title,
      creation_year: row.creation_year,
      medium: row.medium,
      support: row.support,
      framing: row.framing,
      dimensions: parseDimensions(row.dimensions),
      orientation: row.orientation,
      style_tags: row.style_tags,
      subject_tags: row.subject_tags,
      dominant_colors: row.dominant_colors,
      edition_type: row.edition_type,
      edition_number: row.edition_number,
      coa_serial_number: row.coa_serial_number,
      primary_image_url: row.primary_image_url,
      detail_image_urls: row.detail_image_urls,
      is_rentable: row.is_rentable,
      monthly_rent_price: toNumberOrNull(row.monthly_rent_price),
      rented_buyout_policy: row.rented_buyout_policy,
      royalty_rate_bps: row.royalty_rate_bps,
      current_status: row.current_status,
      current_owner_id: row.current_owner_id,
      current_owner_label: row.current_owner_label,
      created_at: row.created_at.toISOString(),
      activeListing,
      watchlistCount: row.watchlists.length,
      interestCount: row.watchlists.filter((w) => w.has_expressed_interest).length,
      activeRental,
      provenanceCount: row._count.provenance_history,
    };
  });
}

export async function getArtworkDetailById(
  artworkId: string
): Promise<ArtworkDetailDTO | null> {
  try {
    await releaseExpiredBankOrders();
  } catch {
    // 靜默容錯
  }

  const row = await prisma.artworks.findUnique({
    where: { artwork_id: artworkId },
    include: {
      artist: true,
      listings: {
        orderBy: { created_at: "desc" },
      },
      provenance_history: {
        orderBy: { event_date: "desc" },
      },
      watchlists: {
        select: {
          watch_id: true,
          has_expressed_interest: true,
        },
      },
      rental_item_logs: {
        where: {
          swap_status: {
            notIn: ["Returned", "Bought_Out"],
          },
        },
        include: {
          contract: true,
        },
        orderBy: { created_at: "desc" },
        take: 1,
      },
    },
  });

  if (!row) return null;

  const listings: ListingDTO[] = row.listings.map((lst) => ({
    listing_id: lst.listing_id,
    seller_id: lst.seller_id,
    seller_badge: lst.seller_badge,
    seller_kyc_verified: lst.seller_kyc_verified,
    listing_type: lst.listing_type,
    offer_mode: lst.offer_mode,
    price: toNumberOrNull(lst.price),
    condition_report: lst.condition_report,
    provenance_note: lst.provenance_note,
    current_photos: lst.current_photos,
    status: lst.status,
    review_note: lst.review_note,
    created_at: lst.created_at.toISOString(),
  }));

  const provenance_history: ProvenanceDTO[] = row.provenance_history.map((h) => ({
    history_id: h.history_id,
    event_date: h.event_date.toISOString(),
    event_type: h.event_type,
    owner_display_label: h.owner_display_label,
    note: h.note,
  }));

  const latestRental = row.rental_item_logs[0] ?? null;
  const activeRental: ActiveRentalDTO | null = latestRental
    ? {
        log_id: latestRental.log_id,
        contract_id: latestRental.contract_id,
        plan_type: latestRental.contract.plan_type,
        rent_start_date: latestRental.rent_start_date.toISOString(),
        expected_return_date: latestRental.expected_return_date
          ? latestRental.expected_return_date.toISOString()
          : null,
        cumulative_rent_paid: Number(latestRental.cumulative_rent_paid),
        buyout_credit_rate: Number(latestRental.buyout_credit_rate),
        rofr_notice_sent_at: latestRental.rofr_notice_sent_at
          ? latestRental.rofr_notice_sent_at.toISOString()
          : null,
        rofr_expires_at: latestRental.rofr_expires_at
          ? latestRental.rofr_expires_at.toISOString()
          : null,
        swap_status: latestRental.swap_status,
      }
    : null;

  const artist: ArtistSummaryDTO | null = row.artist
    ? {
        artist_id: row.artist.artist_id,
        display_name: row.artist.display_name,
        bio: row.artist.bio,
        artist_statement: row.artist.artist_statement,
        location: row.artist.location,
        cv_exhibitions: parseExhibitions(row.artist.cv_exhibitions),
        studio_photos: row.artist.studio_photos,
        linked_seller_id: row.artist.linked_seller_id,
      }
    : null;

  return {
    artwork_id: row.artwork_id,
    artist_id: row.artist_id,
    is_anonymous: row.is_anonymous,
    artist,
    title: row.title,
    creation_year: row.creation_year,
    medium: row.medium,
    support: row.support,
    framing: row.framing,
    dimensions: parseDimensions(row.dimensions),
    orientation: row.orientation,
    style_tags: row.style_tags,
    subject_tags: row.subject_tags,
    dominant_colors: row.dominant_colors,
    edition_type: row.edition_type,
    edition_number: row.edition_number,
    coa_serial_number: row.coa_serial_number,
    primary_image_url: row.primary_image_url,
    detail_image_urls: row.detail_image_urls,
    is_rentable: row.is_rentable,
    monthly_rent_price: toNumberOrNull(row.monthly_rent_price),
    rented_buyout_policy: row.rented_buyout_policy,
    royalty_rate_bps: row.royalty_rate_bps,
    current_status: row.current_status,
    current_owner_id: row.current_owner_id,
    current_owner_label: row.current_owner_label,
    created_at: row.created_at.toISOString(),
    activeListing: listings[0] ?? null,
    watchlistCount: row.watchlists.length,
    interestCount: row.watchlists.filter((w) => w.has_expressed_interest).length,
    activeRental,
    provenanceCount: provenance_history.length,
    listings,
    provenance_history,
  };
}

export async function getArtistsWithArtworkCounts() {
  const artists = await prisma.artists_Directory.findMany({
    include: {
      _count: {
        select: { artworks: true },
      },
    },
    orderBy: { artist_id: "asc" },
  });

  return artists.map((a) => ({
    artist_id: a.artist_id,
    display_name: a.display_name,
    bio: a.bio,
    artist_statement: a.artist_statement,
    location: a.location,
    studio_photos: a.studio_photos,
    artworkCount: a._count.artworks,
  }));
}
