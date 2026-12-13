"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { STOREFRONT_BASE_URL } from "@/lib/storefront-url";

const ADMIN_NAV_ITEMS = [
  { href: "/", label: "審核與風控總覽" },
  { href: "/exhibitions", label: "策展與文案管理" },
  { href: "/users", label: "人員管理" },
] as const;

export function AdminTopbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-stone-800 bg-[#0B3D36] text-[#F7F5EF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* 左側：獨立後台專屬品牌識別 + 分頁導覽 */}
        <div className="flex items-center gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0 group md:shrink-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#C63D2F] text-[#F7F5EF] font-serif-gallery text-sm font-semibold tracking-wider shrink-0 shadow-xs">
              墨
            </span>
            <div className="leading-tight min-w-0">
              <span className="block font-serif-gallery text-sm sm:text-base font-semibold tracking-[0.08em] text-[#F7F5EF] truncate">
                墨白朱青｜平台管理員審核與風控中心
              </span>
              <span className="hidden lg:block text-[10px] uppercase tracking-[0.22em] text-stone-400 truncate">
                MOJING ADMIN CONSOLE · CMS &amp; ESCROW OPERATIONS
              </span>
            </div>
          </Link>

          {/* 桌面版後台頂部導覽分頁 */}
          <nav
            aria-label="後台主導覽"
            className="hidden md:flex items-center gap-1.5 border-l border-stone-700/80 pl-5"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#C63D2F] text-[#F7F5EF]"
                      : "text-stone-300 hover:bg-stone-800 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* 右側：營運環境標示與前台連結（無任何買家／賣家選單） */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-stone-700 bg-stone-800/80 px-3 py-1 text-[11px] text-stone-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            獨立管理後台 · Port 3001
          </span>

          <a
            href={STOREFRONT_BASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-600 bg-stone-800/60 px-3.5 py-1.5 text-xs font-medium text-[#F7F5EF] hover:border-[#C63D2F] hover:bg-[#C63D2F] transition-colors whitespace-nowrap"
          >
            <span>開啟前台畫廊</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>

      {/* 手機版次層導覽列 */}
      <nav
        aria-label="行動版後台導覽"
        className="md:hidden border-t border-stone-800 bg-[#0B3D36] px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar"
      >
        {ADMIN_NAV_ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-[#C63D2F] text-[#F7F5EF]"
                  : "bg-stone-800/80 text-stone-300 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
