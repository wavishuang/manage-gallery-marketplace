export interface ArtworkDimensions {
  height_cm: number;
  width_cm: number;
  depth_cm?: number;
  framed_height_cm?: number;
  framed_width_cm?: number;
}

export interface ArtistExhibition {
  year: number;
  title: string;
  venue: string;
}

export interface ArtistSummaryDTO {
  artist_id: string;
  display_name: string;
  bio: string | null;
  artist_statement: string | null;
  location: string | null;
  cv_exhibitions: ArtistExhibition[];
  studio_photos: string[];
  linked_seller_id: string | null;
}

export interface ListingDTO {
  listing_id: string;
  seller_id: string;
  seller_badge: "Artist" | "Gallery_Dealer" | "Collector";
  seller_kyc_verified: boolean;
  listing_type: "Primary_Artist" | "Secondary_Dealer" | "Platform_Relist";
  offer_mode: "SALE_ONLY" | "RENT_ONLY" | "SALE_AND_RENT";
  price: number | null;
  condition_report: string | null;
  provenance_note: string | null;
  current_photos: string[];
  status: string;
  review_note: string | null;
  created_at: string;
}

export interface ProvenanceDTO {
  history_id: string;
  event_date: string;
  event_type: "Created_Listed" | "Sold" | "Relisted" | "Exhibited_via_Rental";
  owner_display_label: string;
  note: string | null;
}

export interface ActiveRentalDTO {
  log_id: string;
  contract_id: string;
  plan_type: "Monthly_Single" | "Annual_Swap";
  rent_start_date: string;
  expected_return_date: string | null;
  cumulative_rent_paid: number;
  buyout_credit_rate: number;
  rofr_notice_sent_at: string | null;
  rofr_expires_at: string | null;
  swap_status: string;
}

export interface ArtworkDTO {
  artwork_id: string;
  artist_id: string | null;
  is_anonymous: boolean;
  artist: ArtistSummaryDTO | null;
  title: string;
  creation_year: number | null;
  medium: string;
  support: string | null;
  framing: string | null;
  dimensions: ArtworkDimensions;
  orientation: "PORTRAIT" | "LANDSCAPE" | "SQUARE" | "PANORAMIC" | "SCULPTURAL";
  style_tags: string[];
  subject_tags: string[];
  dominant_colors: string[];
  edition_type: "UNIQUE_ORIGINAL" | "LIMITED_EDITION" | "OPEN_EDITION";
  edition_number: string | null;
  coa_serial_number: string | null;
  primary_image_url: string | null;
  detail_image_urls: string[];
  is_rentable: boolean;
  monthly_rent_price: number | null;
  rented_buyout_policy: "ROFR_48H" | "LOCKED" | "INSTANT_SWAP";
  royalty_rate_bps: number;
  current_status:
    | "Available"
    | "Reserved"
    | "Sold"
    | "Rented_Out"
    | "In_Collection"
    | "Under_Review"
    | "Damaged_Archived";
  current_owner_id: string | null;
  current_owner_label: string | null;
  created_at: string;
  activeListing: ListingDTO | null;
  watchlistCount: number;
  interestCount: number;
  activeRental: ActiveRentalDTO | null;
  provenanceCount: number;
}

export interface ArtworkDetailDTO extends ArtworkDTO {
  listings: ListingDTO[];
  provenance_history: ProvenanceDTO[];
}

// ==========================================
// 亞洲美學與商業格式化輔助工具
// ==========================================

export function formatNTD(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return "洽詢報價";
  return `NT$ ${Math.round(amount).toLocaleString("zh-TW")}`;
}

export function formatDimensions(d: ArtworkDimensions): string {
  const depth = d.depth_cm ? ` × ${d.depth_cm}` : "";
  return `${d.height_cm} × ${d.width_cm}${depth} cm`;
}

