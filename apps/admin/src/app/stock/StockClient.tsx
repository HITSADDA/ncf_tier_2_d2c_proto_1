"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CldImage } from "next-cloudinary";
import { deleteProduct, updateProductSortOrder, updateVariantStock } from "@/lib/actions";
import type { AdminCategory, AdminProduct } from "@/lib/types";
import { formatINR } from "@/lib/utils";
import { ProductForm } from "@/app/stock/ProductForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function StockClient({
  products,
  categories,
}: {
  products: AdminProduct[];
  categories: AdminCategory[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sortOrders, setSortOrders] = useState<Record<string, number>>({});
  const [variantStocks, setVariantStocks] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);

  const visibleProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...products]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .filter((product) => {
        if (categoryFilter !== "ALL" && product.categoryId !== categoryFilter) return false;
        if (!needle) return true;
        return [product.name, product.slug, product.variants.map((v) => v.sku).join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      });
  }, [products, query, categoryFilter]);

  async function runAction(key: string, action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    setBusy(key);
    const result = await action();
    setBusy(null);
    if (!result.ok) {
      setError(result.error ?? "Could not save. Try again.");
      return;
    }
    router.refresh();
  }

  function sortOrderValue(product: AdminProduct): number {
    return sortOrders[product.id] ?? product.sortOrder;
  }

  function variantStockValue(variantId: string, stock: number): number {
    return variantStocks[variantId] ?? stock;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            type="search"
            placeholder="Search products or SKUs…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="sm:w-72"
            aria-label="Search products"
          />
          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            options={[
              { value: "ALL", label: "All categories" },
              ...categories.map((category) => ({ value: category.id, label: category.name })),
            ]}
            className="sm:w-56"
          />
        </div>
        <Button onClick={() => setCreating(true)}>New product</Button>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {visibleProducts.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No products match this filter.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead>Sort order</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleProducts.map((product) => {
                  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
                  const expanded = expandedId === product.id;
                  const sortKey = `sort-${product.id}`;
                  const image = product.images[0]?.url;
                  return [
                    <TableRow key={product.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {image ? (
                            <CldImage
                              src={image}
                              width={48}
                              height={48}
                              alt={product.name}
                              className="h-12 w-12 rounded-md object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                              No image
                            </div>
                          )}
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {product.slug} · {product.gender}
                              {product.isActive ? "" : " · Inactive"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{product.category?.name ?? "—"}</TableCell>
                      <TableCell className="text-right">{formatINR(product.basePrice)}</TableCell>
                      <TableCell className="text-right font-medium">{totalStock}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            aria-label={`Sort order for ${product.name}`}
                            value={sortOrderValue(product)}
                            onChange={(event) =>
                              setSortOrders((current) => ({
                                ...current,
                                [product.id]: Number(event.target.value),
                              }))
                            }
                            className="w-20"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy === sortKey || sortOrderValue(product) === product.sortOrder}
                            onClick={() =>
                              void runAction(sortKey, () =>
                                updateProductSortOrder(product.id, sortOrderValue(product)),
                              )
                            }
                          >
                            {busy === sortKey ? "Saving…" : "Save"}
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setExpandedId(expanded ? null : product.id)} aria-expanded={expanded}>
                            {expanded ? "Hide" : "Variants"}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditing(product)}>
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleting(product)}>
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>,
                    expanded ? (
                      <TableRow key={`${product.id}-variants`} className="bg-muted/40 hover:bg-muted/40">
                        <TableCell colSpan={6}>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Variant</TableHead>
                                <TableHead>SKU</TableHead>
                                <TableHead className="text-right">Price</TableHead>
                                <TableHead>Stock</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {product.variants.map((variant) => {
                                const stockKey = `stock-${variant.id}`;
                                const label =
                                  [variant.size, variant.color].filter(Boolean).join(" / ") ||
                                  "Default";
                                return (
                                  <TableRow key={variant.id}>
                                    <TableCell>{label}</TableCell>
                                    <TableCell>{variant.sku}</TableCell>
                                    <TableCell className="text-right">
                                      {formatINR(variant.price)}
                                    </TableCell>
                                    <TableCell>
                                      <div className="flex items-center gap-2">
                                        <Input
                                          type="number"
                                          min={0}
                                          step={1}
                                          aria-label={`Stock for ${product.name} ${label}`}
                                          value={variantStockValue(variant.id, variant.stock)}
                                          onChange={(event) =>
                                            setVariantStocks((current) => ({
                                              ...current,
                                              [variant.id]: Number(event.target.value),
                                            }))
                                          }
                                          className="w-24"
                                        />
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          disabled={
                                            busy === stockKey ||
                                            variantStockValue(variant.id, variant.stock) === variant.stock
                                          }
                                          onClick={() =>
                                            void runAction(stockKey, () =>
                                              updateVariantStock(
                                                product.id,
                                                variant.id,
                                                variantStockValue(variant.id, variant.stock),
                                              ),
                                            )
                                          }
                                        >
                                          {busy === stockKey ? "Saving…" : "Save"}
                                        </Button>
                                        {variant.stock <= 5 ? (
                                          <Badge tone="warning">Low</Badge>
                                        ) : null}
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableCell>
                      </TableRow>
                    ) : null,
                  ];
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={creating || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        title={editing ? `Edit ${editing.name}` : "New product"}
        description="Product details, images and variants. Images upload to Cloudinary with a signed upload."
        className="max-w-2xl"
      >
        <ProductForm
          product={editing}
          categories={categories}
          onCancel={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            router.refresh();
          }}
        />
      </Dialog>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete product?"
        description={
          deleting
            ? `"${deleting.name}" and all of its variants will be removed from the store. This cannot be undone.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={busy === "delete"}
            onClick={() => {
              if (!deleting) return;
              const product = deleting;
              void runAction("delete", async () => {
                const result = await deleteProduct(product.id);
                if (result.ok) setDeleting(null);
                return result;
              });
            }}
          >
            {busy === "delete" ? "Deleting…" : "Delete product"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
