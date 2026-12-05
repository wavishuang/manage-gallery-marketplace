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
      <div className="lg:pl-[240px] min-h-screen flex flex-col">
        <div className="flex-1 min-w-0">{children}</div>
        <footer className="border-t border-[#E7E5E4] bg-white py-5 mt-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#78716C]">
            <p>© 2026 墨境｜平台管理後台 · Internal Operations Only</p>
            <p className="font-mono">
              Shared Supabase Schema (Read/Write) · Edge JWT Session Protected
            </p>
          </div>
        </footer>
      </div>
    </>
  );
}
