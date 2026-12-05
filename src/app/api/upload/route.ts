import { NextRequest, NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  UPLOAD_CATEGORIES,
  buildPublicImageUrl,
  buildR2ObjectKey,
  createR2Client,
  getR2Config,
  isAllowedImageMimeType,
  isValidUploadCategory,
} from "@/lib/r2";

export async function GET() {
  let configured = false;
  let bucketName = process.env.R2_BUCKET_NAME?.trim() || "art-gallery-dev";

  try {
    const cfg = getR2Config();
    configured = true;
    bucketName = cfg.bucketName;
  } catch {
    configured = false;
  }

  return NextResponse.json({
    configured,
    bucketName,
    categories: UPLOAD_CATEGORIES,
    allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
    maxSizeBytes: MAX_UPLOAD_SIZE_BYTES,
  });
}

export async function POST(request: NextRequest) {
  try {
    const config = getR2Config();
    const s3Client = createR2Client(config);
    const contentTypeHeader = request.headers.get("content-type") ?? "";

    if (contentTypeHeader.includes("application/json")) {
      const body = (await request.json()) as {
        category?: string;
        contentType?: string;
        size?: number;
        artworkId?: string;
      };

      if (!isValidUploadCategory(body.category)) {
        return NextResponse.json(
          {
            error: `無效的分類資料夾，僅支援：${UPLOAD_CATEGORIES.join(", ")}`,
          },
          { status: 400 }
        );
      }

      if (!body.contentType || !isAllowedImageMimeType(body.contentType)) {
        return NextResponse.json(
          {
            error: `不支援的圖片格式，僅支援：${ALLOWED_IMAGE_MIME_TYPES.join(", ")}`,
          },
          { status: 400 }
        );
      }

      if (typeof body.size === "number" && body.size > MAX_UPLOAD_SIZE_BYTES) {
        return NextResponse.json(
          {
            error: `檔案超過大小上限（最大 ${Math.round(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024))} MB）`,
          },
          { status: 400 }
        );
      }

      const key = buildR2ObjectKey({
        category: body.category,
        contentType: body.contentType,
        artworkId: body.artworkId,
      });

      const command = new PutObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        ContentType: body.contentType,
      });

      const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
      const publicUrl = buildPublicImageUrl(config.publicUrl, key);

      return NextResponse.json({
        mode: "presign",
        uploadUrl,
        url: publicUrl,
        key,
        category: body.category,
        expiresIn: 300,
      });
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");
    const categoryEntry = formData.get("category");
    const artworkIdEntry = formData.get("artworkId");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "請提供欲上傳的圖片檔案（欄位名稱：file）" },
        { status: 400 }
      );
    }

    const category =
      typeof categoryEntry === "string" && categoryEntry.trim()
        ? categoryEntry.trim()
        : "exhibitions/covers";

    if (!isValidUploadCategory(category)) {
      return NextResponse.json(
        {
          error: `無效的分類資料夾「${category}」，僅支援：${UPLOAD_CATEGORIES.join(", ")}`,
        },
        { status: 400 }
      );
    }

    if (!isAllowedImageMimeType(fileEntry.type)) {
      return NextResponse.json(
        {
          error: `不支援的檔案格式「${fileEntry.type || "未知"}」，僅接受 JPG、PNG、WebP、AVIF 圖片。`,
        },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0) {
      return NextResponse.json({ error: "上傳檔案內容為空" }, { status: 400 });
    }

    if (fileEntry.size > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: `檔案大小超過上限（最大 ${Math.round(MAX_UPLOAD_SIZE_BYTES / (1024 * 1024))} MB）`,
        },
        { status: 400 }
      );
    }

    const artworkId =
      typeof artworkIdEntry === "string" && artworkIdEntry.trim()
        ? artworkIdEntry.trim()
        : undefined;

    const key = buildR2ObjectKey({
      category,
      contentType: fileEntry.type,
      artworkId,
    });

    const arrayBuffer = await fileEntry.arrayBuffer();
    const bodyBytes = new Uint8Array(arrayBuffer);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        Body: bodyBytes,
        ContentType: fileEntry.type,
        CacheControl: "public, max-age=31536000, immutable",
        Metadata: {
          category,
          ...(artworkId ? { artworkId } : {}),
        },
      })
    );

    const publicUrl = buildPublicImageUrl(config.publicUrl, key);

    return NextResponse.json(
      {
        url: publicUrl,
        key,
        category,
        contentType: fileEntry.type,
        size: fileEntry.size,
        originalName: fileEntry.name,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /api/upload] 上傳失敗:", error);
    const message =
      error instanceof Error ? error.message : "圖片上傳失敗，請稍後再試";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
