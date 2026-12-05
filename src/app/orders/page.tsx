import { getEnrichedAdminOrders } from "@/lib/order-finance";
import { OrdersListClient } from "@/components/admin/OrdersListClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "買賣與匯款清單｜墨境平台管理後台",
  description:
    "篩選待匯款、已回報後五碼待核帳與已收款託管訂單，並點擊進入匯款詳情頁完成人工對帳。",
};

export default async function AdminOrdersPage() {
  const orders = await getEnrichedAdminOrders();
  return <OrdersListClient initialOrders={orders} />;
}
