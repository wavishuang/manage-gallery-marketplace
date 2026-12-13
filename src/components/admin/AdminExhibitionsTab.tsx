"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { storefrontUrl } from "@/lib/storefront-url";
import {
  hasDisplayablePhysicalInfo,
  type ExhibitionDTO,
} from "@/lib/exhibition-helpers";
import { formatDateZh, type ArtworkDTO } from "@/types/artwork";

interface AdminExhibitionsTabProps {
  initialExhibitions: ExhibitionDTO[];
  artworkOptions: ArtworkDTO[];
  onNotify: (tone: "success" | "warning" | "error", text: string) => void;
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

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function AdminExhibitionsTab({
  initialExhibitions,
  artworkOptions,
  onNotify,
}: AdminExhibitionsTabProps) {
  const router = useRouter();
  const [exhibitions, setExhibitions] =
    useState<ExhibitionDTO[]>(initialExhibitions);

  // 編輯目標（null 代表新增策展）
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [curatorName, setCuratorName] = useState("墨白朱青 ARTINTO策展團隊");
  const [description, setDescription] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState(COVER_PRESETS[0].url);
  const [selectedArtworkIds, setSelectedArtworkIds] = useState<string[]>([
    "ART-2026-00001",
    "ART-2026-00002",
  ]);

  // 非必填實體展覽資訊折疊開關（預設關閉）
  const [hasPhysical, setHasPhysical] = useState(false);
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [admissionInfo, setAdmissionInfo] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setCuratorName("墨白朱青 ARTINTO策展團隊");
    setDescription("");
    setCoverImageUrl(COVER_PRESETS[0].url);
    setSelectedArtworkIds(["ART-2026-00001", "ART-2026-00002"]);
    setHasPhysical(false);
    setVenueName("");
    setVenueAddress("");
    setStartDate("");
    setEndDate("");
    setOpeningHours("");
    setAdmissionInfo("");
  };

  const loadForEdit = (exh: ExhibitionDTO) => {
    setEditingId(exh.exhibition_id);
    setTitle(exh.title);
    setSubtitle(exh.subtitle ?? "");
    setCuratorName(exh.curator_name ?? "墨白朱青 ARTINTO策展團隊");
    setDescription(exh.description ?? "");
    setCoverImageUrl(exh.cover_image_url ?? COVER_PRESETS[0].url);
    setSelectedArtworkIds(exh.artworkIds);
    setHasPhysical(exh.has_physical_exhibition);
    setVenueName(exh.venue_name ?? "");
    setVenueAddress(exh.venue_address ?? "");
    setStartDate(toDateInputValue(exh.start_date));
    setEndDate(toDateInputValue(exh.end_date));
    setOpeningHours(exh.opening_hours ?? "");
    setAdmissionInfo(exh.admission_info ?? "");
  };

  const toggleArtworkSelection = (id: string) => {
    setSelectedArtworkIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        curatorName: curatorName.trim(),
        description: description.trim(),
        coverImageUrl: coverImageUrl.trim(),
        artworkIds: selectedArtworkIds,
        hasPhysicalExhibition: hasPhysical,
        venueName: hasPhysical ? venueName.trim() : "",
        venueAddress: hasPhysical ? venueAddress.trim() : "",
        startDate: hasPhysical ? startDate : "",
        endDate: hasPhysical ? endDate : "",
        openingHours: hasPhysical ? openingHours.trim() : "",
        admissionInfo: hasPhysical ? admissionInfo.trim() : "",
      };

