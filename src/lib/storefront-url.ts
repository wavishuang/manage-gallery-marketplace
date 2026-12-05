export const STOREFRONT_BASE_URL =
  process.env.NEXT_PUBLIC_STOREFRONT_URL?.replace(/\/+$/, "") ||
  "http://localhost:3000";

export function storefrontUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${STOREFRONT_BASE_URL}${normalized}`;
}
