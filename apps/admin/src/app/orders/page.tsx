import { listAdminOrders } from "@/lib/api";
import { OrdersClient } from "@/app/orders/OrdersClient";

export default async function OrdersPage() {
  const orders = await listAdminOrders();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
        <p className="text-muted-foreground">
          Fulfil orders, track shipments and update statuses.
        </p>
      </div>
      <OrdersClient orders={orders} />
    </div>
  );
}
