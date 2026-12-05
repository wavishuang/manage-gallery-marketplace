"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buildGoogleMapsUrl,
  hasDisplayablePhysicalInfo,
  type ExhibitionDTO,
} from "@/lib/exhibitions";
import { storefrontUrl } from "@/lib/storefront-url";
import { formatDateZh, formatNTD, type ArtworkDTO } from "@/types/artwork";

interface ExhibitionsCmsClientProps {
  initialExhibitions: ExhibitionDTO[];
  artworkOptions: ArtworkDTO[];
}

const COVER_PRESETS = [
  {
    label: "晨霧淡海（油畫）",
    url: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600",
  },
  {
    label: "山嵐留白（水墨）",
    url: "https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=1600",
  },
  {
    label: "盛夏橙花（色彩）",
    url: "https://images.unsplash.com/photo-1579783928621-7a13d66a62d1?w=1600",
  },
];

interface EditorFormState {
  editingId: string | null;
  title: string;
  subtitle: string;
  curatorName: string;
  description: string;
  coverImageUrl: string;
  isPublished: boolean;
  hasPhysical: boolean;
  venueName: string;
  venueAddress: string;
  startDate: string;
  endDate: string;
  openingHours: string;
  admissionInfo: string;
  artworkIds: string[];
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function createEmptyForm(): EditorFormState {
  return {
    editingId: null,
    title: "",
    subtitle: "",
    curatorName: "墨境畫廊策展團隊",
    description: "",
    coverImageUrl: COVER_PRESETS[0].url,
    isPublished: false, // 新增時可選擇先存草稿或直接發佈
    hasPhysical: false,
    venueName: "",
    venueAddress: "",
    startDate: "",
    endDate: "",
    openingHours: "",
    admissionInfo: "",
    artworkIds: [],
  };
}

export function ExhibitionsCmsClient({
  initialExhibitions,
  artworkOptions,
}: ExhibitionsCmsClientProps) {
  const router = useRouter();
  const [exhibitions, setExhibitions] =
    useState<ExhibitionDTO[]>(initialExhibitions);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PUBLISHED" | "DRAFT" | "PHYSICAL"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [banner, setBanner] = useState<{
    tone: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  // 右側文案編輯抽屜狀態
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState<EditorFormState>(createEmptyForm);
  const [manualIdsInput, setManualIdsInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // R2 封面上傳狀態
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverUploadHint, setCoverUploadHint] = useState<string | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  // 前台即時預覽彈窗
  const [previewState, setPreviewState] = useState<EditorFormState | null>(null);

  // ESC 鍵關閉預覽彈窗或編輯抽屜
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (previewState) {
          setPreviewState(null);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewState, drawerOpen]);

  const artworkMap = useMemo(() => {
    const map = new Map<string, ArtworkDTO>();
    for (const aw of artworkOptions) {
      map.set(aw.artwork_id, aw);
    }
    return map;
  }, [artworkOptions]);

  const counts = useMemo(
    () => ({
      all: exhibitions.length,
      published: exhibitions.filter((e) => e.is_published).length,
      draft: exhibitions.filter((e) => !e.is_published).length,
      physical: exhibitions.filter((e) => hasDisplayablePhysicalInfo(e)).length,
    }),
    [exhibitions]
  );

