import { notFound } from "next/navigation";
import { getEnrichedAdminOrderById } from "@/lib/order-finance";
import { OrderRemittanceDetailClient } from "@/components/admin/OrderRemittanceDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ order_id: string }>;
}) {
  const { order_id } = await params;
  const orderId = decodeURIComponent(order_id).trim();
  const order = await getEnrichedAdminOrderById(orderId);

  if (!order) {
    notFound();
  }

  return <OrderRemittanceDetailClient initialOrder={order} />;
}
