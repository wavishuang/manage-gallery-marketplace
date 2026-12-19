import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageTransitionLoader } from "@/components/layout/PageTransitionLoader";

export const viewport: Viewport = {
  themeColor: "#0B3D36",
};

export const metadata: Metadata = {
  title: "ARTINTO｜墨白朱青營運管理中心",
  description:
    "墨白朱青 ARTINTO 空間美學線上藝廊獨立營運後台：營運總覽 Dashboard、銀行匯款 7 天鑑賞期人工核帳託管、B2B 空間專案與委託工單、作品防掉包審核、策展文案 CMS 與人員 KYC 權限控管。",
  icons: {
    icon: [
      { url: "/icons/artinto-symbol-flat.svg", type: "image/svg+xml" },
      { url: "/icons/artinto-symbol-flat-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/artinto-symbol-flat-128.png", sizes: "128x128", type: "image/png" },
    ],
    shortcut: "/icons/favicon.ico",
    apple: [{ url: "/icons/artinto-icon-180.png", sizes: "180x180", type: "image/png" }],
  },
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
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600;700&family=Noto+Serif+TC:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased min-h-screen bg-[#F7F5EF] text-[#1E1E20]">
        <AdminShell>{children}</AdminShell>
        <PageTransitionLoader />
      </body>
    </html>
  );
}
