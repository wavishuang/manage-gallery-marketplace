"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { STOREFRONT_BASE_URL } from "@/lib/storefront-url";
import { getAppEnvConfig } from "@/lib/app-env";
import type { AdminSessionUser } from "@/lib/auth";

interface SidebarCounts {
  ordersPendingTotal: number;
  proofSubmittedOrders: number;
  pendingTransferOrders: number;
  pendingInquiriesCount: number;
  underReviewArtworks: number;
  activeRentals: number;
  rofrPendingCount: number;
  pendingKycCount: number;
}

const DEFAULT_COUNTS: SidebarCounts = {
  ordersPendingTotal: 0,
  proofSubmittedOrders: 0,
  pendingTransferOrders: 0,
  pendingInquiriesCount: 0,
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
  badgeTone?: "vermilion" | "celadon" | "stone";
}

const SIDEBAR_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "營運總覽 Dashboard",
    subLabel: "核心指標與緊急待辦看板",
    icon: "◈",
  },
  {
    href: "/orders",
    label: "買賣與匯款清單",
    subLabel: "後五碼人工核帳・7 天託管",
    icon: "❖",
    badgeKey: "ordersPendingTotal",
    badgeTone: "vermilion",
  },
  {
    href: "/inquiries",
    label: "B2B 空間專案與委託",
    subLabel: "設計師選畫・風格委託工單",
    icon: "◫",
    badgeKey: "pendingInquiriesCount",
    badgeTone: "celadon",
  },
  {
    href: "/artworks",
    label: "作品防掉包審核",
    subLabel: "實拍比對與上架審核",
    icon: "▣",
    badgeKey: "underReviewArtworks",
    badgeTone: "vermilion",
  },
  {
    href: "/exhibitions",
    label: "文案與策展管理",
    subLabel: "策展專題與實體展訊 CMS",
    icon: "✎",
  },
  {
    href: "/users",
    label: "人員與 KYC 管理",
    subLabel: "實名認證、費率與團隊權限",
    icon: "◎",
    badgeKey: "pendingKycCount",
    badgeTone: "celadon",
  },
  {
    href: "/rentals",
    label: "租賃與 ROFR 調度",
    subLabel: "Phase 2 合約與分潤報表",
    icon: "↻",
    badgeKey: "rofrPendingCount",
    badgeTone: "stone",
  },
];

