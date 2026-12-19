import React from "react";

export type ArtintoLogoTheme = "light" | "dark" | "mono";

export interface ArtintoLogoProps {
  /**
   * light = 雲白底（#F7F5EF）調用 /icons/artinto-symbol-flat.svg（現代朱砂 #C63D2F ＋ 沉靜青瓷 #2A5C6A）
   * dark  = 深墨綠底（#0B3D36）調用 /icons/artinto-symbol-white.svg（純雲白 #F7F5EF 反白）
   * mono  = 合約／COA 單色列印調用 /icons/artinto-symbol-mono.svg（深墨綠 #0B3D36）
   */
  theme?: ArtintoLogoTheme;
  /** inline = ARTINTO｜墨白朱青 橫式並列；stacked = 直式組合（ARTINTO 上、墨白朱青 下） */
  layout?: "inline" | "stacked";
  size?: "xs" | "sm" | "md" | "lg";
  iconOnly?: boolean;
  showChinese?: boolean;
  className?: string;
}

const ICON_SRC: Record<ArtintoLogoTheme, string> = {
  light: "/icons/artinto-symbol-flat.svg",
  dark: "/icons/artinto-symbol-white.svg",
  mono: "/icons/artinto-symbol-mono.svg",
};

const SIZE_STYLES = {
  xs: {
    img: "h-4 w-auto",
    en: "text-xs sm:text-sm",
    bar: "text-xs",
    zh: "text-[11px]",
    stackedZh: "text-[10px]",
    gap: "gap-2",
  },
  sm: {
    img: "h-5 sm:h-6 w-auto",
    en: "text-sm sm:text-[15px]",
    bar: "text-xs sm:text-sm",
    zh: "text-xs sm:text-[13px]",
    stackedZh: "text-[10px]",
    gap: "gap-2",
  },
  md: {
    img: "h-7 sm:h-8 w-auto",
    en: "text-[16px] sm:text-[18px]",
    bar: "text-sm sm:text-base",
    zh: "text-[13px] sm:text-sm",
    stackedZh: "text-[11px]",
    gap: "gap-2.5",
  },
  lg: {
    img: "h-9 sm:h-10 w-auto",
    en: "text-lg sm:text-xl",
    bar: "text-base sm:text-lg",
    zh: "text-sm sm:text-base",
    stackedZh: "text-xs",
    gap: "gap-3",
  },
} as const;

/**
 * 墨白朱青｜ARTINTO 定稿版品牌標誌（v1.1）
 */
export function ArtintoLogo({
  theme = "light",
  layout = "inline",
  size = "md",
  iconOnly = false,
  showChinese = true,
  className = "",
}: ArtintoLogoProps) {
  const styles = SIZE_STYLES[size];

  const textColor =
    theme === "dark" ? "text-[#F7F5EF]" : "text-[#0B3D36]";

  const barColor =
    theme === "dark"
      ? "text-[#F7F5EF]/45"
      : theme === "mono"
      ? "text-[#5C6360]/60"
      : "text-[#DDDAD3]";

  const zhColor =
    theme === "dark"
      ? "text-[#E8E6E1]/90"
      : theme === "mono"
      ? "text-[#0B3D36]"
      : "text-[#1E1E20]";

  return (
    <span
      className={`inline-flex items-center ${styles.gap} min-w-0 shrink-0 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ICON_SRC[theme]}
        alt={iconOnly ? "ARTINTO 墨白朱青品牌標誌" : ""}
        aria-hidden={iconOnly ? undefined : true}
        className={`${styles.img} shrink-0 select-none`}
      />

      {!iconOnly && layout === "stacked" && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-serif-gallery font-semibold uppercase tracking-[0.18em] whitespace-nowrap ${styles.en} ${textColor}`}
          >
            ARTINTO
          </span>
          {showChinese && (
            <span
              className={`mt-1 font-serif-gallery font-medium tracking-[0.26em] whitespace-nowrap ${styles.stackedZh} ${zhColor}`}
            >
              墨白朱青
            </span>
          )}
        </span>
      )}

      {!iconOnly && layout === "inline" && (
        <span className="inline-flex items-baseline whitespace-nowrap leading-none">
          <span
            className={`font-serif-gallery font-semibold uppercase tracking-[0.18em] ${styles.en} ${textColor}`}
          >
            ARTINTO
          </span>
          {showChinese && (
            <>
              <span
                aria-hidden="true"
                className={`mx-1 font-serif-gallery font-normal select-none ${styles.bar} ${barColor}`}
              >
                ｜
              </span>
              <span
                className={`font-serif-gallery font-medium tracking-[0.14em] ${styles.zh} ${zhColor}`}
              >
                墨白朱青
              </span>
            </>
          )}
        </span>
      )}
    </span>
  );
}
