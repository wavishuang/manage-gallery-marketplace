import type { Metadata } from "next";
import { getAllArtworksForStorefront } from "@/lib/artworks";
import { getAllExhibitions } from "@/lib/exhibitions";
import { ExhibitionsCmsClient } from "@/components/admin/ExhibitionsCmsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "策展與文案管理 (CMS) | 墨境｜平台管理員審核與風控中心",
  description:
    "管理精選策展專題、策展人導讀長文、Cloudflare R2 封面圖上傳、虛實整合實體展訊與即時前台呈現預覽。",
};

export default async function AdminExhibitionsCmsPage() {
  const [exhibitions, artworks] = await Promise.all([
    getAllExhibitions({ includeUnpublished: true }),
    getAllArtworksForStorefront(),
  ]);

  return (
    <main className="min-h-screen bg-[#FAF9F6]">
      <ExhibitionsCmsClient
        initialExhibitions={exhibitions}
        artworkOptions={artworks}
      />
    </main>
  );
}
