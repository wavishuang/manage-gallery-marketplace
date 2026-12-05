"use client";

import { useMemo, useState } from "react";
import {
  STAFF_PERMISSION_OPTIONS,
  type AdminUserDTO,
  type AccountStatusValue,
  type KycStatusValue,
  type UserRoleValue,
  type UsersOverviewData,
} from "@/lib/users";

type MainTab = "pending_kyc" | "sellers" | "staff";
type SellerSubFilter = "SELLERS" | "ARTIST" | "GALLERY" | "COLLECTOR" | "ALL_NON_STAFF";

interface Props {
  initialData: UsersOverviewData;
}

const ROLE_META: Record<
  UserRoleValue,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  ARTIST: {
    label: "認證藝術家 (Artist)",
    shortLabel: "藝術家",
    badgeClass: "bg-[#9A3412]/10 text-[#9A3412] border-[#9A3412]/25",
  },
  GALLERY: {
    label: "簽約畫廊 (Gallery)",
    shortLabel: "簽約畫廊",
    badgeClass: "bg-stone-900 text-[#FAF9F6] border-stone-900",
  },
  COLLECTOR: {
    label: "二級轉售藏家 (Collector)",
    shortLabel: "藏家賣家",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-200",
  },
  BUYER: {
    label: "一般買家／藏家 (Buyer)",
    shortLabel: "一般買家",
    badgeClass: "bg-stone-100 text-stone-700 border-stone-200",
  },
  ADMIN: {
    label: "超級管理員 (Admin)",
    shortLabel: "超級管理員",
    badgeClass: "bg-[#9A3412] text-[#FAF9F6] border-[#9A3412]",
  },
  CURATOR: {
    label: "內部策展人 (Curator)",
    shortLabel: "策展人",
    badgeClass: "bg-indigo-50 text-indigo-900 border-indigo-200",
  },
  REVIEWER: {
    label: "風控審核專員 (Reviewer)",
    shortLabel: "審核專員",
    badgeClass: "bg-teal-50 text-teal-900 border-teal-200",
  },
};

