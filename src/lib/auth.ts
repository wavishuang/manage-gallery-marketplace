import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import type { JWTPayload } from "jose";
import { getAppEnvConfig } from "@/lib/app-env";

export const ADMIN_SESSION_COOKIE = "admin_session";
export const REMEMBER_ME_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 天
export const DEFAULT_SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 小時

export type AdminSessionRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "CURATOR"
  | "REVIEWER";

export interface AdminSessionUser {
  sub: string;
  name: string;
  email: string;
  role: AdminSessionRole;
  permissions: string[];
}

interface AdminJWTPayload extends JWTPayload {
  sub: string;
  name: string;
  email: string;
  role: AdminSessionRole;
  permissions?: string[];
}

function getAuthSecretBytes(): Uint8Array {
  const secret =
    process.env.ADMIN_AUTH_SECRET?.trim() ||
    "ink-realm-admin-super-secret-key-2026";
  return new TextEncoder().encode(secret);
}

/**
 * 使用 Web Crypto API 進行常數時間字串比對（相容 Cloudflare Edge Runtime）
 */
export async function timingSafeStringEqual(
  a: string,
  b: string
): Promise<boolean> {
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

/**
 * 簽發 Edge 相容的 HS256 JWT Session Token
 */
export async function signAdminSessionToken(
  user: AdminSessionUser,
  rememberMe: boolean
): Promise<{ token: string; maxAge: number }> {
  const maxAge = rememberMe
    ? REMEMBER_ME_MAX_AGE_SECONDS
    : DEFAULT_SESSION_MAX_AGE_SECONDS;

  const token = await new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.sub)
    .setIssuedAt()
    .setIssuer("mojing-admin-console")
    .setExpirationTime(`${maxAge}s`)
    .sign(getAuthSecretBytes());

  return { token, maxAge };
}

/**
 * 驗證並解析 admin_session JWT（Edge Runtime 與 Server Route 共用）
 */
export async function verifyAdminSessionToken(
  token: string | undefined | null
): Promise<AdminSessionUser | null> {
  if (!token || !token.trim()) return null;

  try {
    const { payload } = await jwtVerify(token, getAuthSecretBytes(), {
      issuer: "mojing-admin-console",
    });

    const typed = payload as AdminJWTPayload;
    if (!typed.sub || !typed.email || !typed.role) {
      return null;
    }

    return {
      sub: String(typed.sub),
      name: String(typed.name || typed.email),
      email: String(typed.email),
      role: typed.role,
      permissions: Array.isArray(typed.permissions)
        ? typed.permissions.map((p) => String(p))
        : [],
    };
  } catch {
    return null;
  }
}

/**
 * 依據請求協定決定是否啟用 Secure Cookie 標記：
 * - 透過 HTTPS（如 Cloudflare Tunnel https://admin.destiny-eye.com）必定啟用 Secure
 * - 本機純 HTTP（如 http://localhost:3001）不強制 Secure，避免本機 next start 測試時瀏覽器拒收 Cookie
 */
export function shouldUseSecureCookie(request: {
  nextUrl?: { protocol?: string };
  headers: { get(name: string): string | null };
}): boolean {
  if (getAppEnvConfig().requireStrictHttpsCookie) {
    return true;
  }
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  if (request.nextUrl?.protocol) {
    return request.nextUrl.protocol === "https:";
  }
  return process.env.NODE_ENV === "production";
}

export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }
  if (trimmed === "/login" || trimmed.startsWith("/login?")) {
    return "/";
  }
  return trimmed;
}
