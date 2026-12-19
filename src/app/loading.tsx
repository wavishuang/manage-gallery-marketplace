import { LoadingOverlayView } from "@/components/layout/LoadingOverlayView";

export default function Loading() {
  return <LoadingOverlayView visible={true} label="頁面載入中..." />;
}