const KYC_META: Record<KycStatusValue, { label: string; badgeClass: string }> = {
  VERIFIED: {
    label: "● 已認證 VERIFIED",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  PENDING: {
    label: "◐ 待審核 PENDING",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
  },
  REJECTED: {
    label: "✕ 已駁回 REJECTED",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  SUSPENDED: {
    label: "⊘ 已凍結 SUSPENDED",
    badgeClass: "bg-stone-200 text-stone-800 border-stone-300",
  },
  UNVERIFIED: {
    label: "○ 未申請 UNVERIFIED",
    badgeClass: "bg-stone-100 text-stone-600 border-stone-200",
  },
};

const COMMISSION_PRESETS = [
  {
    label: "特邀藝術家 15%（前 6 個月）",
    percent: "15",
    note: "特邀藝術家前 6 個月優惠抽成 15%（原系統一級 30%）",
  },
  {
    label: "策略簽約畫廊 20%",
    percent: "20",
    note: "年度簽約合作畫廊專案優惠費率 20%",
  },
  {
    label: "公益／新銳扶持 10%",
    percent: "10",
    note: "新銳創作者扶植計畫優惠費率 10%",
  },
] as const;

const ROLE_DEFAULT_PERMISSIONS: Record<"ADMIN" | "CURATOR" | "REVIEWER", string[]> = {
  ADMIN: [
    "REVIEW_ARTWORKS",
    "MANAGE_EXHIBITIONS",
    "RECONCILE_ORDERS",
    "MANAGE_USERS",
    "MANAGE_RENTALS",
  ],
  CURATOR: ["MANAGE_EXHIBITIONS", "REVIEW_ARTWORKS"],
  REVIEWER: ["REVIEW_ARTWORKS", "RECONCILE_ORDERS", "MANAGE_RENTALS"],
};

function isStaff(role: UserRoleValue): boolean {
  return role === "ADMIN" || role === "CURATOR" || role === "REVIEWER";
}

function isSeller(role: UserRoleValue): boolean {
  return role === "ARTIST" || role === "GALLERY" || role === "COLLECTOR";
}

function formatNTD(amount: number): string {
  return `NT$ ${Math.round(amount).toLocaleString("en-US")}`;
}

function formatDateZh(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const tw = new Date(d.getTime() + 8 * 60 * 60 * 1000);
  const y = tw.getUTCFullYear();
  const m = String(tw.getUTCMonth() + 1).padStart(2, "0");
  const day = String(tw.getUTCDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const tw = new Date(d.getTime() + 8 * 60 * 60 * 1000);
  const y = tw.getUTCFullYear();
  const m = String(tw.getUTCMonth() + 1).padStart(2, "0");
  const day = String(tw.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getPermissionLabel(code: string): string {
  return (
    STAFF_PERMISSION_OPTIONS.find((opt) => opt.code === code)?.label ?? code
  );
}

export function UsersManagementClient({ initialData }: Props) {
  const [users, setUsers] = useState<AdminUserDTO[]>(initialData.users);
  const [kpis, setKpis] = useState(initialData.kpis);
  const [schemaSyncRequired, setSchemaSyncRequired] = useState(
    initialData.schemaSyncRequired
  );

  // 篩選與分頁狀態
  const [activeTab, setActiveTab] = useState<MainTab>(
    initialData.kpis.pendingKycCount > 0 ? "pending_kyc" : "sellers"
  );
  const [sellerSubFilter, setSellerSubFilter] =
    useState<SellerSubFilter>("SELLERS");
  const [kycFilter, setKycFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // 全域訊息與忙碌狀態
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // 右側詳情抽屜狀態
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [showCommissionEditor, setShowCommissionEditor] = useState(false);
  const [kycNoteDraft, setKycNoteDraft] = useState("");
  const [commissionPercentDraft, setCommissionPercentDraft] = useState("");
  const [commissionNoteDraft, setCommissionNoteDraft] = useState("");
  const [commissionValidUntilDraft, setCommissionValidUntilDraft] = useState("");
  const [suspensionReasonDraft, setSuspensionReasonDraft] = useState("");
  const [staffRoleDraft, setStaffRoleDraft] = useState<UserRoleValue>("CURATOR");
  const [staffPermsDraft, setStaffPermsDraft] = useState<string[]>([]);

  // 新增後台人員彈窗狀態
  const [addStaffModalOpen, setAddStaffModalOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPhone, setNewStaffPhone] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<
    "CURATOR" | "REVIEWER" | "ADMIN"
  >("CURATOR");
  const [newStaffPerms, setNewStaffPerms] = useState<string[]>(
    ROLE_DEFAULT_PERMISSIONS.CURATOR
  );
  const [creatingStaff, setCreatingStaff] = useState(false);

  const selectedUser = useMemo(
    () => users.find((u) => u.userId === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const openUserDrawer = (user: AdminUserDTO) => {
    setSelectedUserId(user.userId);
    setShowCommissionEditor(false);
    setKycNoteDraft(user.kycNote ?? "");
    setCommissionPercentDraft(
      user.customCommissionRate !== null
        ? String(Math.round(user.customCommissionRate * 1000) / 10)
        : "15"
    );
    setCommissionNoteDraft(user.commissionNote ?? "");
    setCommissionValidUntilDraft(toDateInput(user.commissionValidUntil));
    setSuspensionReasonDraft(user.suspensionReason ?? "");
    setStaffRoleDraft(user.role);
    setStaffPermsDraft(user.staffPermissions);
  };

  const refreshFromServer = async () => {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      users: AdminUserDTO[];
      kpis: UsersOverviewData["kpis"];
      schemaSyncRequired?: boolean;
    };
    setUsers(data.users);
    setKpis(data.kpis);
    if (typeof data.schemaSyncRequired === "boolean") {
      setSchemaSyncRequired(data.schemaSyncRequired);
    }
  };

  const patchUser = async (
    userId: string,
    payload: Record<string, unknown>,
    closeCommissionAfter = false
  ) => {
    setBusyId(userId);
    setToast(null);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(userId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as {
        user?: AdminUserDTO;
        kpis?: UsersOverviewData["kpis"];
        schemaSyncRequired?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "更新失敗");
      }
      if (data.user) {
        setUsers((prev) =>
          prev.map((u) => (u.userId === userId ? data.user! : u))
        );
        if (selectedUserId === userId) {
          setKycNoteDraft(data.user.kycNote ?? "");
          setCommissionNoteDraft(data.user.commissionNote ?? "");
          setCommissionValidUntilDraft(
            toDateInput(data.user.commissionValidUntil)
          );
          setSuspensionReasonDraft(data.user.suspensionReason ?? "");
          setStaffRoleDraft(data.user.role);
          setStaffPermsDraft(data.user.staffPermissions);
        }
      } else {
        await refreshFromServer();
      }
      if (data.kpis) setKpis(data.kpis);
      if (typeof data.schemaSyncRequired === "boolean") {
        setSchemaSyncRequired(data.schemaSyncRequired);
      }
      if (closeCommissionAfter) setShowCommissionEditor(false);
      setToast({
        type: "success",
        text: data.message ?? "人員狀態已更新。",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof Error ? err.message : "操作失敗，請稍後再試。",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteStaff = async (user: AdminUserDTO) => {
    const confirmed = window.confirm(
      `確定要移除內部團隊帳號「${user.displayName}」（${user.email}）嗎？`
    );
    if (!confirmed) return;
    setBusyId(user.userId);
    setToast(null);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(user.userId)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as {
        kpis?: UsersOverviewData["kpis"];
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "移除失敗");
      }
      setUsers((prev) => prev.filter((u) => u.userId !== user.userId));
      if (data.kpis) setKpis(data.kpis);
      if (selectedUserId === user.userId) setSelectedUserId(null);
      setToast({ type: "success", text: data.message ?? "已移除人員帳號。" });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof Error ? err.message : "移除失敗",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStaff(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: newStaffName.trim(),
          email: newStaffEmail.trim(),
          phone: newStaffPhone.trim() || undefined,
          role: newStaffRole,
          staffPermissions: newStaffPerms,
        }),
      });
      const data = (await res.json()) as {
        user?: AdminUserDTO;
        kpis?: UsersOverviewData["kpis"];
        schemaSyncRequired?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "新增後台人員失敗");
      }
      await refreshFromServer();
      setAddStaffModalOpen(false);
      setNewStaffName("");
      setNewStaffEmail("");
      setNewStaffPhone("");
      setNewStaffRole("CURATOR");
      setNewStaffPerms(ROLE_DEFAULT_PERMISSIONS.CURATOR);
      setActiveTab("staff");
      setToast({
        type: "success",
        text: data.message ?? "已新增後台團隊人員。",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof Error ? err.message : "建立帳號失敗",
      });
    } finally {
      setCreatingStaff(false);
    }
  };

  // 計算各分頁過濾後名單
  const pendingKycUsers = useMemo(
    () =>
      users.filter((u) => !isStaff(u.role) && u.kycStatus === "PENDING"),
    [users]
  );

  const staffUsers = useMemo(
    () => users.filter((u) => isStaff(u.role)),
    [users]
  );

  const sellerCountAll = useMemo(
    () => users.filter((u) => isSeller(u.role)).length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    let list: AdminUserDTO[] = [];
    if (activeTab === "pending_kyc") {
      list = pendingKycUsers;
    } else if (activeTab === "staff") {
      list = staffUsers;
    } else {
      list = users.filter((u) => !isStaff(u.role));
      if (sellerSubFilter === "SELLERS") {
        list = list.filter((u) => isSeller(u.role));
      } else if (sellerSubFilter !== "ALL_NON_STAFF") {
        list = list.filter((u) => u.role === sellerSubFilter);
      }
      if (kycFilter !== "ALL") {
        list = list.filter((u) => u.kycStatus === kycFilter);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.userId.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone && u.phone.toLowerCase().includes(q)) ||
          (u.location && u.location.toLowerCase().includes(q))
      );
    }
    return list;
  }, [
    activeTab,
    pendingKycUsers,
    staffUsers,
    users,
    sellerSubFilter,
    kycFilter,
    searchQuery,
  ]);

  const handleSaveCommission = async () => {
    if (!selectedUser) return;
    const numeric = Number(commissionPercentDraft);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 50) {
      setToast({
        type: "error",
        text: "請輸入 0% 至 50% 之間的專屬佣金比例。",
      });
      return;
    }
    await patchUser(
      selectedUser.userId,
      {
        customCommissionRate: Math.round(numeric * 100) / 10000,
        commissionNote:
          commissionNoteDraft.trim() ||
          `特邀專屬抽成費率 ${numeric.toFixed(1)}%`,
        commissionValidUntil: commissionValidUntilDraft.trim() || null,
      },
      true
    );
  };

  const handleResetCommission = async () => {
    if (!selectedUser) return;
    await patchUser(
      selectedUser.userId,
      {
        customCommissionRate: null,
        commissionNote: null,
        commissionValidUntil: null,
      },
      true
    );
  };

  const togglePermission = (
    list: string[],
    setter: (next: string[]) => void,
    code: string
  ) => {
    if (list.includes(code)) {
      setter(list.filter((c) => c !== code));
    } else {
      setter([...list, code]);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] pb-20">
      {/* 頁首區 */}
      <section className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#9A3412]/10 border border-[#9A3412]/20 px-3 py-0.5 text-[11px] font-semibold tracking-wider text-[#9A3412]">
                USERS &amp; PERMISSIONS GOVERNANCE
              </span>
              <span className="text-xs text-[#78716C]">
                實名 KYC 認證 · 特邀專屬費率 · 團隊角色授權
              </span>
            </div>
            <h1 className="font-serif-gallery text-2xl sm:text-3xl font-semibold tracking-wide text-[#1C1917]">
              人員管理與權限控管中心
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] max-w-2xl leading-relaxed">
              集中管理平台藝術家、簽約畫廊、二級轉售藏家與內部策展／審核團隊。即時核准實名認證並同步作品上架徽章、設定特邀賣家優惠佣金比例，或處置異常停權帳號。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewStaffRole("CURATOR");
                setNewStaffPerms(ROLE_DEFAULT_PERMISSIONS.CURATOR);
                setAddStaffModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#9A3412] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] shadow-xs hover:bg-[#7C2D12] transition-colors cursor-pointer"
            >
              <span>＋ 新增後台人員</span>
            </button>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Schema 尚未同步提示（溫和提醒，不影響即時操作與 KYC 寫入 Listings） */}
        {schemaSyncRequired && (
          <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="leading-relaxed">
              <span className="font-semibold">資料庫同步提醒：</span>
              共用資料庫尚未建立 <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">Users</code> 資料表。目前正以真實 <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">Listings</code>／<code className="font-mono bg-amber-100 px-1 py-0.5 rounded">Artists_Directory</code>／<code className="font-mono bg-amber-100 px-1 py-0.5 rounded">Orders</code> 即時彙整模式運行（KYC 審核仍會即時寫入 <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">Listings</code>）；請至前台主專案 <code className="font-mono">art-gallery-marketplace</code> 同步 <code className="font-mono">schema.prisma</code> 並執行 <code className="font-mono font-semibold">npx prisma db push</code> 以啟用永久儲存。
            </p>
          </div>
        )}

        {/* 操作回饋 Toast */}
        {toast && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* 1. 頂部 4 張統計 KPI 卡片 */}
        <section
          aria-label="人員與認證關鍵指標"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 sm:p-5 space-y-1.5 shadow-2xs">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-medium">
              總註冊人數
            </p>
            <p className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {kpis.totalUsers}
            </p>
            <p className="text-[11px] text-[#57534E]">
              賣家 {sellerCountAll} 位 · 內部團隊 {kpis.staffCount} 位
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("pending_kyc")}
            className="text-left rounded-2xl border border-[#E7E5E4] bg-white p-4 sm:p-5 space-y-1.5 shadow-2xs hover:border-[#9A3412]/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9A3412] font-semibold">
                待審核 KYC 賣家
              </p>
              {kpis.pendingKycCount > 0 && (
                <span className="h-2 w-2 rounded-full bg-[#9A3412]" />
              )}
            </div>
            <p className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#9A3412]">
              {kpis.pendingKycCount}
            </p>
            <p className="text-[11px] text-[#57534E]">
              點擊立即前往實名證件審核佇列
            </p>
          </button>

          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 sm:p-5 space-y-1.5 shadow-2xs">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-medium">
              已認證藝術家／畫廊
            </p>
            <p className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-emerald-800">
              {kpis.verifiedArtistsAndGalleries}
            </p>
            <p className="text-[11px] text-[#57534E]">
              具備原創直售與收款撥付資格
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 sm:p-5 space-y-1.5 shadow-2xs">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-medium">
              特邀優惠費率人數
            </p>
            <p className="font-serif-gallery text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {kpis.customCommissionCount}
            </p>
            <p className="text-[11px] text-[#57534E]">
              系統標準：一級 30%／二級 15%
            </p>
          </div>
        </section>

        {/* 2. 多頁籤切換與搜尋篩選列 */}
        <section className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden shadow-2xs">
          <div className="border-b border-[#E7E5E4] px-4 sm:px-6 pt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* 三大主頁籤 */}
            <div
              role="tablist"
              aria-label="人員管理分類頁籤"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3 lg:pb-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "pending_kyc"}
                onClick={() => setActiveTab("pending_kyc")}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === "pending_kyc"
                    ? "border-[#9A3412] text-[#9A3412]"
                    : "border-transparent text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <span>待審核 KYC 申請</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    pendingKycUsers.length > 0
                      ? "bg-[#9A3412] text-white"
                      : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {pendingKycUsers.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "sellers"}
                onClick={() => setActiveTab("sellers")}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === "sellers"
                    ? "border-[#9A3412] text-[#9A3412]"
                    : "border-transparent text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <span>全部賣家（藝術家／畫廊／藏家）</span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                  {sellerCountAll}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "staff"}
                onClick={() => setActiveTab("staff")}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === "staff"
                    ? "border-[#9A3412] text-[#9A3412]"
                    : "border-transparent text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <span>平台管理員／策展團隊</span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                  {staffUsers.length}
                </span>
              </button>
            </div>

            {/* 搜尋輸入框 */}
            <div className="pb-3 lg:pb-2.5 w-full lg:w-72">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋姓名、帳號 ID、Email 或地區..."
                className="w-full rounded-full border border-[#E7E5E4] bg-[#FAF9F6] px-4 py-1.5 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#9A3412] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* 賣家子篩選列 */}
          {activeTab === "sellers" && (
            <div className="border-b border-[#E7E5E4] bg-[#FAF9F6]/70 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "SELLERS", label: "全部賣家" },
                    { key: "ARTIST", label: "藝術家" },
                    { key: "GALLERY", label: "簽約畫廊" },
                    { key: "COLLECTOR", label: "藏家賣家" },
                    { key: "ALL_NON_STAFF", label: "含一般買家" },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setSellerSubFilter(pill.key)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      sellerSubFilter === pill.key
                        ? "bg-[#1C1917] text-[#FAF9F6]"
                        : "bg-white border border-[#E7E5E4] text-[#57534E] hover:border-[#1C1917]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="kyc-filter-select" className="text-[#78716C]">
                  KYC 狀態：
                </label>
                <select
                  id="kyc-filter-select"
                  value={kycFilter}
                  onChange={(e) => setKycFilter(e.target.value)}
                  className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                >
                  <option value="ALL">全部狀態</option>
                  <option value="VERIFIED">已認證 (VERIFIED)</option>
                  <option value="PENDING">待審核 (PENDING)</option>
                  <option value="REJECTED">已駁回 (REJECTED)</option>
                  <option value="UNVERIFIED">未申請 (UNVERIFIED)</option>
                </select>
              </div>
            </div>
          )}

          {/* 3. 人員清單表格（桌面）＋ 響應式卡片（行動） */}
          {filteredUsers.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <p className="font-serif-gallery text-base font-medium text-[#1C1917]">
                {activeTab === "pending_kyc"
                  ? "目前沒有待審核的 KYC 實名申請"
                  : "找不到符合篩選條件的人員帳號"}
              </p>
              <p className="text-xs text-[#78716C]">
                {activeTab === "pending_kyc"
                  ? "所有賣家實名資料皆已完成審核，您可切換至「全部賣家」檢視歷史紀錄或調整專屬費率。"
                  : "請嘗試清除搜尋關鍵字或切換其他身分篩選條件。"}
              </p>
            </div>
          ) : (
            <>
              {/* 桌面版表格 */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E5E4] bg-[#FAF9F6] text-[11px] uppercase tracking-wider text-[#78716C]">
                      <th className="py-3 px-5 font-medium">人員與聯絡資訊</th>
                      <th className="py-3 px-4 font-medium">角色身分</th>
                      <th className="py-3 px-4 font-medium">
                        {activeTab === "staff" ? "授權權限範圍" : "KYC 與帳號狀態"}
                      </th>
                      {activeTab !== "staff" && (
                        <>
                          <th className="py-3 px-4 font-medium">佣金費率</th>
                          <th className="py-3 px-4 font-medium text-right">
                            上架作品／累積成交
                          </th>
                        </>
                      )}
                      <th className="py-3 px-5 font-medium text-right">管理操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E5E4] text-xs">
                    {filteredUsers.map((user) => {
                      const roleInfo = ROLE_META[user.role];
                      const kycInfo = KYC_META[user.kycStatus];
                      const isBusy = busyId === user.userId;

                      return (
                        <tr
                          key={user.userId}
                          className={`hover:bg-[#FAF9F6]/80 transition-colors ${
                            user.accountStatus === "SUSPENDED"
                              ? "bg-rose-50/40"
                              : ""
                          }`}
                        >
                          <td className="py-3.5 px-5">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#1C1917]">
                                  {user.displayName}
                                </span>
                                {user.accountStatus === "SUSPENDED" && (
                                  <span className="rounded bg-rose-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                    已停權
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#78716C] font-mono">
                                {user.email} · {user.userId}
                              </p>
                              {user.location && (
                                <p className="text-[11px] text-[#78716C]">
                                  📍 {user.location}
                                </p>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${roleInfo.badgeClass}`}
                            >
                              {roleInfo.shortLabel}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            {activeTab === "staff" ? (
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {user.staffPermissions.length === 0 ? (
                                  <span className="text-[#78716C]">僅檢視權限</span>
                                ) : (
                                  user.staffPermissions.map((code) => (
                                    <span
                                      key={code}
                                      className="rounded border border-[#E7E5E4] bg-[#FAF9F6] px-2 py-0.5 text-[10px] text-[#57534E]"
                                    >
                                      {getPermissionLabel(code)}
                                    </span>
                                  ))
                                )}
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${kycInfo.badgeClass}`}
                                >
                                  {kycInfo.label}
                                </span>
                                {user.payoutBankName && (
                                  <p className="text-[10px] text-[#78716C]">
                                    收款帳戶：{user.payoutBankCode}{" "}
                                    {user.payoutAccountMask}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>

                          {activeTab !== "staff" && (
                            <>
                              <td className="py-3.5 px-4">
                                {user.customCommissionRate !== null ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center rounded-full bg-[#9A3412]/10 border border-[#9A3412]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#9A3412]">
                                      特邀{" "}
                                      {(
                                        user.customCommissionRate * 100
                                      ).toFixed(1)}
                                      %
                                    </span>
                                    {user.commissionValidUntil && (
                                      <p className="text-[10px] text-[#78716C]">
                                        至 {formatDateZh(user.commissionValidUntil)}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-[#78716C]">
                                    {user.role === "COLLECTOR"
                                      ? "系統標準 15%"
                                      : user.role === "BUYER"
                                        ? "—"
                                        : "系統標準 30%"}
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono">
                                <p className="font-semibold text-[#1C1917]">
                                  {user.artworkCount} 件作品
                                </p>
                                <p className="text-[11px] text-[#57534E]">
                                  成交 {formatNTD(user.cumulativeGmv)}
                                </p>
                              </td>
                            </>
                          )}

                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {user.kycStatus === "PENDING" &&
                                !isStaff(user.role) && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      patchUser(user.userId, {
                                        kycStatus: "VERIFIED",
                                        kycNote: "後台管理員一鍵核准實名認證",
                                      })
                                    }
                                    className="rounded-full bg-emerald-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                  >
                                    {isBusy ? "處理中..." : "✅ 核准 KYC"}
                                  </button>
                                )}
                              <button
                                type="button"
                                onClick={() => openUserDrawer(user)}
                                className="rounded-full border border-[#1C1917] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF9F6] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                詳情與操作
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 行動版卡片清單 */}
              <div className="md:hidden divide-y divide-[#E7E5E4]">
                {filteredUsers.map((user) => {
                  const roleInfo = ROLE_META[user.role];
                  const kycInfo = KYC_META[user.kycStatus];
                  const isBusy = busyId === user.userId;

                  return (
                    <article
                      key={user.userId}
                      className={`p-4 space-y-3 ${
                        user.accountStatus === "SUSPENDED"
                          ? "bg-rose-50/40"
                          : "bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm text-[#1C1917] truncate">
                            {user.displayName}
                          </h3>
                          <p className="text-[11px] font-mono text-[#78716C] truncate">
                            {user.email}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${roleInfo.badgeClass}`}
                        >
                          {roleInfo.shortLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isStaff(user.role) && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${kycInfo.badgeClass}`}
                          >
                            {kycInfo.label}
                          </span>
                        )}
                        {user.accountStatus === "SUSPENDED" && (
                          <span className="rounded-full bg-rose-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                            帳號已停權
                          </span>
                        )}
                        {user.customCommissionRate !== null && (
                          <span className="rounded-full bg-[#9A3412]/10 border border-[#9A3412]/25 px-2 py-0.5 text-[10px] font-semibold text-[#9A3412]">
                            特邀費率 {(user.customCommissionRate * 100).toFixed(1)}%
                          </span>
                        )}
                      </div>

                      {!isStaff(user.role) ? (
                        <div className="flex items-center justify-between text-xs text-[#57534E] bg-[#FAF9F6] rounded-xl px-3 py-2">
                          <span>上架作品：{user.artworkCount} 件</span>
                          <span className="font-mono font-medium text-[#1C1917]">
                            成交 {formatNTD(user.cumulativeGmv)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {user.staffPermissions.map((code) => (
                            <span
                              key={code}
                              className="rounded border border-[#E7E5E4] bg-[#FAF9F6] px-2 py-0.5 text-[10px] text-[#57534E]"
                            >
                              {getPermissionLabel(code)}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        {user.kycStatus === "PENDING" && !isStaff(user.role) && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              patchUser(user.userId, {
                                kycStatus: "VERIFIED",
                                kycNote: "後台管理員一鍵核准實名認證",
                              })
                            }
                            className="flex-1 rounded-full bg-emerald-700 py-2 text-xs font-medium text-white cursor-pointer"
                          >
                            ✅ 核准 KYC
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openUserDrawer(user)}
                          className="flex-1 rounded-full border border-[#1C1917] py-2 text-xs font-medium text-[#1C1917] cursor-pointer"
                        >
                          檢視詳情與操作
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* ============================================================= */}
      {/* 右側滑出式：人員詳情與權限操作抽屜 (User Detail & Action Drawer) */}
      {/* ============================================================= */}
      {selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="人員詳情與操作抽屜"
          className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/50 backdrop-blur-[1px]"
          onClick={() => setSelectedUserId(null)}
        >
          <div
            className="relative h-full w-full max-w-xl bg-[#FAF9F6] shadow-2xl border-l border-[#E7E5E4] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 抽屜頂部標題列 */}
            <div className="bg-[#1C1917] text-[#FAF9F6] px-5 py-4 flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                      ROLE_META[selectedUser.role].badgeClass
                    }`}
                  >
                    {ROLE_META[selectedUser.role].label}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      selectedUser.accountStatus === "SUSPENDED"
                        ? "bg-rose-600 text-white"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {selectedUser.accountStatus === "SUSPENDED"
                      ? "⊘ 已停權 SUSPENDED"
                      : "● 正常啟用 ACTIVE"}
                  </span>
                </div>
                <h2 className="font-serif-gallery text-lg font-semibold truncate">
                  {selectedUser.displayName}
                </h2>
                <p className="text-[11px] font-mono text-stone-400 truncate">
                  {selectedUser.userId} · {selectedUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="rounded-full border border-stone-600 px-3 py-1 text-xs text-stone-200 hover:bg-white/10 cursor-pointer shrink-0"
              >
                關閉 ✕
              </button>
            </div>

            {/* 抽屜主體滾動區 */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* 快速一鍵操作列 */}
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                  管理員快速操作
                </p>
                <div className="flex flex-wrap gap-2">
                  {!isStaff(selectedUser.role) && (
                    <>
                      <button
                        type="button"
                        disabled={
                          busyId === selectedUser.userId ||
                          selectedUser.kycStatus === "VERIFIED"
                        }
                        onClick={() =>
                          patchUser(selectedUser.userId, {
                            kycStatus: "VERIFIED",
                            kycNote:
                              kycNoteDraft.trim() || "實名證件與收款帳戶覆核通過",
                            payoutAccountVerified: true,
                          })
                        }
                        className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-45 cursor-pointer"
                      >
                        ✅ 核准 KYC 認證
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setShowCommissionEditor((prev) => !prev)
                        }
                        className="rounded-full border border-[#9A3412] bg-[#9A3412]/10 px-4 py-2 text-xs font-medium text-[#9A3412] hover:bg-[#9A3412] hover:text-white transition-colors cursor-pointer"
                      >
                        ⚙️ 設定專屬佣金費率
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={busyId === selectedUser.userId}
                    onClick={() => {
                      const nextStatus: AccountStatusValue =
                        selectedUser.accountStatus === "SUSPENDED"
                          ? "ACTIVE"
                          : "SUSPENDED";
                      patchUser(selectedUser.userId, {
                        accountStatus: nextStatus,
                        suspensionReason:
                          nextStatus === "SUSPENDED"
                            ? suspensionReasonDraft.trim() ||
                              "管理員風控審查暫時停權"
                            : null,
                      });
                    }}
                    className={`rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-45 ${
                      selectedUser.accountStatus === "SUSPENDED"
                        ? "bg-[#1C1917] text-[#FAF9F6] hover:bg-stone-800"
                        : "border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-700 hover:text-white"
                    }`}
                  >
                    {selectedUser.accountStatus === "SUSPENDED"
                      ? "🔓 恢復帳號正常使用"
                      : "🚫 停權帳號"}
                  </button>
                </div>
              </div>

              {/* 專屬佣金費率設定面板 */}
              {!isStaff(selectedUser.role) &&
                (showCommissionEditor ||
                  selectedUser.customCommissionRate !== null) && (
                  <div className="rounded-2xl border border-[#9A3412]/30 bg-white p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-sm text-[#1C1917]">
                          ⚙️ 特邀藝術家／畫廊專屬佣金費率
                        </h3>
                        <p className="text-[11px] text-[#78716C] mt-0.5">
                          系統預設費率：一級直售 30% ／ 二級轉售 15%
                        </p>
                      </div>
                      {selectedUser.customCommissionRate !== null && (
                        <span className="rounded-full bg-[#9A3412] px-3 py-1 text-[11px] font-semibold text-white">
                          目前套用{" "}
                          {(selectedUser.customCommissionRate * 100).toFixed(1)}%
                        </span>
                      )}
                    </div>

                    {showCommissionEditor && (
                      <div className="space-y-3 pt-2 border-t border-[#E7E5E4]">
                        <div className="flex flex-wrap gap-1.5">
                          {COMMISSION_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setCommissionPercentDraft(preset.percent);
                                setCommissionNoteDraft(preset.note);
                              }}
                              className="rounded-full border border-[#E7E5E4] bg-[#FAF9F6] px-2.5 py-1 text-[11px] text-[#57534E] hover:border-[#9A3412] hover:text-[#9A3412] cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label
                              htmlFor="commission-rate-input"
                              className="block font-medium text-[#1C1917]"
                            >
                              專屬抽成比例（%）
                            </label>
                            <input
                              id="commission-rate-input"
                              type="number"
                              min={0}
                              max={50}
                              step={0.5}
                              value={commissionPercentDraft}
                              onChange={(e) =>
                                setCommissionPercentDraft(e.target.value)
                              }
                              className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2 font-mono text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor="commission-until-input"
                              className="block font-medium text-[#1C1917]"
                            >
                              優惠到期日（選填）
                            </label>
                            <input
                              id="commission-until-input"
                              type="date"
                              value={commissionValidUntilDraft}
                              onChange={(e) =>
                                setCommissionValidUntilDraft(e.target.value)
                              }
                              className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="commission-note-input"
                            className="block font-medium text-[#1C1917]"
                          >
                            費率備註說明
                          </label>
                          <input
                            id="commission-note-input"
                            type="text"
                            value={commissionNoteDraft}
                            onChange={(e) =>
                              setCommissionNoteDraft(e.target.value)
                            }
                            placeholder="例如：特邀藝術家前 6 個月優惠費率 15%"
                            className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyId === selectedUser.userId}
                            onClick={handleSaveCommission}
                            className="rounded-full bg-[#9A3412] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C2D12] disabled:opacity-50 cursor-pointer"
                          >
                            儲存專屬費率
                          </button>
                          {selectedUser.customCommissionRate !== null && (
                            <button
                              type="button"
                              disabled={busyId === selectedUser.userId}
                              onClick={handleResetCommission}
                              className="rounded-full border border-[#E7E5E4] bg-white px-3.5 py-2 text-xs font-medium text-[#57534E] hover:border-[#1C1917] cursor-pointer"
                            >
                              恢復系統標準費率
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {!showCommissionEditor && selectedUser.commissionNote && (
                      <p className="text-[11px] text-[#57534E]">
                        備註：{selectedUser.commissionNote}
                        {selectedUser.commissionValidUntil
                          ? `（有效至 ${formatDateZh(
                              selectedUser.commissionValidUntil
                            )}）`
                          : ""}
                      </p>
                    )}
                  </div>
                )}

              {/* KYC 實名資料與收款帳戶卡（非內部團隊） */}
              {!isStaff(selectedUser.role) && (
                <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E7E5E4] pb-2.5">
                    <h3 className="font-semibold text-sm text-[#1C1917]">
                      實名認證（KYC）與收款帳戶狀態
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        KYC_META[selectedUser.kycStatus].badgeClass
                      }`}
                    >
                      {KYC_META[selectedUser.kycStatus].label}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-[11px] text-[#78716C]">聯絡電話／地區</dt>
                      <dd className="font-medium text-[#1C1917] mt-0.5">
                        {selectedUser.phone || "未提供"}{" "}
                        {selectedUser.location ? `· ${selectedUser.location}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#78716C]">實名證件參考號</dt>
                      <dd className="font-mono text-[#1C1917] mt-0.5">
                        {selectedUser.kycDocumentRef || "尚未上傳實名證件"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#78716C]">綁定收款銀行</dt>
                      <dd className="font-medium text-[#1C1917] mt-0.5">
                        {selectedUser.payoutBankName
                          ? `${selectedUser.payoutBankCode ?? ""} ${selectedUser.payoutBankName}`
                          : "尚未綁定收款帳戶"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#78716C]">
                        收款帳號與驗證狀態
                      </dt>
                      <dd className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono text-[#1C1917]">
                          {selectedUser.payoutAccountMask || "—"}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            selectedUser.payoutAccountVerified
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {selectedUser.payoutAccountVerified
                            ? "已核對"
                            : "待驗證"}
                        </span>
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-1.5 pt-2 border-t border-[#E7E5E4]">
                    <label
                      htmlFor="kyc-review-note"
                      className="block text-[11px] font-medium text-[#57534E]"
                    >
                      KYC 審核備註／駁回補件原因
                    </label>
                    <input
                      id="kyc-review-note"
                      type="text"
                      value={kycNoteDraft}
                      onChange={(e) => setKycNoteDraft(e.target.value)}
                      placeholder="例如：證件影像清晰、帳戶戶名相符；或請補傳存摺封面"
                      className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === selectedUser.userId}
                        onClick={() =>
                          patchUser(selectedUser.userId, {
                            kycStatus: "VERIFIED",
                            kycNote:
                              kycNoteDraft.trim() || "實名證件與收款帳戶核准通過",
                            payoutAccountVerified: true,
                          })
                        }
                        className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                      >
                        核准通過 (VERIFIED)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === selectedUser.userId}
                        onClick={() =>
                          patchUser(selectedUser.userId, {
                            kycStatus: "REJECTED",
                            kycNote:
                              kycNoteDraft.trim() || "實名資料不完整，請重新補件",
                            payoutAccountVerified: false,
                          })
                        }
                        className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-[11px] font-medium text-rose-800 hover:bg-rose-700 hover:text-white disabled:opacity-50 cursor-pointer"
                      >
                        駁回申請 (REJECTED)
                      </button>
                      {selectedUser.kycStatus !== "PENDING" && (
                        <button
                          type="button"
                          disabled={busyId === selectedUser.userId}
                          onClick={() =>
                            patchUser(selectedUser.userId, {
                              kycStatus: "PENDING",
                              kycNote: kycNoteDraft.trim() || "退回待審核狀態重新檢核",
                            })
                          }
                          className="rounded-full border border-[#E7E5E4] bg-white px-3 py-1.5 text-[11px] text-[#57534E] hover:border-[#1C1917] cursor-pointer"
                        >
                          重設為待審核
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 內部團隊角色與細粒度權限管理（僅限 Staff） */}
              {isStaff(selectedUser.role) && (
                <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-[#1C1917] border-b border-[#E7E5E4] pb-2.5">
                    內部團隊角色與模組權限控管
                  </h3>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="staff-role-select"
                      className="block font-medium text-[#1C1917]"
                    >
                      後台角色階層
                    </label>
                    <select
                      id="staff-role-select"
                      value={staffRoleDraft}
                      onChange={(e) => {
                        const nextR = e.target.value as
                          | "ADMIN"
                          | "CURATOR"
                          | "REVIEWER";
                        setStaffRoleDraft(nextR);
                        setStaffPermsDraft(ROLE_DEFAULT_PERMISSIONS[nextR]);
                      }}
                      className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                    >
                      <option value="ADMIN">超級管理員 (ADMIN)</option>
                      <option value="CURATOR">內部策展人 (CURATOR)</option>
                      <option value="REVIEWER">風控審核專員 (REVIEWER)</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <p className="font-medium text-[#1C1917]">細粒度操作權限</p>
                    <div className="space-y-2">
                      {STAFF_PERMISSION_OPTIONS.map((opt) => {
                        const checked = staffPermsDraft.includes(opt.code);
                        return (
                          <label
                            key={opt.code}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                              checked
                                ? "border-[#9A3412]/40 bg-[#9A3412]/5"
                                : "border-[#E7E5E4] bg-[#FAF9F6]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                togglePermission(
                                  staffPermsDraft,
                                  setStaffPermsDraft,
                                  opt.code
                                )
                              }
                              className="mt-0.5 accent-[#9A3412]"
                            />
                            <div>
                              <p className="font-medium text-[#1C1917]">
                                {opt.label}
                              </p>
                              <p className="text-[11px] text-[#78716C]">
                                {opt.desc}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E5E4]">
                    <button
                      type="button"
                      disabled={busyId === selectedUser.userId}
                      onClick={() =>
                        patchUser(selectedUser.userId, {
                          role: staffRoleDraft,
                          staffPermissions: staffPermsDraft,
                        })
                      }
                      className="rounded-full bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#9A3412] disabled:opacity-50 cursor-pointer"
                    >
                      儲存角色與權限
                    </button>

                    {selectedUser.userId !== "staff-admin-01" && (
                      <button
                        type="button"
                        disabled={busyId === selectedUser.userId}
                        onClick={() => handleDeleteStaff(selectedUser)}
                        className="rounded-full border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        移除團隊帳號
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 停權風控理由欄位 */}
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 space-y-2.5">
                <label
                  htmlFor="suspension-reason-input"
                  className="block font-semibold text-xs text-[#1C1917]"
                >
                  帳號風控備註／停權原因
                </label>
                <input
                  id="suspension-reason-input"
                  type="text"
                  value={suspensionReasonDraft}
                  onChange={(e) => setSuspensionReasonDraft(e.target.value)}
                  placeholder="若需停權此帳號，可先填寫原因（例如：重複申報異常匯款／作品真偽爭議）"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1917] focus:border-[#9A3412] focus:bg-white focus:outline-none"
                />
              </div>

              {/* 歷史上架作品與交易紀錄（非內部團隊） */}
              {!isStaff(selectedUser.role) && (
                <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-2.5">
                    <h3 className="font-semibold text-sm text-[#1C1917]">
                      歷史上架作品與交易紀錄
                    </h3>
                    <span className="font-mono text-[11px] text-[#9A3412] font-semibold">
                      累積成交 {formatNTD(selectedUser.cumulativeGmv)}
                    </span>
                  </div>

                  {/* 上架作品清單 */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-[#78716C]">
                      上架作品紀錄（{selectedUser.listings.length} 筆）
                    </p>
                    {selectedUser.listings.length === 0 ? (
                      <p className="text-[11px] text-[#A8A29E] italic">
                        尚無作品上架紀錄
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedUser.listings.slice(0, 6).map((lst) => (
                          <div
                            key={lst.listingId}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="h-10 w-10 rounded-lg bg-stone-200 overflow-hidden shrink-0">
                                {lst.artworkImage && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={lst.artworkImage}
                                    alt={lst.artworkTitle}
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-[#1C1917] truncate">
                                  {lst.artworkTitle}
                                </p>
                                <p className="text-[10px] font-mono text-[#78716C]">
                                  {lst.artworkId} · {lst.status}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono font-semibold text-[#1C1917] shrink-0">
                              {formatNTD(lst.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 訂單交易清單 */}
                  <div className="space-y-2 pt-2 border-t border-[#E7E5E4]">
                    <p className="text-[11px] font-medium text-[#78716C]">
                      託管交易訂單紀錄（{selectedUser.orders.length} 筆）
                    </p>
                    {selectedUser.orders.length === 0 ? (
                      <p className="text-[11px] text-[#A8A29E] italic">
                        尚無平台託管訂單紀錄
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedUser.orders.slice(0, 6).map((ord) => (
                          <div
                            key={`${ord.orderId}-${ord.roleInOrder}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#1C1917] truncate">
                                {ord.artworkTitle}
                              </p>
                              <p className="text-[10px] font-mono text-[#78716C]">
                                {ord.orderId} · {ord.status} ·{" "}
                                {formatDateZh(ord.createdAt)}
                              </p>
                            </div>
                            <span className="font-mono font-semibold text-[#9A3412] shrink-0">
                              {formatNTD(ord.totalAmount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* 新增後台人員彈窗 (Add Curator / Reviewer / Admin) */}
      {/* ================================================= */}
      {addStaffModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增後台管理與策展人員"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setAddStaffModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E7E5E4] bg-[#FAF9F6] shadow-2xl overflow-hidden my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1C1917] text-[#FAF9F6] px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-stone-400">
                  SUPER ADMIN INVITATION
                </p>
                <h2 className="font-serif-gallery text-lg font-semibold mt-0.5">
                  新增後台策展／審核團隊人員
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAddStaffModalOpen(false)}
                className="rounded-full border border-stone-600 px-3 py-1 text-xs text-stone-200 hover:bg-white/10 cursor-pointer"
              >
                關閉 ✕
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="new-staff-name"
                    className="block font-medium text-[#1C1917]"
                  >
                    人員姓名與職稱 *
                  </label>
                  <input
                    id="new-staff-name"
                    type="text"
                    required
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    placeholder="例如：許知行（專案策展人）"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3.5 py-2.5 text-xs text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="new-staff-email"
                    className="block font-medium text-[#1C1917]"
                  >
                    公司電子郵件 *
                  </label>
                  <input
                    id="new-staff-email"
                    type="email"
                    required
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    placeholder="curator.hsu@mojing-gallery.tw"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3.5 py-2.5 text-xs text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="new-staff-phone"
                    className="block font-medium text-[#1C1917]"
                  >
                    聯絡分機／手機（選填）
                  </label>
                  <input
                    id="new-staff-phone"
                    type="text"
                    value={newStaffPhone}
                    onChange={(e) => setNewStaffPhone(e.target.value)}
                    placeholder="02-2700-8810"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3.5 py-2.5 text-xs text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                  />
                </div>
              </div>

              {/* 角色選擇 */}
              <div className="space-y-1.5">
                <p className="font-medium text-[#1C1917]">指派後台角色 *</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        role: "CURATOR",
                        title: "內部策展人",
                        sub: "CURATOR",
                      },
                      {
                        role: "REVIEWER",
                        title: "審核專員",
                        sub: "REVIEWER",
                      },
                      {
                        role: "ADMIN",
                        title: "超級管理員",
                        sub: "ADMIN",
                      },
                    ] as const
                  ).map((item) => {
                    const active = newStaffRole === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => {
                          setNewStaffRole(item.role);
                          setNewStaffPerms(ROLE_DEFAULT_PERMISSIONS[item.role]);
                        }}
                        className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412]"
                            : "border-[#E7E5E4] bg-white text-[#57534E] hover:border-[#1C1917]"
                        }`}
                      >
                        <p className="font-semibold text-xs">{item.title}</p>
                        <p className="text-[10px] font-mono opacity-80">
                          {item.sub}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 細粒度權限勾選 */}
              <div className="space-y-1.5">
                <p className="font-medium text-[#1C1917]">模組操作權限設定</p>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {STAFF_PERMISSION_OPTIONS.map((opt) => {
                    const checked = newStaffPerms.includes(opt.code);
                    return (
                      <label
                        key={opt.code}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer ${
                          checked
                            ? "border-[#9A3412]/40 bg-white"
                            : "border-[#E7E5E4] bg-white/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            togglePermission(
                              newStaffPerms,
                              setNewStaffPerms,
                              opt.code
                            )
                          }
                          className="mt-0.5 accent-[#9A3412]"
                        />
                        <div>
                          <p className="font-medium text-[#1C1917]">
                            {opt.label}
                          </p>
                          <p className="text-[10px] text-[#78716C]">
                            {opt.desc}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E7E5E4]">
                <button
                  type="button"
                  onClick={() => setAddStaffModalOpen(false)}
                  className="rounded-full border border-[#E7E5E4] bg-white px-4 py-2 text-xs font-medium text-[#57534E] hover:border-[#1C1917] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={creatingStaff}
                  className="rounded-full bg-[#9A3412] px-5 py-2 text-xs font-medium text-white hover:bg-[#7C2D12] disabled:opacity-50 cursor-pointer"
                >
                  {creatingStaff ? "建立中..." : "確認新增後台人員"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