      const url = editingId
        ? `/api/admin/exhibitions/${encodeURIComponent(editingId)}`
        : "/api/admin/exhibitions";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        message?: string;
        error?: string;
        exhibition?: ExhibitionDTO;
      };

      if (!res.ok || !data.exhibition) {
        onNotify("error", data.error ?? "儲存精選策展失敗");
      } else {
        if (editingId) {
          setExhibitions((prev) =>
            prev.map((item) =>
              item.exhibition_id === editingId ? data.exhibition! : item
            )
          );
        } else {
          setExhibitions((prev) => [data.exhibition!, ...prev]);
        }
        onNotify("success", data.message ?? "已發佈精選策展！");
        resetForm();
        router.refresh();
      }
    } catch {
      onNotify("error", "網路連線異常，請稍後再試。");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (exhibitionId: string) => {
    if (deletingId) return;
    setDeletingId(exhibitionId);
    try {
      const res = await fetch(
        `/api/admin/exhibitions/${encodeURIComponent(exhibitionId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setExhibitions((prev) =>
          prev.filter((e) => e.exhibition_id !== exhibitionId)
        );
        if (editingId === exhibitionId) resetForm();
        onNotify("warning", `已移除策展 ${exhibitionId}`);
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-8">
      {/* 新增／編輯精選策展表單 */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#DDDAD3] bg-white p-6 sm:p-7 space-y-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DDDAD3]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C63D2F] font-medium">
              CURATED EXHIBITIONS MANAGER
            </p>
            <h2 className="font-serif-gallery text-xl font-semibold text-[#0B3D36] mt-0.5">
              {editingId
                ? `編輯精選策展 (${editingId})`
                : "新增精選策展（支援純線上或虛實整合實體展）"}
            </h2>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-[#DDDAD3] px-4 py-1.5 text-xs text-[#5C6360] hover:text-[#0B3D36] cursor-pointer"
            >
              取消編輯，改為新增
            </button>
          )}
        </div>

        {/* 核心策展資訊 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="exh-title"
              className="block font-medium text-[#0B3D36]"
            >
              策展標題 *
            </label>
            <input
              id="exh-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：冬日墨韻 — 當代紙本與油畫線上特展"
              className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2.5 text-xs text-[#0B3D36] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="exh-subtitle"
              className="block font-medium text-[#0B3D36]"
            >
              策展副標題（選填）
            </label>
            <input
              id="exh-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="例如：探索亞洲空間留白與自然光影"
              className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2.5 text-xs text-[#0B3D36] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="exh-curator"
              className="block font-medium text-[#0B3D36]"
            >
              策展人／策展團隊
            </label>
            <input
              id="exh-curator"
              type="text"
              value={curatorName}
              onChange={(e) => setCuratorName(e.target.value)}
              className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2.5 text-xs text-[#0B3D36] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="exh-desc"
              className="block font-medium text-[#0B3D36]"
            >
              策展論述（選填）
            </label>
            <textarea
              id="exh-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="介紹本次策展的空間主題、精選藝術家脈絡與亮點..."
              className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3 text-xs text-[#0B3D36] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="exh-cover"
              className="block font-medium text-[#0B3D36]"
            >
              主視覺圖片網址（可套用快速預設）
            </label>
            <input
              id="exh-cover"
              type="url"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs font-mono text-[#0B3D36]"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {COVER_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setCoverImageUrl(preset.url)}
                  className="rounded-full border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-1 text-[11px] text-[#5C6360] hover:border-[#0B3D36] hover:text-[#0B3D36] cursor-pointer"
                >
                  套用：{preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 關聯參展作品勾選 */}
        <div className="space-y-2 text-xs">
          <p className="font-medium text-[#0B3D36]">
            選擇參展作品（已選 {selectedArtworkIds.length} 件）
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3">
            {artworkOptions.map((aw) => {
              const checked = selectedArtworkIds.includes(aw.artwork_id);
              return (
                <label
                  key={aw.artwork_id}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                    checked
                      ? "border-[#C63D2F] bg-white text-[#0B3D36]"
                      : "border-transparent hover:bg-white/60 text-[#5C6360]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleArtworkSelection(aw.artwork_id)}
                    className="accent-[#C63D2F]"
                  />
                  <span className="truncate">
                    <span className="font-mono text-[10px] text-[#5C6360] mr-1">
                      {aw.artwork_id}
                    </span>
                    {aw.title}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* ===================================================== */}
        {/* 可折疊選填區塊：📍 附加實體展覽資訊（非必填 / Optional） */}
        {/* ===================================================== */}
        <div className="rounded-2xl border border-[#DDDAD3] bg-[#F7F5EF] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold text-[#0B3D36]">
                📍 附加實體展覽資訊（非必填 / Optional）
              </p>
              <p className="text-[11px] text-[#5C6360]">
                預設為關閉，不填寫即可直接發佈為「線上特展」；開啟後所有實體欄位皆為選填，前台會自動顯示展館資訊卡與 Google Maps 導航。
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={hasPhysical}
              aria-label="附加實體展覽資訊開關"
              onClick={() => setHasPhysical((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                hasPhysical ? "bg-[#C63D2F]" : "bg-[#DDDAD3]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  hasPhysical ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {hasPhysical && (
            <div className="px-5 pb-5 pt-4 border-t border-[#DDDAD3] bg-white grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label
                  htmlFor="exh-venue-name"
                  className="block font-medium text-[#0B3D36]"
                >
                  展館或畫廊名稱（選填）
                </label>
                <input
                  id="exh-venue-name"
                  type="text"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="例如：墨白朱青當代藝廊・松菸一館"
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exh-venue-address"
                  className="block font-medium text-[#0B3D36]"
                >
                  實體展覽地址（選填）
                </label>
                <input
                  id="exh-venue-address"
                  type="text"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="例如：台北市信義區光復南路 133 號 2 樓"
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exh-start-date"
                  className="block font-medium text-[#0B3D36]"
                >
                  實體展期開始日（選填）
                </label>
                <input
                  id="exh-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exh-end-date"
                  className="block font-medium text-[#0B3D36]"
                >
                  實體展期結束日（選填）
                </label>
                <input
                  id="exh-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exh-opening-hours"
                  className="block font-medium text-[#0B3D36]"
                >
                  開放時間（選填）
                </label>
                <input
                  id="exh-opening-hours"
                  type="text"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  placeholder="例如：週二至週日 11:00–19:00（週一休館）"
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exh-admission"
                  className="block font-medium text-[#0B3D36]"
                >
                  入場資訊／展覽補充說明（選填）
                </label>
                <input
                  id="exh-admission"
                  type="text"
                  value={admissionInfo}
                  onChange={(e) => setAdmissionInfo(e.target.value)}
                  placeholder="例如：免費參觀 / 預約專人導覽"
                  className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#C63D2F] px-7 py-3 text-xs font-medium text-white hover:bg-[#A83226] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? "儲存發佈中..."
              : editingId
              ? "儲存策展變更"
              : hasPhysical
              ? "發佈虛實整合策展"
              : "發佈純線上策展"}
          </button>
        </div>
      </form>

      {/* 已建立策展清單 */}
      <div className="rounded-2xl border border-[#DDDAD3] bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDDAD3] flex items-center justify-between">
          <h3 className="font-serif-gallery text-lg font-semibold text-[#0B3D36]">
            現有精選策展清單（共 {exhibitions.length} 檔）
          </h3>
          <a
            href={storefrontUrl("/exhibitions")}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#C63D2F] hover:underline"
          >
            檢視前台策展總覽 (/exhibitions) ↗
          </a>
        </div>

        <div className="divide-y divide-[#DDDAD3]">
          {exhibitions.map((exh) => {
            const showPhysical = hasDisplayablePhysicalInfo(exh);
            return (
              <div
                key={exh.exhibition_id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F7F5EF]/60"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-mono text-[#5C6360]">
                      {exh.exhibition_id}
                    </span>
                    {showPhysical ? (
                      <span className="rounded-[4px] bg-[#C63D2F] px-2 py-0.5 text-[10px] font-medium text-white">
                        📍 實體展同步展出
                      </span>
                    ) : (
                      <span className="rounded-[4px] bg-[#0B3D36] px-2 py-0.5 text-[10px] font-medium text-[#F7F5EF]">
                        線上特展
                      </span>
                    )}
                    <span className="text-[#5C6360]">
                      參展 {exh.artworkCount} 件作品
                    </span>
                  </div>

                  <p className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                    {exh.title}
                  </p>

                  {showPhysical && (
                    <p className="text-xs text-[#5C6360]">
                      {[
                        exh.venue_name,
                        exh.venue_address,
                        exh.start_date || exh.end_date
                          ? `${exh.start_date ? formatDateZh(exh.start_date) : "即日起"} – ${
                              exh.end_date ? formatDateZh(exh.end_date) : "常設"
                            }`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={storefrontUrl(`/exhibitions/${exh.exhibition_id}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[#DDDAD3] bg-white px-3.5 py-1.5 text-xs text-[#0B3D36] hover:border-[#0B3D36]"
                  >
                    檢視前台頁 ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => loadForEdit(exh)}
                    className="rounded-full border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-1.5 text-xs text-[#0B3D36] hover:border-[#C63D2F] hover:text-[#C63D2F] cursor-pointer"
                  >
                    編輯
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === exh.exhibition_id}
                    onClick={() => handleDelete(exh.exhibition_id)}
                    className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                  >
                    刪除
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
