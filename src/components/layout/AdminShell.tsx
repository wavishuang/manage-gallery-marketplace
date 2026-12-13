"use client";

import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/layout/AdminSidebar";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === "/login";

  if (isLoginPage) {
    return <main className="min-h-screen w-full">{children}</main>;
  }

  return (
    <>
      <AdminSidebar />
      <div className="lg:pl-[240px] min-h-screen flex flex-col bg-[#F7F5EF]">
        <div className="flex-1 min-w-0">{children}</div>
        <footer className="border-t border-[#DDDAD3] bg-white py-5 mt-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#5C6360]">
            <p>© 2026 ARTINTO｜墨白朱青 營運管理中心 · 內部專屬系統</p>
            <p>共用資料庫即時同步 · 7 天鑑賞期履約託管風控防護</p>
          </div>
        </footer>
      </div>
    </>
  );
}
