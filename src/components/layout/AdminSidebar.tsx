"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { STOREFRONT_BASE_URL } from "@/lib/storefront-url";

interface SidebarCounts {
  ordersPendingTotal: number;
  proofSubmittedOrders: number;
  pendingTransferOrders: number;
  underReviewArtworks: number;
  activeRentals: number;
  rofrPendingCount: number;
  pendingKycCount: number;
}

const DEFAULT_COUNTS: SidebarCounts = {
  ordersPendingTotal: 0,
  proofSubmittedOrders: 0,
  pendingTransferOrders: 0,
  underReviewArtworks: 0,
  activeRentals: 0,
  rofrPendingCount: 0,
  pendingKycCount: 0,
};

interface NavItem {
  href: string;
  label: string;
  subLabel: string;
  icon: string;
  badgeKey?: keyof SidebarCounts;
  badgeTone?: "vermilion" | "amber" | "stone";
}

const SIDEBAR_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "營運總覽 Dashboard",
    subLabel: "KPI 與緊急待辦看板",
    icon: "◈",
  },
  {
    href: "/orders",
    label: "買賣與匯款清單",
    subLabel: "後五碼人工核帳與託管",
    icon: "❖",
    badgeKey: "ordersPendingTotal",
    badgeTone: "vermilion",
  },
  {
    href: "/artworks",
    label: "作品防掉包審核",
    subLabel: "實拍比對與上架審核",
    icon: "▣",
    badgeKey: "underReviewArtworks",
    badgeTone: "amber",
  },
  {
    href: "/exhibitions",
    label: "文案與策展管理",
    subLabel: "CMS 專題與實體展訊",
    icon: "✎",
  },
  {
    href: "/users",
    label: "人員與 KYC 管理",
    subLabel: "實名認證、費率與權限",
    icon: "◎",
    badgeKey: "pendingKycCount",
    badgeTone: "amber",
  },
  {
    href: "/rentals",
    label: "租賃與 ROFR 調度",
    subLabel: "換畫排程與金流分潤",
    icon: "↻",
    badgeKey: "rofrPendingCount",
    badgeTone: "stone",
  },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function renderSidebarNav(
  pathname: string,
  counts: SidebarCounts,
  onNavigate?: () => void
) {
  return (
    <div className="flex h-full flex-col bg-[#1C1917] text-[#FAF9F6]">
      {/* 品牌識別頂部 */}
      <div className="border-b border-stone-800 px-5 py-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 group"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] bg-[#9A3412] text-[#FAF9F6] font-serif-gallery text-base font-semibold tracking-wider shrink-0 shadow-xs">
            墨
          </span>
          <div className="min-w-0 leading-tight">
            <span className="block font-serif-gallery text-sm font-semibold tracking-[0.06em] text-[#FAF9F6] truncate">
              墨境｜平台管理後台
            </span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-stone-400 mt-0.5 truncate">
              ADMIN OPERATIONS
            </span>
          </div>
        </Link>
      </div>

      {/* 主選單項目 */}
      <nav
        aria-label="後台左側主導覽選單"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-500">
          核心營運模組
        </p>
        {SIDEBAR_ITEMS.map((item) => {
          const active = isRouteActive(pathname, item.href);
          const badgeCount = item.badgeKey ? counts[item.badgeKey] : 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 transition-colors ${
                active
                  ? "bg-[#9A3412] text-[#FAF9F6] shadow-xs"
                  : "text-stone-300 hover:bg-stone-800/90 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className={`text-sm w-4 text-center shrink-0 ${
                    active
                      ? "text-[#FAF9F6]"
                      : "text-stone-400 group-hover:text-[#FAF9F6]"
                  }`}
                >
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-medium tracking-wide truncate">
                    {item.label}
                  </span>
                  <span
                    className={`block text-[10px] truncate mt-0.5 ${
                      active ? "text-orange-100/85" : "text-stone-500"
                    }`}
                  >
                    {item.subLabel}
                  </span>
                </div>
              </div>

              {badgeCount > 0 && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold ${
                    active
                      ? "bg-[#FAF9F6] text-[#9A3412]"
                      : item.badgeTone === "vermilion"
                        ? "bg-[#9A3412] text-[#FAF9F6]"
                        : item.badgeTone === "amber"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                          : "bg-stone-700 text-stone-200"
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* 側邊欄底部環境狀態與前台連結 */}
      <div className="border-t border-stone-800 p-4 space-y-2.5">
        <div className="flex items-center justify-between rounded-lg bg-stone-900/90 border border-stone-800 px-3 py-2 text-[11px] text-stone-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            獨立管理後台
          </span>
          <span className="font-mono text-[10px] text-stone-400">:3001</span>
        </div>

        <a
          href={STOREFRONT_BASE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-stone-700 bg-stone-800/60 px-3.5 py-2 text-xs font-medium text-[#FAF9F6] hover:border-[#9A3412] hover:bg-[#9A3412] transition-colors"
        >
          <span>開啟前台畫廊</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const [counts, setCounts] = useState<SidebarCounts>(DEFAULT_COUNTS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/sidebar-counts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SidebarCounts | null) => {
        if (active && data) {
          setCounts(data);
        }
      })
      .catch(() => {
        // 忽略網路或建置期背景刷新錯誤
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  const currentItem =
    SIDEBAR_ITEMS.find((item) => isRouteActive(pathname, item.href)) ??
    SIDEBAR_ITEMS[0];

  return (
    <>
      {/* 桌面版固定左側邊欄 (寬度 240px) */}
      <aside
        aria-label="管理後台側邊導覽列"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[240px] lg:flex-col border-r border-stone-800"
      >
        {renderSidebarNav(pathname, counts)}
      </aside>

      {/* 手機／平板版頂部收合列 */}
      <header className="lg:hidden sticky top-0 z-40 h-14 w-full border-b border-stone-800 bg-[#1C1917] text-[#FAF9F6] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            aria-label="開啟或收合導覽選單"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800/80 text-[#FAF9F6] hover:border-[#9A3412] cursor-pointer shrink-0"
          >
            <span className="text-base leading-none">
              {mobileMenuOpen ? "✕" : "☰"}
            </span>
          </button>
          <div className="min-w-0 leading-tight">
            <span className="block font-serif-gallery text-xs font-semibold tracking-wider text-[#FAF9F6] truncate">
              墨境｜平台管理後台
            </span>
            <span className="block text-[10px] text-stone-400 truncate">
              {currentItem.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {counts.ordersPendingTotal > 0 && (
            <Link
              href="/orders"
              className="rounded-full bg-[#9A3412] px-2.5 py-1 text-[10px] font-semibold text-[#FAF9F6] whitespace-nowrap"
            >
              待核帳 {counts.ordersPendingTotal}
            </Link>
          )}
          <a
            href={STOREFRONT_BASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-stone-600 px-3 py-1 text-[11px] font-medium text-[#FAF9F6] whitespace-nowrap"
          >
            前台 ↗
          </a>
        </div>
      </header>

      {/* 手機／平板版滑出式側邊選單抽屜 */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="行動版後台選單"
          className="lg:hidden fixed inset-0 z-50 flex bg-[#1C1917]/65 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-[260px] max-w-[82vw] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarNav(pathname, counts, () =>
              setMobileMenuOpen(false)
            )}
          </div>
        </div>
      )}
    </>
  );
}
