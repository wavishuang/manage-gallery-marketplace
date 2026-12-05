import { S3Client } from "@aws-sdk/client-s3";

export const UPLOAD_CATEGORIES = [
  "exhibitions/covers",
  "artworks/main",
  "artworks/details",
  "proofs/packaging",
  "relist/verification",
] as const;

export type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function isValidUploadCategory(value: unknown): value is UploadCategory {
  return (
    typeof value === "string" &&
    (UPLOAD_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isAllowedImageMimeType(mimeType: string): boolean {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
}

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
  endpoint: string;
}

export function getR2Config(): R2Config {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || "art-gallery-dev";
  const publicUrl = (process.env.R2_PUBLIC_URL?.trim() ?? "").replace(/\/+$/, "");

  const missing: string[] = [];
  if (!accountId) missing.push("CLOUDFLARE_ACCOUNT_ID");
  if (!accessKeyId) missing.push("R2_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
  if (!publicUrl) missing.push("R2_PUBLIC_URL");

  if (missing.length > 0) {
    throw new Error(`Cloudflare R2 環境變數未完整設定：缺少 ${missing.join(", ")}`);
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  };
}

export function createR2Client(config?: R2Config): S3Client {
  const resolved = config ?? getR2Config();
  return new S3Client({
    region: "auto",
    endpoint: resolved.endpoint,
    credentials: {
      accessKeyId: resolved.accessKeyId,
      secretAccessKey: resolved.secretAccessKey,
    },
  });
}

export function sanitizeSegment(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

export function buildR2ObjectKey(params: {
  category: UploadCategory;
  contentType: string;
  artworkId?: string;
}): string {
  const ext = MIME_TO_EXT[params.contentType] ?? "bin";
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const uniqueId = crypto.randomUUID();
  const safeId = params.artworkId ? sanitizeSegment(params.artworkId) : "";

  if (safeId) {
    return `${params.category}/${safeId}/${ym}-${uniqueId}.${ext}`;
  }
  return `${params.category}/${ym}/${uniqueId}.${ext}`;
}

export function buildPublicImageUrl(publicUrl: string, objectKey: string): string {
  const base = publicUrl.replace(/\/+$/, "");
  const cleanKey = objectKey.replace(/^\/+/, "");
  return `${base}/${cleanKey}`;
}
