"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTimeZh } from "@/lib/bank-info";
import type {
  AdminInquiriesOverview,
  SpaceInquiryDTO,
  SpaceInquiryStatusValue,
  SpaceInquiryTypeValue,
} from "@/lib/inquiries";

const STATUS_META: Record<
  SpaceInquiryStatusValue,
  { label: string; cls: string }
> = {
  PENDING_CONTACT: {
    label: "待聯繫",
    cls: "bg-[#C63D2F]/10 text-[#C63D2F] border-[#C63D2F]/30",
  },
  PROPOSAL_IN_PROGRESS: {
    label: "提案中",
    cls: "bg-[#2A5C6A]/10 text-[#2A5C6A] border-[#2A5C6A]/30",
  },
  CLOSED_WON: {
    label: "已成交",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  ARCHIVED: {
    label: "已歸檔",
    cls: "bg-[#E8E6E1] text-[#5C6360] border-[#DDDAD3]",
  },
};

const TYPE_META: Record<
  SpaceInquiryTypeValue,
  { label: string; cls: string }
> = {
  B2B_SPATIAL: {
    label: "B2B 空間專案",
    cls: "bg-[#2A5C6A] text-[#F7F5EF]",
  },
  ART_COMMISSION: {
    label: "藝術家風格委託",
    cls: "bg-[#0B3D36] text-[#F7F5EF]",
  },
};

export function InquiriesManagementClient({
  initialData,
}: {
  initialData: AdminInquiriesOverview;
}) {
  const router = useRouter();
  const [inquiries, setInquiries] = useState<SpaceInquiryDTO[]>(
    initialData.inquiries
  );
  const [needsDbSync] = useState(initialData.needsDbSync);
  const [typeFilter, setTypeFilter] = useState<"ALL" | SpaceInquiryTypeValue>(
    "ALL"
  );
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | SpaceInquiryStatusValue
  >("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialData.inquiries[0]?.inquiry_id ?? null
  );

  // 側邊詳情編輯狀態
  const selectedInquiry = useMemo(
    () => inquiries.find((item) => item.inquiry_id === selectedId) ?? null,
    [inquiries, selectedId]
  );

  const [draftCurator, setDraftCurator] = useState(
    selectedInquiry?.assigned_curator ?? ""
  );
  const [draftNote, setDraftNote] = useState(selectedInquiry?.admin_note ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // 新增線下專案工單彈窗
  const [createOpen, setCreateOpen] = useState(false);
  const [newType, setNewType] = useState<SpaceInquiryTypeValue>("B2B_SPATIAL");
  const [newContact, setNewContact] = useState("");
  const [newFirm, setNewFirm] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newSpaceType, setNewSpaceType] = useState("建案公設／接待大廳");
  const [newBudget, setNewBudget] = useState("NT$ 300,000 – 800,000（多件空間策展提案）");
  const [newDimensions, setNewDimensions] = useState("");
  const [newBrief, setNewBrief] = useState("");

  const handleSelectInquiry = (item: SpaceInquiryDTO) => {
    setSelectedId(item.inquiry_id);
    setDraftCurator(item.assigned_curator ?? "");
    setDraftNote(item.admin_note ?? "");
    setFeedback(null);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (typeFilter !== "ALL" && item.inquiry_type !== typeFilter) return false;
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.inquiry_id.toLowerCase().includes(q) ||
        item.contact_name.toLowerCase().includes(q) ||
        (item.firm_name ?? "").toLowerCase().includes(q) ||
        item.space_type.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }, [inquiries, typeFilter, statusFilter, query]);

  const kpis = useMemo(
    () => ({
      total: inquiries.length,
      pending: inquiries.filter((i) => i.status === "PENDING_CONTACT").length,
      inProgress: inquiries.filter((i) => i.status === "PROPOSAL_IN_PROGRESS")
        .length,
      closedWon: inquiries.filter((i) => i.status === "CLOSED_WON").length,
    }),
    [inquiries]
  );

  const handleUpdateInquiry = async (
    nextStatus?: SpaceInquiryStatusValue
  ) => {
    if (!selectedInquiry) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/inquiries/${encodeURIComponent(selectedInquiry.inquiry_id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus ?? selectedInquiry.status,
            assigned_curator: draftCurator,
            admin_note: draftNote,
          }),
        }
      );
      const data = (await res.json()) as {
        inquiry?: SpaceInquiryDTO;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.inquiry) {
        throw new Error(data.error ?? "更新工單失敗");
      }
      setInquiries((prev) =>
        prev.map((row) =>
          row.inquiry_id === data.inquiry!.inquiry_id ? data.inquiry! : row
        )
      );
      setFeedback({
        tone: "success",
        text: data.message ?? "已儲存工單進度與策展顧問備註。",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "更新失敗，請稍後再試。",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiry_type: newType,
          contact_name: newContact,
          firm_name: newFirm,
          email: newEmail,
          phone: newPhone,
          space_type: newSpaceType,
          budget_range: newBudget,
          wall_dimensions: newDimensions,
          project_brief: newBrief,
        }),
      });
      const data = (await res.json()) as {
        inquiry?: SpaceInquiryDTO;
        error?: string;
      };
      if (!res.ok || !data.inquiry) {
        throw new Error(data.error ?? "建立專案工單失敗");
      }
      setInquiries((prev) => [data.inquiry!, ...prev]);
      handleSelectInquiry(data.inquiry);
      setCreateOpen(false);
      setNewContact("");
      setNewFirm("");
      setNewEmail("");
      setNewPhone("");
      setNewDimensions("");
      setNewBrief("");
      setFeedback({
        tone: "success",
        text: `已建立空間專案工單 ${data.inquiry.inquiry_id}。`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err instanceof Error ? err.message : "建立失敗，請稍後再試。",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#1E1E20] pb-16">
      {/* 頁首區 */}
      <section className="border-b border-[#DDDAD3] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#2A5C6A] font-semibold">
              FOR TRADE · B2B SPATIAL PROJECTS &amp; ART COMMISSIONS
            </p>
            <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#0B3D36]">
              B2B 空間專案與藝術家委託管理
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6360]">
              集中處理室內設計師、建案公設與飯店之空間選畫詢價單與風格委託需求，檢視上傳平面圖／牆面照並追蹤提案成交進度。
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rounded-full bg-[#0B3D36] px-5 py-2.5 text-xs font-medium text-[#F7F5EF] hover:bg-[#C63D2F] transition-colors cursor-pointer self-start md:self-auto"
          >
            ＋ 登錄線下專案／委託單
          </button>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {needsDbSync && (
          <div className="rounded-xl border border-[#2A5C6A]/35 bg-[#2A5C6A]/10 px-4 py-3 text-xs text-[#0B3D36] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Schema 同步提醒：</strong>共用 Schema 已新增{" "}
              <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#DDDAD3]">
                Space_Inquiries
              </code>{" "}
              資料表，請於前台主專案（<code className="font-mono">art-gallery-marketplace</code>）執行{" "}
              <code className="font-mono">npx prisma db push</code> 啟用永久資料庫寫入；目前為內建專案工單預覽模式。
            </span>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
              feedback.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-[#C63D2F]/35 bg-[#C63D2F]/10 text-[#A83226]"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="cursor-pointer opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {/* 頂部 4 張工單 KPI 卡片 */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#DDDAD3] bg-white p-4 space-y-1">
            <p className="text-[11px] font-semibold tracking-wider text-[#5C6360]">
              全部專案與委託單
            </p>
            <p className="font-serif-gallery text-3xl font-semibold text-[#0B3D36] font-tabular">
              {kpis.total}
            </p>
          </div>
          <div className="rounded-2xl border border-[#C63D2F]/35 bg-white p-4 space-y-1">
            <p className="text-[11px] font-semibold tracking-wider text-[#C63D2F]">
              待聯繫處理
            </p>
            <p className="font-serif-gallery text-3xl font-semibold text-[#C63D2F] font-tabular">
              {kpis.pending}
            </p>
          </div>
          <div className="rounded-2xl border border-[#2A5C6A]/35 bg-white p-4 space-y-1">
            <p className="text-[11px] font-semibold tracking-wider text-[#2A5C6A]">
              選畫／委託提案中
            </p>
            <p className="font-serif-gallery text-3xl font-semibold text-[#2A5C6A] font-tabular">
              {kpis.inProgress}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DDDAD3] bg-white p-4 space-y-1">
            <p className="text-[11px] font-semibold tracking-wider text-emerald-800">
              已成交專案
            </p>
            <p className="font-serif-gallery text-3xl font-semibold text-emerald-800 font-tabular">
              {kpis.closedWon}
            </p>
          </div>
        </section>

        {/* 篩選與搜尋工具列 */}
        <section className="rounded-2xl border border-[#DDDAD3] bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "ALL", label: "全部類型" },
                { id: "B2B_SPATIAL", label: "B2B 空間專案" },
                { id: "ART_COMMISSION", label: "藝術家風格委託" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  typeFilter === tab.id
                    ? "bg-[#0B3D36] text-[#F7F5EF] border-[#0B3D36]"
                    : "bg-[#F7F5EF] text-[#5C6360] border-[#DDDAD3] hover:border-[#0B3D36]"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <span className="h-4 w-px bg-[#DDDAD3] mx-1 hidden sm:inline-block" />

            {(
              [
                { id: "ALL", label: "全部狀態" },
                { id: "PENDING_CONTACT", label: "待聯繫" },
                { id: "PROPOSAL_IN_PROGRESS", label: "提案中" },
                { id: "CLOSED_WON", label: "已成交" },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  statusFilter === st.id
                    ? "bg-[#2A5C6A] text-[#F7F5EF] border-[#2A5C6A]"
                    : "bg-white text-[#5C6360] border-[#DDDAD3] hover:border-[#2A5C6A]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋工單編號、設計師、公司或空間類型..."
            className="w-full lg:w-72 rounded-full border border-[#DDDAD3] bg-[#F7F5EF] px-4 py-2 text-xs text-[#1E1E20] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
          />
        </section>

        {/* 左側清單 ＋ 右側詳情審閱區 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 左側（5 cols）：工單列表 */}
          <div className="lg:col-span-5 space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DDDAD3] bg-white p-10 text-center text-xs text-[#5C6360]">
                沒有符合條件的 B2B 空間專案或委託需求單。
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = item.inquiry_id === selectedId;
                const statusInfo = STATUS_META[item.status];
                const typeInfo = TYPE_META[item.inquiry_type];
                return (
                  <button
                    key={item.inquiry_id}
                    type="button"
                    onClick={() => handleSelectInquiry(item)}
                    className={`w-full text-left rounded-2xl border p-4 space-y-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#0B3D36] bg-white ring-2 ring-[#0B3D36]/15 shadow-xs"
                        : "border-[#DDDAD3] bg-white hover:border-[#2A5C6A]/55"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#0B3D36] font-tabular">
                        {item.inquiry_id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${typeInfo.cls}`}
                        >
                          {typeInfo.label}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusInfo.cls}`}
                        >
                          {statusInfo.label}
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="font-serif-gallery text-base font-semibold text-[#0B3D36]">
                        {item.firm_name || item.contact_name}
                      </p>
                      <p className="text-xs text-[#5C6360] mt-0.5">
                        {item.contact_name} · {item.space_type}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C6360] pt-1 border-t border-[#E8E6E1]">
                      <span className="truncate font-tabular">
                        預算：{item.budget_range}
                      </span>
                      <span className="shrink-0 font-mono font-tabular">
                        {item.space_image_urls.length} 張圖
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* 右側（7 cols）：工單詳情、空間照檢視與進度處理 */}
          <div className="lg:col-span-7">
            {selectedInquiry ? (
              <div className="rounded-2xl border border-[#DDDAD3] bg-white overflow-hidden">
                <div className="border-b border-[#DDDAD3] bg-[#F7F5EF]/70 px-6 py-5 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0B3D36] font-tabular">
                        {selectedInquiry.inquiry_id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                          TYPE_META[selectedInquiry.inquiry_type].cls
                        }`}
                      >
                        {TYPE_META[selectedInquiry.inquiry_type].label}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                          STATUS_META[selectedInquiry.status].cls
                        }`}
                      >
                        {STATUS_META[selectedInquiry.status].label}
                      </span>
                    </div>
                    <h2 className="font-serif-gallery text-xl font-semibold text-[#0B3D36]">
                      {selectedInquiry.firm_name || selectedInquiry.contact_name}
                    </h2>
                    <p className="text-xs text-[#5C6360] font-tabular">
                      提交時間：{formatDateTimeZh(selectedInquiry.created_at)}
                    </p>
                  </div>

                  {/* 快速切換狀態按鈕 */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: "PENDING_CONTACT", label: "待聯繫" },
                        { id: "PROPOSAL_IN_PROGRESS", label: "提案中" },
                        { id: "CLOSED_WON", label: "已成交" },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        disabled={saving}
                        onClick={() => handleUpdateInquiry(btn.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                          selectedInquiry.status === btn.id
                            ? btn.id === "PENDING_CONTACT"
                              ? "bg-[#C63D2F] text-[#F7F5EF] border-[#C63D2F]"
                              : btn.id === "PROPOSAL_IN_PROGRESS"
                                ? "bg-[#2A5C6A] text-[#F7F5EF] border-[#2A5C6A]"
                                : "bg-[#0B3D36] text-[#F7F5EF] border-[#0B3D36]"
                            : "bg-white text-[#1E1E20] border-[#DDDAD3] hover:border-[#0B3D36]"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  {/* 聯絡人與專案規格矩陣 */}
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF]/60 p-3.5">
                      <dt className="text-[11px] text-[#5C6360]">聯絡人與身分</dt>
                      <dd className="font-semibold text-[#0B3D36] mt-1">
                        {selectedInquiry.contact_name}
                        {selectedInquiry.client_role
                          ? `（${selectedInquiry.client_role}）`
                          : ""}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF]/60 p-3.5">
                      <dt className="text-[11px] text-[#5C6360]">聯絡信箱與電話</dt>
                      <dd className="font-mono text-[#1E1E20] mt-1">
                        {selectedInquiry.email}
                        {selectedInquiry.phone ? ` · ${selectedInquiry.phone}` : ""}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF]/60 p-3.5">
                      <dt className="text-[11px] text-[#5C6360]">空間類型與預算區間</dt>
                      <dd className="font-medium text-[#1E1E20] mt-1">
                        {selectedInquiry.space_type}
                        <span className="block text-[#C63D2F] font-semibold mt-0.5 font-tabular">
                          {selectedInquiry.budget_range}
                        </span>
                      </dd>
                    </div>
                    <div className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF]/60 p-3.5">
                      <dt className="text-[11px] text-[#5C6360]">牆面尺寸／件數／時程</dt>
                      <dd className="text-[#1E1E20] mt-1 font-tabular">
                        {selectedInquiry.wall_dimensions || "尚未指定尺寸"}
                        <span className="block text-[#5C6360] mt-0.5">
                          件數：{selectedInquiry.artwork_quantity || "彈性"} · 時程：
                          {selectedInquiry.target_timeline || "彈性"}
                        </span>
                      </dd>
                    </div>
                  </dl>

                  {/* 專案需求說明 */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#0B3D36]">
                      空間風格與策展需求說明
                    </p>
                    <p className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF]/60 p-4 text-xs text-[#1E1E20] leading-relaxed">
                      {selectedInquiry.project_brief || "客戶未填寫額外文字說明。"}
                    </p>
                    {selectedInquiry.reference_artwork_id && (
                      <p className="text-[11px] text-[#2A5C6A] font-mono">
                        指定參考作品編號：{selectedInquiry.reference_artwork_id}
                      </p>
                    )}
                  </div>

                  {/* 上傳之空間平面圖／牆面照片 */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-[#0B3D36]">
                      設計師／客戶上傳之空間實拍照與平面圖（
                      {selectedInquiry.space_image_urls.length} 份）
                    </p>
                    {selectedInquiry.space_image_urls.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedInquiry.space_image_urls.map((url, idx) => (
                          <a
                            key={url + idx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group block rounded-xl overflow-hidden border border-[#DDDAD3] bg-[#E8E6E1]"
                          >
                            <div className="aspect-[16/10] overflow-hidden">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt={`空間參考圖 ${idx + 1}`}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                            <div className="bg-white px-3 py-1.5 text-[11px] text-[#2A5C6A] flex items-center justify-between">
                              <span>空間參考圖 #{idx + 1}</span>
                              <span>檢視原圖 ↗</span>
                            </div>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#DDDAD3] bg-[#F7F5EF] p-5 text-center text-xs text-[#5C6360]">
                        此筆需求尚未附加空間平面圖或牆面實拍照。
                      </div>
                    )}
                  </div>

                  {/* 內部策展顧問指派與追蹤備註 */}
                  <div className="border-t border-[#DDDAD3] pt-5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="assigned-curator"
                          className="block text-xs font-medium text-[#0B3D36]"
                        >
                          指派負責策展顧問
                        </label>
                        <input
                          id="assigned-curator"
                          type="text"
                          value={draftCurator}
                          onChange={(e) => setDraftCurator(e.target.value)}
                          placeholder="例如：林策展顧問"
                          className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3.5 py-2 text-xs text-[#1E1E20] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="inquiry-admin-note"
                        className="block text-xs font-medium text-[#0B3D36]"
                      >
                        內部跟進紀錄與選畫提案備註
                      </label>
                      <textarea
                        id="inquiry-admin-note"
                        rows={3}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        placeholder="記錄現場光線、建議配置作品編號、報價單與交付時程..."
                        className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3 text-xs text-[#1E1E20] focus:border-[#0B3D36] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleUpdateInquiry()}
                        className="rounded-full bg-[#C63D2F] px-5 py-2.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#A83226] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {saving ? "儲存中..." : "儲存顧問紀錄與進度"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DDDAD3] bg-white p-12 text-center text-sm text-[#5C6360]">
                請從左側選擇一筆 B2B 空間專案或委託需求單檢視詳情。
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 登錄線下專案工單彈窗 */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3D36]/55 p-4 backdrop-blur-[1px]"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#DDDAD3] bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DDDAD3] pb-3">
              <h2 className="font-serif-gallery text-lg font-semibold text-[#0B3D36]">
                登錄線下 B2B 空間專案／委託工單
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-sm text-[#5C6360] hover:text-[#0B3D36] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateInquiry} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "B2B_SPATIAL", label: "B2B 空間專案" },
                    { id: "ART_COMMISSION", label: "藝術家風格委託" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewType(opt.id)}
                    className={`rounded-xl border py-2 font-medium cursor-pointer ${
                      newType === opt.id
                        ? "border-[#0B3D36] bg-[#0B3D36] text-[#F7F5EF]"
                        : "border-[#DDDAD3] bg-[#F7F5EF] text-[#5C6360]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="聯絡人姓名 *"
                  className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
                />
                <input
                  value={newFirm}
                  onChange={(e) => setNewFirm(e.target.value)}
                  placeholder="事務所／公司名稱"
                  className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="電子信箱 *"
                  className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
                />
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="聯絡電話"
                  className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  value={newSpaceType}
                  onChange={(e) => setNewSpaceType(e.target.value)}
                  placeholder="空間類型"
                  className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
                />
                <input
                  value={newDimensions}
                  onChange={(e) => setNewDimensions(e.target.value)}
                  placeholder="牆面尺寸（如 240 × 150 cm）"
                  className="rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
                />
              </div>

              <input
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                placeholder="預算區間"
                className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] px-3 py-2 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
              />

              <textarea
                rows={3}
                value={newBrief}
                onChange={(e) => setNewBrief(e.target.value)}
                placeholder="空間材質、光線與選畫／委託需求說明..."
                className="w-full rounded-xl border border-[#DDDAD3] bg-[#F7F5EF] p-3 focus:bg-white focus:border-[#0B3D36] focus:outline-none"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-full border border-[#DDDAD3] px-4 py-2 text-[#5C6360] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#C63D2F] px-5 py-2 font-semibold text-[#F7F5EF] hover:bg-[#A83226] cursor-pointer"
                >
                  {saving ? "建立中..." : "建立專案工單"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
