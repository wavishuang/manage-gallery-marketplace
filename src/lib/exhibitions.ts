import { prisma } from "@/lib/prisma";
import { getAllArtworksForStorefront } from "@/lib/artworks";
import type { ArtworkDTO } from "@/types/artwork";

export interface ExhibitionDTO {
  exhibition_id: string;
  title: string;
  subtitle: string | null;
  curator_name: string | null;
  description: string | null;
  cover_image_url: string | null;
  is_published: boolean;
  has_physical_exhibition: boolean;
  venue_name: string | null;
  venue_address: string | null;
  start_date: string | null;
  end_date: string | null;
  opening_hours: string | null;
  admission_info: string | null;
  artworkIds: string[];
  artworkCount: number;
  created_at: string;
}

export interface ExhibitionDetailDTO extends ExhibitionDTO {
  artworks: ArtworkDTO[];
}

export type ExhibitionPhase = "upcoming" | "ongoing" | "ended" | null;

/**
 * 判斷此策展是否具備可呈現的實體展覽資訊
 * 條件：has_physical_exhibition 為 true，且至少填寫展館名稱、地址或展期日期其中一項
 */
export function hasDisplayablePhysicalInfo(exh: {
  has_physical_exhibition: boolean;
  venue_name?: string | null;
  venue_address?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  opening_hours?: string | null;
  admission_info?: string | null;
}): boolean {
  if (!exh.has_physical_exhibition) return false;
  return Boolean(
    exh.venue_name?.trim() ||
      exh.venue_address?.trim() ||
      exh.start_date ||
      exh.end_date ||
      exh.opening_hours?.trim() ||
      exh.admission_info?.trim()
  );
}

/**
 * 依當前日期自動計算實體展期狀態徽章（即將開展 / 展期中 / 展期已結束）
 */
export function getExhibitionPhase(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  now: Date = new Date()
): ExhibitionPhase {
  if (!startIso && !endIso) return null;
  const nowMs = now.getTime();
  const startMs = startIso ? new Date(startIso).getTime() : null;
  const endMs = endIso ? new Date(endIso).getTime() : null;

  if (startMs && !Number.isNaN(startMs) && nowMs < startMs) {
    return "upcoming";
  }
  if (endMs && !Number.isNaN(endMs) && nowMs > endMs) {
    return "ended";
  }
  return "ongoing";
}

export function getExhibitionPhaseMeta(phase: ExhibitionPhase): {
  label: string;
  cls: string;
} | null {
  if (phase === "upcoming") {
    return {
      label: "即將開展",
      cls: "bg-amber-50 text-amber-900 border-amber-200",
    };
  }
  if (phase === "ongoing") {
    return {
      label: "展期中",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (phase === "ended") {
    return {
      label: "展期已結束",
      cls: "bg-stone-100 text-[#5C6360] border-[#DDDAD3]",
    };
  }
  return null;
}

export function buildGoogleMapsUrl(
  venueName?: string | null,
  venueAddress?: string | null
): string | null {
  const query = [venueAddress?.trim(), venueName?.trim()]
    .filter(Boolean)
    .join(" ");
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const LEGACY_BRAND_RE = new RegExp("\\u58a8\\u5883", "g");

function normalizeBrandText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return value.replace(LEGACY_BRAND_RE, "墨白朱青");
}

export async function getAllExhibitions(options?: {
  includeUnpublished?: boolean;
}): Promise<ExhibitionDTO[]> {
  const rows = await prisma.curated_Exhibitions.findMany({
    where: options?.includeUnpublished ? undefined : { is_published: true },
    include: {
      exhibition_artworks: {
        orderBy: { sort_order: "asc" },
        select: { artwork_id: true },
      },
    },
    orderBy: [{ created_at: "desc" }, { exhibition_id: "asc" }],
  });

  return rows.map((r) => ({
    exhibition_id: r.exhibition_id,
    title: normalizeBrandText(r.title) ?? r.title,
    subtitle: normalizeBrandText(r.subtitle),
    curator_name: normalizeBrandText(r.curator_name),
    description: normalizeBrandText(r.description),
    cover_image_url: r.cover_image_url,
    is_published: r.is_published,
    has_physical_exhibition: r.has_physical_exhibition,
    venue_name: normalizeBrandText(r.venue_name),
    venue_address: normalizeBrandText(r.venue_address),
    start_date: r.start_date ? r.start_date.toISOString() : null,
    end_date: r.end_date ? r.end_date.toISOString() : null,
    opening_hours: r.opening_hours,
    admission_info: r.admission_info,
    artworkIds: r.exhibition_artworks.map((ea) => ea.artwork_id),
    artworkCount: r.exhibition_artworks.length,
    created_at: r.created_at.toISOString(),
  }));
}

export async function getExhibitionDetailById(
  exhibitionId: string
): Promise<ExhibitionDetailDTO | null> {
  const row = await prisma.curated_Exhibitions.findUnique({
    where: { exhibition_id: exhibitionId },
    include: {
      exhibition_artworks: {
        orderBy: { sort_order: "asc" },
      },
    },
  });

  if (!row) return null;

  const allArtworks = await getAllArtworksForStorefront();
  const artworkMap = new Map(allArtworks.map((a) => [a.artwork_id, a]));
  const artworks = row.exhibition_artworks
    .map((ea) => artworkMap.get(ea.artwork_id))
    .filter((a): a is ArtworkDTO => Boolean(a));

  return {
    exhibition_id: row.exhibition_id,
    title: row.title,
    subtitle: row.subtitle,
    curator_name: row.curator_name,
    description: row.description,
    cover_image_url: row.cover_image_url,
    is_published: row.is_published,
    has_physical_exhibition: row.has_physical_exhibition,
    venue_name: row.venue_name,
    venue_address: row.venue_address,
    start_date: row.start_date ? row.start_date.toISOString() : null,
    end_date: row.end_date ? row.end_date.toISOString() : null,
    opening_hours: row.opening_hours,
    admission_info: row.admission_info,
    artworkIds: row.exhibition_artworks.map((ea) => ea.artwork_id),
    artworkCount: artworks.length,
    created_at: row.created_at.toISOString(),
    artworks,
  };
}
