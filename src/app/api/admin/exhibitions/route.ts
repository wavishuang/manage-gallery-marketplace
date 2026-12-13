import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAllExhibitions } from "@/lib/exhibitions";

function parseOptionalDate(val: unknown): Date | null {
  if (typeof val !== "string" || !val.trim()) return null;
  const d = new Date(val.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

function cleanOptionalText(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function generateNextExhibitionId(): Promise<string> {
  const existing = await prisma.curated_Exhibitions.findMany({
    select: { exhibition_id: true },
    orderBy: { exhibition_id: "desc" },
    take: 50,
  });

  let maxSeq = 0;
  for (const row of existing) {
    const match = /^EXH-2026-(\d+)$/.exec(row.exhibition_id);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `EXH-2026-${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status")?.toUpperCase() ?? "ALL";
    const physicalParam = searchParams.get("physical")?.toLowerCase();

    let exhibitions = await getAllExhibitions({ includeUnpublished: true });

    if (statusParam === "PUBLISHED") {
      exhibitions = exhibitions.filter((e) => e.is_published);
    } else if (statusParam === "DRAFT") {
      exhibitions = exhibitions.filter((e) => !e.is_published);
    }

    if (physicalParam === "true") {
      exhibitions = exhibitions.filter((e) => e.has_physical_exhibition);
    } else if (physicalParam === "false") {
      exhibitions = exhibitions.filter((e) => !e.has_physical_exhibition);
    }

    return NextResponse.json({ exhibitions });
  } catch (error) {
    console.error("[GET /api/admin/exhibitions] 失敗:", error);
    return NextResponse.json(
      { error: "無法載入策展資料" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      title?: string;
      subtitle?: string;
      curatorName?: string;
      description?: string;
      coverImageUrl?: string;
      isPublished?: boolean;
      status?: "PUBLISHED" | "DRAFT";
      hasPhysicalExhibition?: boolean;
      venueName?: string;
      venueAddress?: string;
      startDate?: string;
      endDate?: string;
      openingHours?: string;
      admissionInfo?: string;
      artworkIds?: string[];
    };

    const title = body.title?.trim() ?? "";
    if (!title) {
      return NextResponse.json(
        { error: "請填寫策展標題" },
        { status: 400 }
      );
    }

    const isPublished =
      typeof body.isPublished === "boolean"
        ? body.isPublished
        : body.status
        ? body.status === "PUBLISHED"
        : true;

    const exhibitionId = await generateNextExhibitionId();
    const hasPhysical = Boolean(body.hasPhysicalExhibition);
    const artworkIds = Array.isArray(body.artworkIds)
      ? Array.from(
          new Set(
            body.artworkIds.filter(
              (id): id is string => typeof id === "string" && id.trim().length > 0
            )
          )
        )
      : [];

    const created = await prisma.curated_Exhibitions.create({
      data: {
        exhibition_id: exhibitionId,
        title,
        subtitle: cleanOptionalText(body.subtitle),
        curator_name: cleanOptionalText(body.curatorName) ?? "墨白朱青 ARTINTO策展團隊",
        description: cleanOptionalText(body.description),
        cover_image_url:
          cleanOptionalText(body.coverImageUrl) ??
          "https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=1600",
        is_published: isPublished,
        has_physical_exhibition: hasPhysical,
        venue_name: hasPhysical ? cleanOptionalText(body.venueName) : null,
        venue_address: hasPhysical ? cleanOptionalText(body.venueAddress) : null,
        start_date: hasPhysical ? parseOptionalDate(body.startDate) : null,
        end_date: hasPhysical ? parseOptionalDate(body.endDate) : null,
        opening_hours: hasPhysical ? cleanOptionalText(body.openingHours) : null,
        admission_info: hasPhysical
          ? cleanOptionalText(body.admissionInfo)
          : null,
        exhibition_artworks:
          artworkIds.length > 0
            ? {
                create: artworkIds.map((artworkId, index) => ({
                  artwork_id: artworkId,
                  sort_order: index + 1,
                })),
              }
            : undefined,
      },
      include: {
        exhibition_artworks: { orderBy: { sort_order: "asc" } },
      },
    });

    const statusLabel = created.is_published ? "已發佈上架" : "已存為草稿";

    return NextResponse.json(
      {
        message: `${statusLabel}：${
          hasPhysical ? "虛實整合策展" : "純線上策展"
        }《${created.title}》（${created.exhibition_id}）！`,
        exhibition: {
          exhibition_id: created.exhibition_id,
          title: created.title,
          subtitle: created.subtitle,
          curator_name: created.curator_name,
          description: created.description,
          cover_image_url: created.cover_image_url,
          is_published: created.is_published,
          has_physical_exhibition: created.has_physical_exhibition,
          venue_name: created.venue_name,
          venue_address: created.venue_address,
          start_date: created.start_date ? created.start_date.toISOString() : null,
          end_date: created.end_date ? created.end_date.toISOString() : null,
          opening_hours: created.opening_hours,
          admission_info: created.admission_info,
          artworkIds: created.exhibition_artworks.map((ea) => ea.artwork_id),
          artworkCount: created.exhibition_artworks.length,
          created_at: created.created_at.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/admin/exhibitions] 建立失敗:", error);
    return NextResponse.json(
      { error: "建立精選策展失敗，請稍後再試" },
      { status: 500 }
    );
  }
}
