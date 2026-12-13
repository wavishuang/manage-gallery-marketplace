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
