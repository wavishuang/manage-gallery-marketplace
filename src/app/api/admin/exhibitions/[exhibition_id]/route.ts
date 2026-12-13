import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface ExhibitionRouteParams {
  params: Promise<{ exhibition_id: string }>;
}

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

export async function PATCH(
  request: NextRequest,
  { params }: ExhibitionRouteParams
) {
  try {
    const { exhibition_id } = await params;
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

    const existing = await prisma.curated_Exhibitions.findUnique({
      where: { exhibition_id },
    });

    if (!existing) {
      return NextResponse.json({ error: "找不到指定策展" }, { status: 404 });
    }

    const title = body.title?.trim() || existing.title;
    const hasPhysical =
      typeof body.hasPhysicalExhibition === "boolean"
        ? body.hasPhysicalExhibition
        : existing.has_physical_exhibition;

    const nextIsPublished =
      typeof body.isPublished === "boolean"
        ? body.isPublished
        : body.status
        ? body.status === "PUBLISHED"
        : existing.is_published;

    const artworkIds = Array.isArray(body.artworkIds)
      ? Array.from(
          new Set(
            body.artworkIds.filter(
              (id): id is string => typeof id === "string" && id.trim().length > 0
            )
          )
        )
      : null;

    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (artworkIds !== null) {
        await tx.exhibition_Artworks.deleteMany({
          where: { exhibition_id },
        });
        if (artworkIds.length > 0) {
          await tx.exhibition_Artworks.createMany({
            data: artworkIds.map((artworkId, idx) => ({
              exhibition_id,
              artwork_id: artworkId,
              sort_order: idx + 1,
            })),
          });
        }
      }

      return tx.curated_Exhibitions.update({
        where: { exhibition_id },
        data: {
          title,
          subtitle:
            body.subtitle !== undefined
              ? cleanOptionalText(body.subtitle)
              : existing.subtitle,
          curator_name:
            body.curatorName !== undefined
              ? cleanOptionalText(body.curatorName)
              : existing.curator_name,
          description:
            body.description !== undefined
              ? cleanOptionalText(body.description)
              : existing.description,
          cover_image_url:
            body.coverImageUrl !== undefined
              ? cleanOptionalText(body.coverImageUrl)
              : existing.cover_image_url,
          is_published: nextIsPublished,
          has_physical_exhibition: hasPhysical,
          venue_name: !hasPhysical
            ? null
            : body.venueName !== undefined
            ? cleanOptionalText(body.venueName)
            : existing.venue_name,
          venue_address: !hasPhysical
            ? null
            : body.venueAddress !== undefined
            ? cleanOptionalText(body.venueAddress)
            : existing.venue_address,
          start_date: !hasPhysical
            ? null
            : body.startDate !== undefined
            ? parseOptionalDate(body.startDate)
            : existing.start_date,
          end_date: !hasPhysical
            ? null
            : body.endDate !== undefined
            ? parseOptionalDate(body.endDate)
            : existing.end_date,
          opening_hours: !hasPhysical
            ? null
            : body.openingHours !== undefined
            ? cleanOptionalText(body.openingHours)
            : existing.opening_hours,
          admission_info: !hasPhysical
            ? null
            : body.admissionInfo !== undefined
            ? cleanOptionalText(body.admissionInfo)
            : existing.admission_info,
        },
        include: {
          exhibition_artworks: { orderBy: { sort_order: "asc" } },
        },
      });
    });

    const isOnlyStatusToggle =
      body.title === undefined &&
      body.description === undefined &&
      (typeof body.isPublished === "boolean" || body.status !== undefined);

    return NextResponse.json({
      message: isOnlyStatusToggle
        ? updated.is_published
          ? `已發佈上架策展《${updated.title}》，前台畫廊立即同步顯示！`
          : `已將策展《${updated.title}》下架轉為草稿（前台已隱藏）。`
        : `已更新策展《${updated.title}》文案與設定！`,
      exhibition: {
        exhibition_id: updated.exhibition_id,
        title: updated.title,
        subtitle: updated.subtitle,
        curator_name: updated.curator_name,
        description: updated.description,
        cover_image_url: updated.cover_image_url,
        is_published: updated.is_published,
        has_physical_exhibition: updated.has_physical_exhibition,
        venue_name: updated.venue_name,
        venue_address: updated.venue_address,
        start_date: updated.start_date ? updated.start_date.toISOString() : null,
        end_date: updated.end_date ? updated.end_date.toISOString() : null,
        opening_hours: updated.opening_hours,
        admission_info: updated.admission_info,
        artworkIds: updated.exhibition_artworks.map((ea) => ea.artwork_id),
        artworkCount: updated.exhibition_artworks.length,
        created_at: updated.created_at.toISOString(),
      },
    });
  } catch (error) {
    console.error("[PATCH /api/admin/exhibitions/[exhibition_id]] 失敗:", error);
    return NextResponse.json(
      { error: "更新策展失敗，請稍後再試" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: ExhibitionRouteParams
) {
  try {
    const { exhibition_id } = await params;
    await prisma.curated_Exhibitions.delete({
      where: { exhibition_id },
    });
    return NextResponse.json({
      deleted: true,
      exhibitionId: exhibition_id,
      message: `已刪除策展 ${exhibition_id}`,
    });
  } catch (error) {
    console.error("[DELETE /api/admin/exhibitions/[exhibition_id]] 失敗:", error);
    return NextResponse.json(
      { error: "刪除策展失敗" },
      { status: 500 }
    );
  }
}
