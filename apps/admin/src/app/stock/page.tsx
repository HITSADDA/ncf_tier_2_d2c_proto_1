import { listCategories, listProducts } from "@/lib/api";
import { StockClient } from "@/app/stock/StockClient";

export default async function StockPage() {
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Stock</h1>
        <p className="text-muted-foreground">
          Manage products, display order and variant stock levels.
        </p>
      </div>
      <StockClient products={products} categories={categories} />
    </div>
  );
}
