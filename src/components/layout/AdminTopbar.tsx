import Link from "next/link";
import { STOREFRONT_BASE_URL } from "@/lib/storefront-url";

export function AdminTopbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E7E5E4] bg-[#1C1917] text-[#FAF9F6]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* 左側：獨立後台專屬品牌識別 */}
        <Link href="/" className="flex items-center gap-3 min-w-0 group">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#9A3412] text-[#FAF9F6] font-serif-gallery text-sm font-semibold tracking-wider shrink-0 shadow-xs">
            墨
          </span>
          <div className="leading-tight min-w-0">
            <span className="block font-serif-gallery text-sm sm:text-base font-semibold tracking-[0.08em] text-[#FAF9F6] truncate">
              墨境｜平台管理員審核與風控中心
            </span>
            <span className="hidden sm:block text-[10px] uppercase tracking-[0.22em] text-stone-400 truncate">
              MOJING ADMIN CONSOLE · ESCROW &amp; ANTI-FRAUD OPERATIONS
            </span>
          </div>
        </Link>

        {/* 右側：營運環境標示與前台連結（無任何買家／賣家選單） */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-stone-700 bg-stone-800/80 px-3 py-1 text-[11px] text-stone-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            獨立管理後台 · Port 3001
          </span>

          <a
            href={STOREFRONT_BASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-600 bg-stone-800/60 px-3.5 py-1.5 text-xs font-medium text-[#FAF9F6] hover:border-[#9A3412] hover:bg-[#9A3412] transition-colors whitespace-nowrap"
          >
            <span>開啟前台畫廊</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </header>
  );
}
