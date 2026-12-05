import type { Metadata } from "next";
import "./globals.css";
import { AdminTopbar } from "@/components/layout/AdminTopbar";

export const metadata: Metadata = {
  title: "墨境｜平台管理員審核與風控中心",
  description:
    "墨境畫廊獨立營運管理後台：銀行匯款人工核帳託管、防掉包實拍比對審核、精選策展與實體展管理、ROFR 48H 優先買斷調度及追續權版稅結算。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Noto+Sans+TC:wght@300;400;500;600;700&family=Noto+Serif+TC:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917]">
        <AdminTopbar />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-[#E7E5E4] bg-white py-5 mt-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#78716C]">
            <p>© 2026 墨境｜平台管理員審核與風控中心 · Internal Operations Only</p>
            <p className="font-mono">
              Shared Supabase Schema (Read/Write) · Schema Managed by Storefront
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
