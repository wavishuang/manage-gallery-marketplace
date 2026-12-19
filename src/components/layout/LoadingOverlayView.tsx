import React from "react";
import { ArtintoLogo } from "@/components/brand/ArtintoLogo";

interface LoadingOverlayViewProps {
  visible?: boolean;
  label?: string;
}

/**
 * Artinto v1.1 後台頁面切換載入遮罩視圖
 * - 雲白微透明毛玻璃底（bg-[#F7F5EF]/85 backdrop-blur-sm）覆蓋全螢幕（fixed inset-0 z-[60]）
 * - 中心置中顯示 <ArtintoLogo /> 呼吸燈微動畫 ＋ 深墨綠 #0B3D36 與現代朱砂 #C63D2F 極簡細線進度條
 * - 優雅思源宋體提示文字「頁面載入中...」
 */
export function LoadingOverlayView({
  visible = true,
  label = "頁面載入中...",
}: LoadingOverlayViewProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={visible}
      aria-hidden={!visible}
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#F7F5EF]/85 backdrop-blur-sm transition-opacity duration-300 ease-out print:hidden ${
        visible
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none"
      }`}
    >
      <div className="flex flex-col items-center gap-5 px-6 text-center select-none">
        {/* 品牌標誌呼吸燈微動畫 */}
        <div className="animate-pulse">
          <ArtintoLogo theme="light" layout="inline" size="lg" />
        </div>

        {/* 極簡細線進度條（深墨綠 #0B3D36 × 現代朱砂 #C63D2F） */}
        <div className="relative h-[2px] w-48 overflow-hidden rounded-full bg-[#DDDAD3]">
          <div className="artinto-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#0B3D36] via-[#C63D2F] to-[#0B3D36]" />
        </div>

        {/* 襯線提示文字 */}
        <div className="space-y-1">
          <p className="font-serif-gallery text-sm font-medium tracking-[0.14em] text-[#0B3D36]">
            {label}
          </p>
          <p className="font-serif-gallery italic text-[11px] tracking-[0.08em] text-[#5C6360]">
            Art into quiet spaces.
          </p>
        </div>
      </div>
    </div>
  );
}