  const filteredExhibitions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exhibitions.filter((exh) => {
      if (statusFilter === "PUBLISHED" && !exh.is_published) return false;
      if (statusFilter === "DRAFT" && exh.is_published) return false;
      if (statusFilter === "PHYSICAL" && !hasDisplayablePhysicalInfo(exh))
        return false;
      if (q) {
        const hay = [
          exh.exhibition_id,
          exh.title,
          exh.subtitle ?? "",
          exh.curator_name ?? "",
          exh.venue_name ?? "",
          exh.description ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exhibitions, statusFilter, searchQuery]);

  const openCreateDrawer = () => {
    const empty = createEmptyForm();
    setForm(empty);
    setManualIdsInput("");
    setCoverUploadHint(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (exh: ExhibitionDTO) => {
    setForm({
      editingId: exh.exhibition_id,
      title: exh.title,
      subtitle: exh.subtitle ?? "",
      curatorName: exh.curator_name ?? "墨境畫廊策展團隊",
      description: exh.description ?? "",
      coverImageUrl: exh.cover_image_url ?? COVER_PRESETS[0].url,
      isPublished: exh.is_published,
      hasPhysical: exh.has_physical_exhibition,
      venueName: exh.venue_name ?? "",
      venueAddress: exh.venue_address ?? "",
      startDate: toDateInputValue(exh.start_date),
      endDate: toDateInputValue(exh.end_date),
      openingHours: exh.opening_hours ?? "",
      admissionInfo: exh.admission_info ?? "",
      artworkIds: exh.artworkIds,
    });
    setManualIdsInput(exh.artworkIds.join(", "));
    setCoverUploadHint(null);
    setDrawerOpen(true);
  };

  const openPreviewFromExhibition = (exh: ExhibitionDTO) => {
    setPreviewState({
      editingId: exh.exhibition_id,
      title: exh.title,
      subtitle: exh.subtitle ?? "",
      curatorName: exh.curator_name ?? "墨境畫廊策展團隊",
      description: exh.description ?? "",
      coverImageUrl: exh.cover_image_url ?? COVER_PRESETS[0].url,
      isPublished: exh.is_published,
      hasPhysical: exh.has_physical_exhibition,
      venueName: exh.venue_name ?? "",
      venueAddress: exh.venue_address ?? "",
      startDate: toDateInputValue(exh.start_date),
      endDate: toDateInputValue(exh.end_date),
      openingHours: exh.opening_hours ?? "",
      admissionInfo: exh.admission_info ?? "",
      artworkIds: exh.artworkIds,
    });
  };

  // 切換精選作品勾選（雙向同步手動輸入框）
  const toggleArtworkId = (artworkId: string) => {
    setForm((prev) => {
      const nextIds = prev.artworkIds.includes(artworkId)
        ? prev.artworkIds.filter((id) => id !== artworkId)
        : [...prev.artworkIds, artworkId];
      setManualIdsInput(nextIds.join(", "));
      return { ...prev, artworkIds: nextIds };
    });
  };

  const handleManualIdsChange = (val: string) => {
    setManualIdsInput(val);
    const parsed = Array.from(
      new Set(
        val
          .split(/[,，\s]+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && artworkMap.has(s))
      )
    );
    setForm((prev) => ({ ...prev, artworkIds: parsed }));
  };

  // 上傳主視覺封面圖至 Cloudflare R2 (exhibitions/covers)
  const handleCoverFileUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setCoverUploadHint("請選擇 JPG、PNG、WebP 或 AVIF 圖片檔案。");
      return;
    }
    setUploadingCover(true);
    setCoverUploadHint("正在上傳封面至 Cloudflare R2 (exhibitions/covers)...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", "exhibitions/covers");
      if (form.editingId) {
        formData.append("artworkId", form.editingId);
      }

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        url?: string;
        key?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        throw new Error(data.error ?? "上傳至 Cloudflare R2 失敗");
      }

      setForm((prev) => ({ ...prev, coverImageUrl: data.url! }));
      setCoverUploadHint(`✓ 已上傳至 R2：${data.key}`);
    } catch (err) {
      setCoverUploadHint(
        err instanceof Error ? err.message : "封面上傳失敗，請改填圖片網址或重試。"
      );
    } finally {
      setUploadingCover(false);
    }
  };

