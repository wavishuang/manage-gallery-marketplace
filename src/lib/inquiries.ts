import { prisma } from "@/lib/prisma";

export type SpaceInquiryTypeValue = "B2B_SPATIAL" | "ART_COMMISSION";
export type SpaceInquiryStatusValue =
  | "PENDING_CONTACT"
  | "PROPOSAL_IN_PROGRESS"
  | "CLOSED_WON"
  | "ARCHIVED";

export interface SpaceInquiryDTO {
  inquiry_id: string;
  inquiry_type: SpaceInquiryTypeValue;
  status: SpaceInquiryStatusValue;
  contact_name: string;
  firm_name: string | null;
  client_role: string | null;
  email: string;
  phone: string | null;
  space_type: string;
  budget_range: string;
  wall_dimensions: string | null;
  artwork_quantity: string | null;
  target_timeline: string | null;
  reference_artwork_id: string | null;
  project_brief: string | null;
  space_image_urls: string[];
  admin_note: string | null;
  assigned_curator: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminInquiriesOverview {
  inquiries: SpaceInquiryDTO[];
  kpis: {
    totalCount: number;
    pendingCount: number;
    inProgressCount: number;
    closedWonCount: number;
    b2bCount: number;
    commissionCount: number;
  };
  needsDbSync: boolean;
}

// 當資料庫尚未由前台同步建立 Space_Inquiries 資料表時的內建示範工單（確保後台不中斷運作）
const FALLBACK_INQUIRIES_STORE: SpaceInquiryDTO[] = [
  {
    inquiry_id: "ARTINTO-B2B-2026-10421",
    inquiry_type: "B2B_SPATIAL",
    status: "PENDING_CONTACT",
    contact_name: "陳怡君 設計總監",
    firm_name: "森境室內建築設計事務所",
    client_role: "室內設計師 / 軟裝師",
    email: "yijun.chen@forest-arch.example",
    phone: "0928-441-208",
    space_type: "建案公設／接待大廳",
    budget_range: "NT$ 300,000 – 800,000（多件空間策展提案）",
    wall_dimensions: "寬 280 × 高 160 cm（梯廳主牆）＋ 寬 140 × 高 110 cm（閱覽區）",
    artwork_quantity: "3–5 件",
    target_timeline: "2 週內軟裝提案簡報",
    reference_artwork_id: "ART-2026-00004",
    project_brief:
      "信義區新建案一樓挑高大廳採用溫潤米灰洞石與胡桃木格柵，希望挑選沉靜青瓷與現代水墨肌理的大尺幅原作，塑造安靜內斂的歸家儀式感。",
    space_image_urls: [
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
    ],
    admin_note: "已收到平面圖與洞石材質色票，待安排策展顧問致電確認現場照度。",
    assigned_curator: "林策展顧問",
    created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    inquiry_id: "ARTINTO-COM-2026-10388",
    inquiry_type: "ART_COMMISSION",
    status: "PROPOSAL_IN_PROGRESS",
    contact_name: "林柏翰",
    firm_name: "私人收藏（大安區住宅）",
    client_role: "私人藏家／屋主",
    email: "bohan.lin@collector.example",
    phone: "0910-883-512",
    space_type: "私人住宅／客廳主牆",
    budget_range: "NT$ 100,000 – 300,000（住宅或單區軟裝）",
    wall_dimensions: "寬 160 × 高 120 cm",
    artwork_quantity: "1 件",
    target_timeline: "1 個月內提案",
    reference_artwork_id: "ART-2026-00001",
    project_brief:
      "非常喜愛林澄川老師《晨霧中的淡海》的霧氣留白與油畫厚塗筆觸，希望委託創作一件寬幅 160cm 的台灣山海晨光主題原作，融入一點青瓷與朱砂暖意。",
    space_image_urls: [
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80",
    ],
    admin_note: "已與藝術家初步確認創作檔期（約 6 週）與 30% 定金託管里程碑，準備寄送正式委託企劃書。",
    assigned_curator: "蘇資深策展人",
    created_at: new Date(Date.now() - 28 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
  },
  {
    inquiry_id: "ARTINTO-B2B-2026-10290",
    inquiry_type: "B2B_SPATIAL",
    status: "CLOSED_WON",
    contact_name: "吳哲明 採購經理",
    firm_name: "澄嵐精品行旅",
    client_role: "飯店／旅宿採購",
    email: "procurement@chenglan-hotel.example",
    phone: "02-2720-8891",
    space_type: "飯店／精品旅宿空間",
    budget_range: "NT$ 800,000 以上（建案公設／星級飯店專案）",
    wall_dimensions: "套房主牆 90 × 120 cm × 6 間＋迎賓茶席 180 × 100 cm",
    artwork_quantity: "7 件",
    target_timeline: "已完成簽約排程交付",
    reference_artwork_id: "ART-2026-00002",
    project_brief:
      "日月潭精品旅宿翻新計畫，期望導入東方墨白朱青美學，為 6 間湖景套房與迎賓茶室配置台灣當代原創畫作，並附中英雙語 COA 保證書。",
    space_image_urls: [
      "https://images.unsplash.com/photo-1616137466211-f939a420be84?auto=format&fit=crop&w=1000&q=80",
    ],
    admin_note: "已簽署 B2B 專案合約並完成 7 件原作預留，排定下週二白手套專車掛畫。",
    assigned_curator: "林策展顧問",
    created_at: new Date(Date.now() - 96 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
  },
];

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  const message = (error as { message?: string }).message ?? "";
  return (
    code === "P2021" ||
    code === "P2022" ||
    message.includes("Space_Inquiries") ||
    message.includes("does not exist")
  );
}

function buildKpis(list: SpaceInquiryDTO[]): AdminInquiriesOverview["kpis"] {
  return {
    totalCount: list.length,
    pendingCount: list.filter((i) => i.status === "PENDING_CONTACT").length,
    inProgressCount: list.filter((i) => i.status === "PROPOSAL_IN_PROGRESS")
      .length,
    closedWonCount: list.filter((i) => i.status === "CLOSED_WON").length,
    b2bCount: list.filter((i) => i.inquiry_type === "B2B_SPATIAL").length,
    commissionCount: list.filter((i) => i.inquiry_type === "ART_COMMISSION")
      .length,
  };
}

export async function getAdminInquiriesOverview(): Promise<AdminInquiriesOverview> {
  try {
    const rows = await prisma.space_Inquiries.findMany({
      orderBy: { created_at: "desc" },
    });

    const serialized: SpaceInquiryDTO[] = rows.map((row) => ({
      inquiry_id: row.inquiry_id,
      inquiry_type: row.inquiry_type as SpaceInquiryTypeValue,
      status: row.status as SpaceInquiryStatusValue,
      contact_name: row.contact_name,
      firm_name: row.firm_name,
      client_role: row.client_role,
      email: row.email,
      phone: row.phone,
      space_type: row.space_type,
      budget_range: row.budget_range,
      wall_dimensions: row.wall_dimensions,
      artwork_quantity: row.artwork_quantity,
      target_timeline: row.target_timeline,
      reference_artwork_id: row.reference_artwork_id,
      project_brief: row.project_brief,
      space_image_urls: row.space_image_urls,
      admin_note: row.admin_note,
      assigned_curator: row.assigned_curator,
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    }));

    return {
      inquiries: serialized,
      kpis: buildKpis(serialized),
      needsDbSync: false,
    };
  } catch (error) {
    if (isMissingTableError(error)) {
      return {
        inquiries: [...FALLBACK_INQUIRIES_STORE],
        kpis: buildKpis(FALLBACK_INQUIRIES_STORE),
        needsDbSync: true,
      };
    }
    throw error;
  }
}

export async function updateAdminInquiry(
  inquiryId: string,
  payload: {
    status?: SpaceInquiryStatusValue;
    admin_note?: string | null;
    assigned_curator?: string | null;
  }
): Promise<{ inquiry: SpaceInquiryDTO | null; needsDbSync: boolean }> {
  try {
    const updated = await prisma.space_Inquiries.update({
      where: { inquiry_id: inquiryId },
      data: {
        ...(payload.status ? { status: payload.status } : {}),
        ...(payload.admin_note !== undefined
          ? { admin_note: payload.admin_note }
          : {}),
        ...(payload.assigned_curator !== undefined
          ? { assigned_curator: payload.assigned_curator }
          : {}),
      },
    });

    return {
      needsDbSync: false,
      inquiry: {
        inquiry_id: updated.inquiry_id,
        inquiry_type: updated.inquiry_type as SpaceInquiryTypeValue,
        status: updated.status as SpaceInquiryStatusValue,
        contact_name: updated.contact_name,
        firm_name: updated.firm_name,
        client_role: updated.client_role,
        email: updated.email,
        phone: updated.phone,
        space_type: updated.space_type,
        budget_range: updated.budget_range,
        wall_dimensions: updated.wall_dimensions,
        artwork_quantity: updated.artwork_quantity,
        target_timeline: updated.target_timeline,
        reference_artwork_id: updated.reference_artwork_id,
        project_brief: updated.project_brief,
        space_image_urls: updated.space_image_urls,
        admin_note: updated.admin_note,
        assigned_curator: updated.assigned_curator,
        created_at: updated.created_at.toISOString(),
        updated_at: updated.updated_at.toISOString(),
      },
    };
  } catch (error) {
    if (isMissingTableError(error)) {
      const idx = FALLBACK_INQUIRIES_STORE.findIndex(
        (i) => i.inquiry_id === inquiryId
      );
      if (idx === -1) return { inquiry: null, needsDbSync: true };
      const current = FALLBACK_INQUIRIES_STORE[idx];
      const next: SpaceInquiryDTO = {
        ...current,
        status: payload.status ?? current.status,
        admin_note:
          payload.admin_note !== undefined
            ? payload.admin_note
            : current.admin_note,
        assigned_curator:
          payload.assigned_curator !== undefined
            ? payload.assigned_curator
            : current.assigned_curator,
        updated_at: new Date().toISOString(),
      };
      FALLBACK_INQUIRIES_STORE[idx] = next;
      return { inquiry: next, needsDbSync: true };
    }
    throw error;
  }
}

export async function createAdminInquiry(input: {
  inquiry_type: SpaceInquiryTypeValue;
  contact_name: string;
  firm_name?: string;
  client_role?: string;
  email: string;
  phone?: string;
  space_type: string;
  budget_range: string;
  wall_dimensions?: string;
  artwork_quantity?: string;
  target_timeline?: string;
  reference_artwork_id?: string;
  project_brief?: string;
  space_image_urls?: string[];
}): Promise<{ inquiry: SpaceInquiryDTO; needsDbSync: boolean }> {
  const prefix =
    input.inquiry_type === "ART_COMMISSION" ? "ARTINTO-COM" : "ARTINTO-B2B";
  const inquiryId = `${prefix}-2026-${Math.floor(10000 + Math.random() * 89999)}`;

  try {
    const created = await prisma.space_Inquiries.create({
      data: {
        inquiry_id: inquiryId,
        inquiry_type: input.inquiry_type,
        status: "PENDING_CONTACT",
        contact_name: input.contact_name,
        firm_name: input.firm_name || null,
        client_role: input.client_role || null,
        email: input.email,
        phone: input.phone || null,
        space_type: input.space_type,
        budget_range: input.budget_range,
        wall_dimensions: input.wall_dimensions || null,
        artwork_quantity: input.artwork_quantity || null,
        target_timeline: input.target_timeline || null,
        reference_artwork_id: input.reference_artwork_id || null,
        project_brief: input.project_brief || null,
        space_image_urls: input.space_image_urls ?? [],
      },
    });

    return {
      needsDbSync: false,
      inquiry: {
        inquiry_id: created.inquiry_id,
        inquiry_type: created.inquiry_type as SpaceInquiryTypeValue,
        status: created.status as SpaceInquiryStatusValue,
        contact_name: created.contact_name,
        firm_name: created.firm_name,
        client_role: created.client_role,
        email: created.email,
        phone: created.phone,
        space_type: created.space_type,
        budget_range: created.budget_range,
        wall_dimensions: created.wall_dimensions,
        artwork_quantity: created.artwork_quantity,
        target_timeline: created.target_timeline,
        reference_artwork_id: created.reference_artwork_id,
        project_brief: created.project_brief,
        space_image_urls: created.space_image_urls,
        admin_note: created.admin_note,
        assigned_curator: created.assigned_curator,
        created_at: created.created_at.toISOString(),
        updated_at: created.updated_at.toISOString(),
      },
    };
  } catch (error) {
    if (isMissingTableError(error)) {
      const now = new Date().toISOString();
      const created: SpaceInquiryDTO = {
        inquiry_id: inquiryId,
        inquiry_type: input.inquiry_type,
        status: "PENDING_CONTACT",
        contact_name: input.contact_name,
        firm_name: input.firm_name || null,
        client_role: input.client_role || null,
        email: input.email,
        phone: input.phone || null,
        space_type: input.space_type,
        budget_range: input.budget_range,
        wall_dimensions: input.wall_dimensions || null,
        artwork_quantity: input.artwork_quantity || null,
        target_timeline: input.target_timeline || null,
        reference_artwork_id: input.reference_artwork_id || null,
        project_brief: input.project_brief || null,
        space_image_urls: input.space_image_urls ?? [],
        admin_note: null,
        assigned_curator: null,
        created_at: now,
        updated_at: now,
      };
      FALLBACK_INQUIRIES_STORE.unshift(created);
      return { inquiry: created, needsDbSync: true };
    }
    throw error;
  }
}
