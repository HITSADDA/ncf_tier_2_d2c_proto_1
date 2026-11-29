import Link from "next/link";
import { getMonthlyPayments, listAdminOrders, listProducts } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminOrder, AdminProduct, MonthlyPayment } from "@/lib/types";

const LOW_STOCK_THRESHOLD = 5;

function settled<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

export default async function DashboardPage() {
  const [ordersResult, productsResult, paymentsResult] = await Promise.allSettled([
    listAdminOrders(),
    listProducts(),
    getMonthlyPayments(),
  ]);

  const orders: AdminOrder[] = settled(ordersResult) ?? [];
  const products: AdminProduct[] = settled(productsResult) ?? [];
  const payments: MonthlyPayment[] = settled(paymentsResult) ?? [];
  const loadFailed =
    ordersResult.status === "rejected" ||
    productsResult.status === "rejected" ||
    paymentsResult.status === "rejected";

  const activeOrders = orders.filter((order) => order.status !== "CANCELLED");
  const revenue = activeOrders.reduce((sum, order) => sum + order.total, 0);
  const pendingOrders = orders.filter((order) => order.status === "PENDING").length;
  const lowStockVariants = products.flatMap((product) =>
    product.variants
      .filter((variant) => variant.stock <= LOW_STOCK_THRESHOLD)
      .map((variant) => ({ product, variant })),
  );
  const totalStock = products.reduce(
    (sum, product) => sum + product.variants.reduce((inner, v) => inner + v.stock, 0),
    0,
  );
  const currentMonth = payments.at(-1);
  const recentOrders = [...orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Store overview — orders, stock and payments.</p>
      </div>

      {loadFailed ? (
        <Card className="border-amber-500">
          <CardHeader>
            <CardTitle>Some data could not be loaded</CardTitle>
            <CardDescription>
              The API may be partially unavailable. Figures below only cover the data that
              loaded successfully.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Total revenue (active orders)</CardDescription>
            <CardTitle className="text-2xl">{formatINR(revenue)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {activeOrders.length} active orders
              {currentMonth ? ` · ${formatINR(currentMonth.totalRevenue)} captured this month` : ""}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Orders pending</CardDescription>
            <CardTitle className="text-2xl">{pendingOrders}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              <Link href="/orders" className="underline">
                Review orders
              </Link>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Products</CardDescription>
            <CardTitle className="text-2xl">{products.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{totalStock} units in stock</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Low-stock variants</CardDescription>
            <CardTitle className="text-2xl">{lowStockVariants.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {lowStockVariants.length > 0 ? (
                <Link href="/stock" className="underline">
                  Restock in Stock
                </Link>
              ) : (
                "Nothing at or below 5 units"
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent orders</CardTitle>
            <CardDescription>Latest orders across all statuses.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>
                        <Link href="/orders" className="font-medium underline">
                          {order.orderNumber}
                        </Link>
                        <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p>
                      </TableCell>
                      <TableCell>{order.user?.name ?? "—"}</TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-right">{formatINR(order.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low stock</CardTitle>
            <CardDescription>Variants at or below {LOW_STOCK_THRESHOLD} units.</CardDescription>
          </CardHeader>
          <CardContent>
            {lowStockVariants.length === 0 ? (
              <p className="text-sm text-muted-foreground">All variants are stocked above the threshold.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStockVariants.slice(0, 8).map(({ product, variant }) => (
                    <TableRow key={variant.id}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>
                        {[variant.size, variant.color].filter(Boolean).join(" / ") || variant.sku}
                      </TableCell>
                      <TableCell className="text-right font-medium text-destructive">
                        {variant.stock}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