  // 儲存策展文案（新增或編輯）
  const handleSave = async (
    e: React.FormEvent,
    overridePublished?: boolean
  ) => {
    e.preventDefault();
    if (submitting) return;
    if (!form.title.trim()) {
      setBanner({ tone: "error", text: "請填寫策展專題標題後再儲存。" });
      return;
    }

    setSubmitting(true);
    const targetPublished =
      typeof overridePublished === "boolean"
        ? overridePublished
        : form.isPublished;

    try {
      const url = form.editingId
        ? `/api/admin/exhibitions/${encodeURIComponent(form.editingId)}`
        : "/api/admin/exhibitions";
      const method = form.editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          curatorName: form.curatorName.trim(),
          description: form.description.trim(),
          coverImageUrl: form.coverImageUrl.trim(),
          isPublished: targetPublished,
          hasPhysicalExhibition: form.hasPhysical,
          venueName: form.hasPhysical ? form.venueName.trim() : "",
          venueAddress: form.hasPhysical ? form.venueAddress.trim() : "",
          startDate: form.hasPhysical ? form.startDate : "",
          endDate: form.hasPhysical ? form.endDate : "",
          openingHours: form.hasPhysical ? form.openingHours.trim() : "",
          admissionInfo: form.hasPhysical ? form.admissionInfo.trim() : "",
          artworkIds: form.artworkIds,
        }),
      });

      const data = (await res.json()) as {
        exhibition?: ExhibitionDTO;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.exhibition) {
        setBanner({ tone: "error", text: data.error ?? "儲存策展文案失敗" });
      } else {
        if (form.editingId) {
          setExhibitions((prev) =>
            prev.map((item) =>
              item.exhibition_id === form.editingId ? data.exhibition! : item
            )
          );
        } else {
          setExhibitions((prev) => [data.exhibition!, ...prev]);
        }
        setBanner({
          tone: "success",
          text: data.message ?? "已儲存策展專題與文案！",
        });
        setDrawerOpen(false);
        router.refresh();
      }
    } catch {
      setBanner({ tone: "error", text: "網路連線異常，請稍後再試。" });
    } finally {
      setSubmitting(false);
    }
  };

  // 一鍵快速上下架切換（PUBLISHED <-> DRAFT）
  const handleQuickTogglePublish = async (exh: ExhibitionDTO) => {
    if (togglingId) return;
    setTogglingId(exh.exhibition_id);

    try {
      const nextPublished = !exh.is_published;
      const res = await fetch(
        `/api/admin/exhibitions/${encodeURIComponent(exh.exhibition_id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isPublished: nextPublished }),
        }
      );
      const data = (await res.json()) as {
        exhibition?: ExhibitionDTO;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.exhibition) {
        setBanner({ tone: "error", text: data.error ?? "狀態切換失敗" });
      } else {
        setExhibitions((prev) =>
          prev.map((item) =>
            item.exhibition_id === exh.exhibition_id ? data.exhibition! : item
          )
        );
        setBanner({
          tone: nextPublished ? "success" : "warning",
          text:
            data.message ??
            (nextPublished ? "已發佈上架至前台！" : "已下架轉為草稿。"),
        });
        router.refresh();
      }
    } catch {
      setBanner({ tone: "error", text: "網路連線異常，請稍後再試。" });
    } finally {
      setTogglingId(null);
    }
  };

  // 刪除策展（草稿可直接刪除）
  const handleDelete = async (exh: ExhibitionDTO) => {
    if (deletingId) return;
    setDeletingId(exh.exhibition_id);
    try {
      const res = await fetch(
        `/api/admin/exhibitions/${encodeURIComponent(exh.exhibition_id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setBanner({ tone: "error", text: data.error ?? "刪除失敗" });
      } else {
        setExhibitions((prev) =>
          prev.filter((item) => item.exhibition_id !== exh.exhibition_id)
        );
        setBanner({
          tone: "warning",
          text: data.message ?? `已刪除策展 ${exh.exhibition_id}`,
        });
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const paragraphCount = form.description
    .split(/\n+/)
    .filter((p) => p.trim().length > 0).length;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* 頁首標題與主要 CTA */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E7E5E4]">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#9A3412] font-semibold">
            CURATORIAL CMS · COPYWRITING &amp; EXHIBITIONS
          </p>
          <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            策展專題與文案管理中心 (CMS)
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E]">
            統一撰寫與發佈線上策展導讀、上傳主視覺封面至 Cloudflare R2（<code className="font-mono text-[11px]">exhibitions/covers</code>）、配置虛實整合實體展訊，並支援發佈前即時預覽前台排版。
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#9A3412] px-6 py-3 text-xs sm:text-sm font-medium text-white hover:bg-[#7C2D12] transition-colors shadow-xs cursor-pointer self-start lg:self-auto shrink-0"
        >
          <span>＋ 新增策展專題與文案</span>
        </button>
      </section>

      {/* KPI 統計列 */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-1">
          <p className="text-[11px] text-[#57534E]">全部策展專題</p>
          <p className="font-serif-gallery text-3xl font-semibold text-[#1C1917]">
            {counts.all}
          </p>
          <p className="text-[11px] text-[#78716C]">同步連線共用 Supabase</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-1">
          <p className="text-[11px] text-emerald-800 font-medium">
            已發佈上架 (PUBLISHED)
          </p>
          <p className="font-serif-gallery text-3xl font-semibold text-emerald-900">
            {counts.published}
          </p>
          <p className="text-[11px] text-emerald-700">前台策展頁公開展示中</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 space-y-1">
          <p className="text-[11px] text-amber-900 font-medium">草稿庫 (DRAFT)</p>
          <p className="font-serif-gallery text-3xl font-semibold text-amber-950">
            {counts.draft}
          </p>
          <p className="text-[11px] text-amber-800">僅後台可見，可隨時上架</p>
        </div>
        <div className="rounded-2xl border border-[#9A3412]/30 bg-gradient-to-br from-white to-[#9A3412]/5 p-5 space-y-1">
          <p className="text-[11px] text-[#9A3412] font-medium">
            虛實整合實體展
          </p>
          <p className="font-serif-gallery text-3xl font-semibold text-[#9A3412]">
            {counts.physical}
          </p>
          <p className="text-[11px] text-[#57534E]">附實體展館地址與展期</p>
        </div>
      </section>

      {/* 即時回饋橫幅 */}
      {banner && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            banner.tone === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : banner.tone === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-950"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <span className="font-medium">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            關閉 ✕
          </button>
        </div>
      )}

      {/* 狀態篩選與關鍵字搜尋列 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: `全部專題 (${counts.all})` },
              { id: "PUBLISHED", label: `已發佈 (${counts.published})` },
              { id: "DRAFT", label: `草稿 (${counts.draft})` },
              { id: "PHYSICAL", label: `📍 含實體展 (${counts.physical})` },
            ] as const
          ).map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1C1917] text-[#FAF9F6] border-[#1C1917]"
                    : "bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#1C1917] hover:text-[#1C1917]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="搜尋策展標題、策展人、展館或編號..."
          className="w-full md:w-72 rounded-full border border-[#E7E5E4] bg-white px-4 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1C1917] focus:outline-none"
        />
      </div>

      {/* 策展文案卡片列表 */}
      {filteredExhibitions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E7E5E4] bg-white p-14 text-center space-y-3">
          <p className="font-serif-gallery text-lg font-semibold text-[#1C1917]">
            尚無符合條件的策展專題
          </p>
          <p className="text-xs text-[#57534E]">
            點擊右上方「＋ 新增策展專題與文案」即可撰寫新特展、上傳 R2 封面並即時預覽前台效果。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {filteredExhibitions.map((exh) => {
            const showPhysical = hasDisplayablePhysicalInfo(exh);
            const isToggling = togglingId === exh.exhibition_id;
            const isDeleting = deletingId === exh.exhibition_id;

            return (
              <article
                key={exh.exhibition_id}
                className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden shadow-xs hover:border-[#D6D3D1] transition-colors"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* 封面縮圖 */}
                  <div className="lg:col-span-4 relative aspect-[16/10] lg:aspect-auto bg-[#F5F3EE]">
                    {exh.cover_image_url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={exh.cover_image_url}
                        alt={exh.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      {exh.is_published ? (
                        <span className="rounded-full bg-emerald-800/90 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                          ● 已發佈 PUBLISHED
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-700/90 px-2.5 py-0.5 text-[10px] font-semibold text-amber-50 backdrop-blur-sm">
                          ○ 草稿 DRAFT
                        </span>
                      )}
                      {showPhysical ? (
                        <span className="rounded-[4px] bg-[#9A3412]/95 px-2 py-0.5 text-[10px] font-medium text-white">
                          📍 實體展同步
                        </span>
                      ) : (
                        <span className="rounded-[4px] bg-[#1C1917]/85 px-2 py-0.5 text-[10px] font-medium text-[#FAF9F6]">
                          線上特展
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 文案資訊與快捷操作 */}
                  <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-[#78716C]">
                          {exh.exhibition_id} · 策展：{exh.curator_name ?? "墨境策展團隊"}
                        </span>
                        <span className="rounded-full bg-[#FAF9F6] border border-[#E7E5E4] px-2.5 py-0.5 text-[#57534E]">
                          關聯 {exh.artworkCount} 件精選作品
                        </span>
                      </div>

                      <div>
                        <h2 className="font-serif-gallery text-lg sm:text-xl font-semibold text-[#1C1917]">
                          {exh.title}
                        </h2>
                        {exh.subtitle && (
                          <p className="text-xs text-[#9A3412] font-medium mt-0.5">
                            {exh.subtitle}
                          </p>
                        )}
                      </div>

                      {exh.description && (
                        <p className="text-xs text-[#57534E] leading-relaxed line-clamp-2">
                          {exh.description}
                        </p>
                      )}

                      {showPhysical && (
                        <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-[11px] text-[#57534E] flex flex-wrap gap-x-3 gap-y-1">
                          {exh.venue_name && (
                            <span className="font-semibold text-[#1C1917]">
                              📍 {exh.venue_name}
                            </span>
                          )}
                          {exh.venue_address && <span>{exh.venue_address}</span>}
                          {(exh.start_date || exh.end_date) && (
                            <span className="font-mono text-[#9A3412]">
                              {exh.start_date ? formatDateZh(exh.start_date) : "即日起"} –{" "}
                              {exh.end_date ? formatDateZh(exh.end_date) : "常設"}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 操作按鈕列 */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E7E5E4]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => void handleQuickTogglePublish(exh)}
                          className={`rounded-full px-4 py-1.5 text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                            exh.is_published
                              ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                              : "border-emerald-700 bg-emerald-800 text-white hover:bg-emerald-900"
                          }`}
                        >
                          {isToggling
                            ? "切換中..."
                            : exh.is_published
                            ? "下架轉草稿"
                            : "✓ 發佈上架"}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditDrawer(exh)}
                          className="rounded-full bg-[#1C1917] px-4 py-1.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#9A3412] transition-colors cursor-pointer"
                        >
                          編輯文案
                        </button>

                        <button
                          type="button"
                          onClick={() => openPreviewFromExhibition(exh)}
                          className="rounded-full border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-1.5 text-xs font-medium text-[#1C1917] hover:border-[#9A3412] hover:text-[#9A3412] transition-colors cursor-pointer"
                        >
                          👁️ 預覽前台呈現
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {exh.is_published && (
                          <a
                            href={storefrontUrl(`/exhibitions/${exh.exhibition_id}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-medium text-[#57534E] hover:text-[#9A3412] underline underline-offset-4 px-1"
                          >
                            前台實頁 ↗
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDelete(exh)}
                          className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                        >
                          {isDeleting ? "刪除中..." : "刪除"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ===================================================== */}
      {/* 右側滑出：新增／編輯策展文案抽屜 */}
      {/* ===================================================== */}
      <div
        aria-hidden="true"
        onClick={() => setDrawerOpen(false)}
        className={`fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[1px] transition-opacity duration-300 ${
          drawerOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        role="dialog"
        aria-label="新增或編輯策展專題文案"
        aria-hidden={!drawerOpen}
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-2xl bg-[#FAF9F6] border-l border-[#E7E5E4] shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          drawerOpen
            ? "translate-x-0 pointer-events-auto"
            : "translate-x-full pointer-events-none"
        }`}
      >
        <div className="bg-[#1C1917] text-[#FAF9F6] px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-amber-400">
              {form.editingId
                ? `EDIT EXHIBITION · ${form.editingId}`
                : "NEW CURATED EXHIBITION"}
            </p>
            <h2 className="font-serif-gallery text-lg font-semibold mt-0.5">
              {form.editingId ? "編輯策展專題與導讀文案" : "新增策展專題與文案"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-full border border-stone-700 px-3 py-1 text-xs text-stone-200 hover:bg-white/10 cursor-pointer"
          >
            關閉 ✕
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSave(e)}
          className="flex-1 overflow-y-auto p-6 space-y-6 text-xs"
        >
          {/* 1. 主視覺封面圖上傳（Cloudflare R2: exhibitions/covers） */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[#1C1917] text-sm">
                一、主視覺封面圖（上傳至 R2 `exhibitions/covers`）
              </p>
              <span className="text-[11px] text-[#78716C]">建議比例 16:10</span>
            </div>

            <input
              ref={coverFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleCoverFileUpload(file);
                e.target.value = "";
              }}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) void handleCoverFileUpload(file);
              }}
              className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#F5F3EE] group"
            >
              {form.coverImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={form.coverImageUrl}
                  alt="策展封面預覽"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-[#78716C]">
                  拖曳圖片至此處上傳
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-3.5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => coverFileInputRef.current?.click()}
                  className="rounded-full bg-white px-4 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#9A3412] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {uploadingCover
                    ? "上傳至 R2 中..."
                    : "📤 拖曳或點擊上傳封面圖 (R2)"}
                </button>
                <div className="flex flex-wrap gap-1.5">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          coverImageUrl: preset.url,
                        }))
                      }
                      className="rounded-full bg-black/55 border border-white/30 px-2.5 py-1 text-[10px] text-white hover:bg-[#9A3412] transition-colors cursor-pointer"
                    >
                      預設：{preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {coverUploadHint && (
              <p className="text-[11px] text-[#9A3412] font-medium">
                {coverUploadHint}
              </p>
            )}

            <input
              type="url"
              value={form.coverImageUrl}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))
              }
              placeholder="或貼上外部圖片網址 https://..."
              className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 font-mono text-[11px] text-[#1C1917] focus:border-[#1C1917] focus:bg-white focus:outline-none"
            />
          </div>

          {/* 2. 結構化策展文案欄位 */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-4">
            <p className="font-semibold text-[#1C1917] text-sm border-b border-[#E7E5E4] pb-2.5">
              二、結構化策展文案與發佈狀態
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="cms-title"
                  className="block font-medium text-[#1C1917]"
                >
                  策展標題 *
                </label>
                <input
                  id="cms-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="例如：冬日山嵐與宣紙光影 — 2026 東亞當代水墨特展"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cms-subtitle"
                  className="block font-medium text-[#1C1917]"
                >
                  副標題（選填）
                </label>
                <input
                  id="cms-subtitle"
                  type="text"
                  value={form.subtitle}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, subtitle: e.target.value }))
                  }
                  placeholder="例如：從東方留白探索當代居家空間美學"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cms-curator"
                  className="block font-medium text-[#1C1917]"
                >
                  策展人／執筆團隊
                </label>
                <input
                  id="cms-curator"
                  type="text"
                  value={form.curatorName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, curatorName: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="cms-description"
                    className="block font-medium text-[#1C1917]"
                  >
                    策展人導讀長文（支援多段落換行）
                  </label>
                  <span className="text-[11px] text-[#78716C] font-mono">
                    {form.description.length} 字 · {paragraphCount} 段
                  </span>
                </div>
                <textarea
                  id="cms-description"
                  rows={6}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder={
                    "第一段：闡述本次特展的策展脈絡與空間美學觀點...\n\n第二段：介紹參展藝術家之媒材特色與必看亮點..."
                  }
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                />
              </div>

              {/* 上下架狀態選擇 */}
              <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                <span className="font-medium text-[#1C1917]">發佈狀態：</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="cms-publish-status"
                    checked={!form.isPublished}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, isPublished: false }))
                    }
                    className="accent-[#9A3412]"
                  />
                  <span>草稿 (DRAFT · 暫不上架前台)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="cms-publish-status"
                    checked={form.isPublished}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, isPublished: true }))
                    }
                    className="accent-[#9A3412]"
                  />
                  <span className="font-semibold text-emerald-800">
                    已發佈 (PUBLISHED · 立即顯示於前台)
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* 3. 關聯精選作品 ID（輸入與勾選雙向同步） */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#1C1917] text-sm">
                三、關聯精選作品（已選 {form.artworkIds.length} 件）
              </p>
              <span className="text-[11px] text-[#78716C]">
                可輸入編號或直接勾選館藏
              </span>
            </div>

            <input
              type="text"
              value={manualIdsInput}
              onChange={(e) => handleManualIdsChange(e.target.value)}
              placeholder="輸入作品編號以逗號分隔，例如：ART-2026-00001, ART-2026-00002"
              className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 font-mono text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-2.5">
              {artworkOptions.map((aw) => {
                const checked = form.artworkIds.includes(aw.artwork_id);
                return (
                  <label
                    key={aw.artwork_id}
                    className={`flex items-center gap-2.5 rounded-lg border p-2 cursor-pointer transition-colors ${
                      checked
                        ? "border-[#9A3412] bg-white text-[#1C1917]"
                        : "border-transparent hover:bg-white/70 text-[#57534E]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleArtworkId(aw.artwork_id)}
                      className="accent-[#9A3412] shrink-0"
                    />
                    {aw.primary_image_url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={aw.primary_image_url}
                        alt={aw.title}
                        className="h-8 w-8 rounded object-cover shrink-0"
                      />
                    )}
                    <span className="min-w-0 truncate">
                      <span className="block font-mono text-[10px] text-[#78716C]">
                        {aw.artwork_id}
                      </span>
                      <span className="block text-xs font-medium truncate">
                        {aw.title}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 4. 虛實整合實體展訊（非必填開關） */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden">
            <div className="px-5 py-4 bg-[#FAF9F6] flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-[#1C1917] text-sm">
                  📍 虛實整合實體展訊（非必填 / Optional）
                </p>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  關閉即為純線上策展；開啟後填入展場名稱、實體地址與展期，前台會自動顯示實體展館資訊卡。
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.hasPhysical}
                aria-label="虛實整合實體展訊開關"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    hasPhysical: !prev.hasPhysical,
                  }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  form.hasPhysical ? "bg-[#9A3412]" : "bg-[#D6D3D1]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    form.hasPhysical ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {form.hasPhysical && (
              <div className="p-5 border-t border-[#E7E5E4] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cms-venue-name"
                    className="block font-medium text-[#1C1917]"
                  >
                    展場名稱
                  </label>
                  <input
                    id="cms-venue-name"
                    type="text"
                    value={form.venueName}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        venueName: e.target.value,
                      }))
                    }
                    placeholder="例如：墨境當代藝廊・松菸空間"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cms-venue-address"
                    className="block font-medium text-[#1C1917]"
                  >
                    實體展覽地址
                  </label>
                  <input
                    id="cms-venue-address"
                    type="text"
                    value={form.venueAddress}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        venueAddress: e.target.value,
                      }))
                    }
                    placeholder="例如：台北市信義區光復南路 133 號 2 樓"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cms-start-date"
                    className="block font-medium text-[#1C1917]"
                  >
                    展期開始日
                  </label>
                  <input
                    id="cms-start-date"
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cms-end-date"
                    className="block font-medium text-[#1C1917]"
                  >
                    展期結束日
                  </label>
                  <input
                    id="cms-end-date"
                    type="date"
                    value={form.endDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cms-opening-hours"
                    className="block font-medium text-[#1C1917]"
                  >
                    開放時間
                  </label>
                  <input
                    id="cms-opening-hours"
                    type="text"
                    value={form.openingHours}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        openingHours: e.target.value,
                      }))
                    }
                    placeholder="例如：週二至週日 11:00–19:00（週一休館）"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cms-admission"
                    className="block font-medium text-[#1C1917]"
                  >
                    入場方式與展覽補充說明
                  </label>
                  <input
                    id="cms-admission"
                    type="text"
                    value={form.admissionInfo}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        admissionInfo: e.target.value,
                      }))
                    }
                    placeholder="例如：免費參觀，週末提供專人策展導覽"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3.5 py-2 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 抽屜底部操作列（即時預覽＋存草稿＋儲存發佈） */}
          <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-4 bg-white border-t border-[#E7E5E4] flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setPreviewState({ ...form })}
              className="rounded-full border border-[#1C1917] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF9F6] transition-colors cursor-pointer"
            >
              👁️ 預覽前台呈現效果
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => void handleSave(e, false)}
                className="rounded-full border border-[#E7E5E4] bg-[#FAF9F6] px-4 py-2 text-xs font-medium text-[#1C1917] hover:border-[#1C1917] disabled:opacity-50 cursor-pointer"
              >
                儲存為草稿
              </button>
              <button
                type="submit"
                disabled={submitting}
                onClick={(e) => void handleSave(e, true)}
                className="rounded-full bg-[#9A3412] px-6 py-2 text-xs font-medium text-white hover:bg-[#7C2D12] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? "儲存同步中..."
                  : form.editingId
                  ? "更新並發佈上架"
                  : "立即發佈上架"}
              </button>
            </div>
          </div>
        </form>
      </aside>

      {/* ===================================================== */}
      {/* 前台呈現即時預覽彈窗 (Storefront Live Preview Modal) */}
      {/* ===================================================== */}
      {previewState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="前台呈現效果預覽"
          className="fixed inset-0 z-[60] bg-[#1C1917]/65 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setPreviewState(null)}
        >
          <div
            className="w-full max-w-5xl rounded-2xl border border-[#E7E5E4] bg-[#FAF9F6] shadow-2xl overflow-hidden my-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1C1917] text-[#FAF9F6] px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="rounded-full bg-[#9A3412] px-2.5 py-0.5 text-[10px] font-semibold">
                  LIVE PREVIEW
                </span>
                <span className="font-medium">
                  前台策展專題呈現效果預覽（墨境畫廊亞洲當代美術館版型）
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewState(null)}
                className="rounded-full border border-stone-600 px-3 py-1 text-xs text-stone-200 hover:bg-white/10 cursor-pointer"
              >
                關閉預覽 ✕
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-8">
              {/* 模擬前台主視覺雙欄策展卡片 */}
              <section className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden shadow-xs">
                <div className="grid grid-cols-1 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-7 relative aspect-[16/10] bg-[#F5F3EE]">
                    {previewState.coverImageUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={previewState.coverImageUrl}
                        alt={previewState.title || "策展封面預覽"}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute top-4 left-4">
                      {previewState.hasPhysical ? (
                        <span className="inline-flex items-center rounded-[4px] bg-[#9A3412] px-3 py-1 text-xs font-medium tracking-wider text-[#FAF9F6] shadow-sm">
                          📍 實體展同步展出
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-[4px] bg-[#1C1917]/85 px-3 py-1 text-xs font-medium tracking-wider text-[#FAF9F6]">
                          線上特展
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A3412] font-medium">
                        {previewState.curatorName || "墨境畫廊策展團隊"}
                      </p>
                      <h3 className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-snug">
                        {previewState.title || "（尚未填寫策展標題）"}
                      </h3>
                      {previewState.subtitle && (
                        <p className="text-sm text-[#57534E] font-medium">
                          {previewState.subtitle}
                        </p>
                      )}
                      {previewState.description && (
                        <div className="space-y-2.5 text-xs sm:text-sm text-[#57534E] leading-relaxed pt-3 border-t border-[#E7E5E4]">
                          {previewState.description
                            .split(/\n+/)
                            .filter((p) => p.trim().length > 0)
                            .map((para, idx) => (
                              <p key={idx}>{para}</p>
                            ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-[#E7E5E4] text-xs text-[#78716C]">
                      <span>共精選 {previewState.artworkIds.length} 件參展作品</span>
                      <span className="font-mono">
                        {previewState.editingId ?? "EXH-2026-NEW"}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* 模擬前台實體展館資訊卡 */}
              {previewState.hasPhysical &&
                (previewState.venueName ||
                  previewState.venueAddress ||
                  previewState.startDate ||
                  previewState.endDate ||
                  previewState.openingHours ||
                  previewState.admissionInfo) && (
                  <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5E4] pb-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A3412] font-semibold">
                          EXHIBITION VENUE &amp; HOURS
                        </p>
                        <h4 className="font-serif-gallery text-xl font-semibold text-[#1C1917] mt-0.5">
                          實體展覽資訊（現場同步展出）
                        </h4>
                      </div>
                      {buildGoogleMapsUrl(
                        previewState.venueName,
                        previewState.venueAddress
                      ) && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FAF9F6]">
                          🗺️ 開啟 Google Maps 導航
                        </span>
                      )}
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
                      {previewState.venueName && (
                        <div>
                          <dt className="text-[11px] text-[#78716C]">展館名稱</dt>
                          <dd className="text-sm font-semibold text-[#1C1917] mt-1">
                            {previewState.venueName}
                          </dd>
                        </div>
                      )}
                      {previewState.venueAddress && (
                        <div>
                          <dt className="text-[11px] text-[#78716C]">實體地址</dt>
                          <dd className="text-sm text-[#1C1917] mt-1">
                            {previewState.venueAddress}
                          </dd>
                        </div>
                      )}
                      {(previewState.startDate || previewState.endDate) && (
                        <div>
                          <dt className="text-[11px] text-[#78716C]">實體展期</dt>
                          <dd className="font-mono text-sm font-medium text-[#9A3412] mt-1">
                            {previewState.startDate || "即日起"} –{" "}
                            {previewState.endDate || "常設"}
                          </dd>
                        </div>
                      )}
                      {(previewState.openingHours ||
                        previewState.admissionInfo) && (
                        <div>
                          <dt className="text-[11px] text-[#78716C]">
                            開放時間與補充說明
                          </dt>
                          <dd className="text-xs text-[#1C1917] mt-1 space-y-0.5">
                            {previewState.openingHours && (
                              <p>{previewState.openingHours}</p>
                            )}
                            {previewState.admissionInfo && (
                              <p className="text-[#57534E]">
                                {previewState.admissionInfo}
                              </p>
                            )}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </section>
                )}

              {/* 模擬前台關聯精選作品預覽 */}
              {previewState.artworkIds.length > 0 && (
                <section className="space-y-4">
                  <h4 className="font-serif-gallery text-lg font-semibold text-[#1C1917]">
                    本檔精選參展作品預覽（{previewState.artworkIds.length} 件）
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {previewState.artworkIds.map((id) => {
                      const aw = artworkMap.get(id);
                      if (!aw) return null;
                      return (
                        <div
                          key={id}
                          className="rounded-xl border border-[#E7E5E4] bg-white overflow-hidden"
                        >
                          <div className="aspect-[4/3] bg-stone-100">
                            {aw.primary_image_url && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={aw.primary_image_url}
                                alt={aw.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div className="p-3 space-y-0.5">
                            <p className="font-serif-gallery text-xs font-semibold text-[#1C1917] truncate">
                              {aw.title}
                            </p>
                            <p className="text-[11px] text-[#57534E] truncate">
                              {aw.artist?.display_name ?? "原創藝術家"}
                            </p>
                            <p className="text-[11px] font-semibold text-[#9A3412] pt-0.5">
                              {formatNTD(aw.activeListing?.price)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