const ROLE_LABELS: Record<AdminSessionUser["role"], string> = {
  SUPER_ADMIN: "超級管理員",
  ADMIN: "管理員",
  CURATOR: "策展人",
  REVIEWER: "審核專員",
};

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({
  pathname,
  counts,
  currentAdmin,
  loggingOut,
  onLogout,
  onNavigate,
}: {
  pathname: string;
  counts: SidebarCounts;
  currentAdmin: AdminSessionUser | null;
  loggingOut: boolean;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  const envConfig = getAppEnvConfig();

  return (
    <div className="flex h-full flex-col bg-[#0B3D36] text-[#F7F5EF]">
      {/* 品牌識別頂部：/icons/artinto-symbol-white.svg ＋ ARTINTO ＋ 墨白朱青｜營運管理中心 */}
      <div className="border-b border-[#F7F5EF]/12 px-5 py-4 space-y-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 group"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/artinto-symbol-white.svg"
            alt="ARTINTO 品牌標誌"
            className="h-7 w-auto shrink-0 select-none"
          />
          <div className="min-w-0 leading-tight">
            <span className="block font-serif-gallery text-base font-semibold uppercase tracking-[0.18em] text-[#F7F5EF] truncate">
              ARTINTO
            </span>
            <span className="block text-[10px] tracking-[0.12em] text-[#E8E6E1]/80 mt-0.5 truncate">
              墨白朱青｜營運管理中心
            </span>
          </div>
        </Link>

        <div
          title={envConfig.description}
          className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[10px] font-medium ${envConfig.darkBadgeClass}`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <span
              className={`h-1.5 w-1.5 rounded-full shrink-0 ${envConfig.dotClass}`}
            />
            {envConfig.label}
          </span>
          <span className="font-mono opacity-85 shrink-0">
            {envConfig.shortLabel}
          </span>
        </div>
      </div>

      {/* 主選單項目（7 大核心營運模組） */}
      <nav
        aria-label="後台左側主導覽選單"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E8E6E1]/55">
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
                  ? "bg-[#C63D2F] text-[#F7F5EF] shadow-xs"
                  : "text-[#E8E6E1]/85 hover:bg-[#F7F5EF]/10 hover:text-[#F7F5EF]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className={`text-sm w-4 text-center shrink-0 ${
                    active
                      ? "text-[#F7F5EF]"
                      : "text-[#E8E6E1]/65 group-hover:text-[#F7F5EF]"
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
                      active ? "text-[#F7F5EF]/85" : "text-[#E8E6E1]/55"
                    }`}
                  >
                    {item.subLabel}
                  </span>
                </div>
              </div>

              {badgeCount > 0 && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-mono font-tabular font-semibold ${
                    active
                      ? "bg-[#F7F5EF] text-[#C63D2F]"
                      : item.badgeTone === "vermilion"
                        ? "bg-[#C63D2F] text-[#F7F5EF]"
                        : item.badgeTone === "celadon"
                          ? "bg-[#2A5C6A] text-[#F7F5EF] border border-[#F7F5EF]/20"
                          : "bg-[#F7F5EF]/15 text-[#F7F5EF]"
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* 側邊欄底部：前台連結 + 目前登入管理員資訊卡 + 登出系統 */}
      <div className="border-t border-[#F7F5EF]/12 p-3.5 space-y-2.5 bg-[#082F29]">
        <a
          href={STOREFRONT_BASE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#F7F5EF]/25 bg-[#F7F5EF]/10 px-3 py-1.5 text-[11px] font-medium text-[#F7F5EF] hover:border-[#C63D2F] hover:bg-[#C63D2F] transition-colors"
        >
          <span>開啟 ARTINTO 前台藝廊</span>
          <span aria-hidden="true">↗</span>
        </a>

        {/* 目前登入管理員資訊卡 */}
        <div className="rounded-xl border border-[#F7F5EF]/12 bg-[#0B3D36]/80 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F7F5EF] truncate">
                {currentAdmin?.name ?? "管理員驗證中..."}
              </p>
              <p className="text-[10px] font-mono text-[#E8E6E1]/70 truncate mt-0.5">
                {currentAdmin?.email ?? "—"}
              </p>
            </div>
            {currentAdmin && (
              <span className="shrink-0 rounded bg-[#2A5C6A] border border-[#F7F5EF]/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#F7F5EF]">
                {ROLE_LABELS[currentAdmin.role]}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={onLogout}
            className="w-full rounded-lg border border-[#C63D2F]/55 bg-[#C63D2F]/20 py-1.5 text-[11px] font-medium text-[#F7F5EF] hover:bg-[#C63D2F] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loggingOut ? "登出中..." : "登出系統"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [counts, setCounts] = useState<SidebarCounts>(DEFAULT_COUNTS);
  const [currentAdmin, setCurrentAdmin] = useState<AdminSessionUser | null>(
    null
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (isLoginPage) return;
    let active = true;

    fetch("/api/admin/sidebar-counts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SidebarCounts | null) => {
        if (active && data) setCounts(data);
      })
      .catch(() => {});

    fetch("/api/admin/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: AdminSessionUser } | null) => {
        if (active && data?.user) setCurrentAdmin(data.user);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [pathname, isLoginPage]);

  if (isLoginPage) {
    return null;
  }

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      setCurrentAdmin(null);
      setMobileMenuOpen(false);
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const currentItem =
    SIDEBAR_ITEMS.find((item) => isRouteActive(pathname, item.href)) ??
    SIDEBAR_ITEMS[0];

  return (
    <>
      {/* 桌面版固定左側邊欄 (寬度 240px · 深墨綠 #0B3D36) */}
      <aside
        aria-label="管理後台側邊導覽列"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[240px] lg:flex-col border-r border-[#0B3D36]"
      >
        <SidebarContent
          pathname={pathname}
          counts={counts}
          currentAdmin={currentAdmin}
          loggingOut={loggingOut}
          onLogout={handleLogout}
        />
      </aside>

      {/* 手機／平板版頂部收合列（深墨綠 #0B3D36） */}
      <header className="lg:hidden sticky top-0 z-40 h-14 w-full border-b border-[#F7F5EF]/15 bg-[#0B3D36] text-[#F7F5EF] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            aria-label="開啟或收合導覽選單"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#F7F5EF]/25 bg-[#F7F5EF]/10 text-[#F7F5EF] hover:border-[#C63D2F] cursor-pointer shrink-0"
          >
            <span className="text-base leading-none">
              {mobileMenuOpen ? "✕" : "☰"}
            </span>
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/artinto-symbol-white.svg"
            alt="ARTINTO"
            className="h-5 w-auto shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <span className="block font-serif-gallery text-xs font-semibold uppercase tracking-[0.16em] text-[#F7F5EF] truncate">
              ARTINTO｜營運中心
            </span>
            <span className="block text-[10px] text-[#E8E6E1]/75 truncate">
              {currentItem.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {counts.ordersPendingTotal > 0 && (
            <Link
              href="/orders"
              className="rounded-full bg-[#C63D2F] px-2.5 py-1 text-[10px] font-semibold text-[#F7F5EF] font-tabular whitespace-nowrap"
            >
              待核帳 {counts.ordersPendingTotal}
            </Link>
          )}
          <a
            href={STOREFRONT_BASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-[#F7F5EF]/30 px-3 py-1 text-[11px] font-medium text-[#F7F5EF] whitespace-nowrap"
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
          className="lg:hidden fixed inset-0 z-50 flex bg-[#0B3D36]/65 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-[260px] max-w-[82vw] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent
              pathname={pathname}
              counts={counts}
              currentAdmin={currentAdmin}
              loggingOut={loggingOut}
              onLogout={handleLogout}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