export function getSizeTier(d: ArtworkDimensions): "S" | "M" | "L" {
  const maxSide = Math.max(d.height_cm || 0, d.width_cm || 0);
  if (maxSide < 75) return "S";
  if (maxSide <= 110) return "M";
  return "L";
}

export function formatDateZh(iso: string | null | undefined): string {
  if (!iso) return "待確認";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "待確認";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

export function getListingSourceLabel(
  listingType?: ListingDTO["listing_type"],
  sellerBadge?: ListingDTO["seller_badge"]
): { label: string; tone: "ink" | "vermilion" | "celadon" | "gold" } {
  if (listingType === "Platform_Relist") {
    return { label: "藏家二次釋出", tone: "vermilion" };
  }
  if (sellerBadge === "Gallery_Dealer") {
    return { label: "簽約畫廊代理", tone: "celadon" };
  }
  if (listingType === "Secondary_Dealer") {
    return { label: "二級市場藏品", tone: "gold" };
  }
  return { label: "藝術家直售", tone: "ink" };
}

export function getOrientationLabel(orientation: ArtworkDTO["orientation"]): string {
  switch (orientation) {
    case "LANDSCAPE":
      return "橫幅";
    case "PORTRAIT":
      return "直幅";
    case "SQUARE":
      return "正方形";
    case "PANORAMIC":
      return "寬景橫幅";
    case "SCULPTURAL":
      return "立體雕塑";
  }
}

export function getEditionLabel(
  type: ArtworkDTO["edition_type"],
  number?: string | null
): string {
  if (type === "UNIQUE_ORIGINAL") return "獨一無二原作 (Unique 1/1)";
  if (type === "LIMITED_EDITION") {
    return number ? `限量版次 (${number})` : "限量版次";
  }
  return "開放版次";
}

export function getMediumCategory(medium: string): string {
  const m = medium.toLowerCase();
  if (m.includes("油畫") || m.includes("oil")) return "油畫";
  if (m.includes("水墨") || m.includes("ink") || m.includes("礦物")) return "水墨設色";
  if (m.includes("壓克力") || m.includes("acrylic")) return "壓克力 / 複合";
  if (m.includes("版畫") || m.includes("微噴") || m.includes("print")) return "限量版畫";
  if (m.includes("金屬") || m.includes("氧化") || m.includes("石膏")) return "壓克力 / 複合";
  return "其他媒材";
}

// 東方主色調色票系統
export interface EasternColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const EASTERN_COLOR_SWATCHES: EasternColorSwatch[] = [
  { id: "ink", label: "玄墨", hex: "#1C1917" },
  { id: "paper", label: "宣白", hex: "#E9DFD3" },
  { id: "indigo", label: "黛藍", hex: "#264653" },
  { id: "vermilion", label: "硃砂赤陶", hex: "#9A3412" },
  { id: "ochre", label: "暖金赭石", hex: "#C89B54" },
  { id: "celadon", label: "青瓷松綠", hex: "#3B6E4C" },
];

function hexToRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  return [
    parseInt(cleaned.slice(0, 2), 16),
    parseInt(cleaned.slice(2, 4), 16),
    parseInt(cleaned.slice(4, 6), 16),
  ];
}

export function classifyHexToEasternColor(hex: string): string | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2 / 255;
  const delta = max - min;

  if (l < 0.23 && delta < 40) return "ink";
  if (l > 0.74 && delta < 45) return "paper";

  if (delta < 25) {
    return l < 0.45 ? "ink" : "paper";
  }

  let h = 0;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;

  if (h >= 190 && h <= 255) return "indigo";
  if (h >= 100 && h < 190) return "celadon";
  if (h >= 34 && h < 100) return "ochre";
  return "vermilion";
}

export function artworkMatchesColorFamily(
  dominantColors: string[],
  swatchId: string
): boolean {
  return dominantColors.some((hex) => classifyHexToEasternColor(hex) === swatchId);
}
