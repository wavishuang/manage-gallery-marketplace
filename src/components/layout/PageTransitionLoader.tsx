"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LoadingOverlayView } from "@/components/layout/LoadingOverlayView";

const SAFETY_TIMEOUT_MS = 8000;

function PageTransitionLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  const currentRouteKey = searchString ? `${pathname}?${searchString}` : pathname;

  // 記錄發起站內導航當下的路由鍵值：
  // 當新路由渲染完成、currentRouteKey 變化後，isTransitioning 會自動轉為 false 並淡出
  const [pendingFromRoute, setPendingFromRoute] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRouteRef = useRef<string>(currentRouteKey);

  useEffect(() => {
    currentRouteRef.current = currentRouteKey;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, [currentRouteKey]);

  useEffect(() => {
    const clearSafetyTimer = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    const handleDocumentClick = (event: MouseEvent) => {
      // 忽略已取消事件、非左鍵點擊或搭配修飾鍵開新分頁的操作
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      // 排除下載連結與非同分頁連結（如 target="_blank"）
      if (anchor.hasAttribute("download")) return;
      const linkTarget = anchor.getAttribute("target");
      if (linkTarget && linkTarget !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }

      let resolvedUrl: URL;
      try {
        resolvedUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      // 排除外部網域連結
      if (resolvedUrl.origin !== window.location.origin) return;

      // 排除導向目前完全相同路徑與查詢參數的連結
      const targetRouteKey = resolvedUrl.search
        ? `${resolvedUrl.pathname}${resolvedUrl.search}`
        : resolvedUrl.pathname;

      if (targetRouteKey === currentRouteRef.current) return;

      // 啟動全螢幕載入遮罩並設置 8 秒安全逾時防呆
      clearSafetyTimer();
      setPendingFromRoute(currentRouteRef.current);
      timeoutRef.current = setTimeout(() => {
        setPendingFromRoute(null);
        timeoutRef.current = null;
      }, SAFETY_TIMEOUT_MS);
    };

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      clearSafetyTimer();
    };
  }, []);

  const isTransitioning =
    pendingFromRoute !== null && pendingFromRoute === currentRouteKey;

  return (
    <LoadingOverlayView visible={isTransitioning} label="頁面載入中..." />
  );
}

/**
 * 全域站內連結點擊監聽與頁面切換載入遮罩
 * - 以 <Suspense> 包覆 useSearchParams()，確保 Next.js 靜態生成零警告
 * - 具備 8 秒安全逾時自動關閉防呆，避免網路異常或導航取消時卡死畫面
 */
export function PageTransitionLoader() {
  return (
    <Suspense fallback={null}>
      <PageTransitionLoaderInner />
    </Suspense>
  );
}
