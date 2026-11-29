"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { fetchProducts, productColors, type Product } from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const FILTER_KEYS = ["category", "gender", "color", "fashion"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

function unique(values: (string | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))].sort();
}

function CatalogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeFilters = useMemo(() => {
    const filters: Record<FilterKey, string> = {
      category: searchParams.get("category") ?? "",
      gender: searchParams.get("gender") ?? "",
      color: searchParams.get("color") ?? "",
      fashion: searchParams.get("fashion") ?? "",
    };
    return filters;
  }, [searchParams]);

  const filterOptions = useMemo(() => {
    return {
      category: unique(allProducts.map((p) => p.category)),
      gender: unique(allProducts.map((p) => p.gender)),
      fashion: unique(allProducts.map((p) => p.fashion)),
      color: unique(allProducts.flatMap((p) => productColors(p))),
    };
  }, [allProducts]);

  const setFilter = useCallback(
    (key: FilterKey, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const clearFilters = useCallback(() => {
    router.replace(pathname, { scroll: false });
  }, [router, pathname]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchProducts({
      category: activeFilters.category || undefined,
      gender: activeFilters.gender || undefined,
      color: activeFilters.color || undefined,
      fashion: activeFilters.fashion || undefined,
    })
      .then((list) => {
        if (!cancelled) setProducts(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load products");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFilters]);

  useEffect(() => {
    let cancelled = false;
    fetchProducts()
      .then((list) => {
        if (!cancelled) setAllProducts(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const hasActiveFilters = FILTER_KEYS.some((key) => activeFilters[key]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold">Shop all products</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-6">
          {(FILTER_KEYS.filter((k) => k !== "color") as FilterKey[]).map((key) => (
            <div key={key} className="space-y-2">
              <Label className="capitalize">{key}</Label>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={activeFilters[key] === "" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFilter(key, "")}
                >
                  All
                </Button>
                {filterOptions[key].map((option) => (
                  <Button
                    key={option}
                    variant={activeFilters[key] === option ? "default" : "outline"}
                    size="sm"
                    onClick={() =>
                      setFilter(key, activeFilters[key] === option ? "" : option)
                    }
                  >
                    {option}
                  </Button>
                ))}
              </div>
            </div>
          ))}
          <div className="space-y-2">
            <Label>Colour</Label>
            <div className="flex flex-wrap gap-2">
              {filterOptions.color.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={color}
                  aria-label={`Filter by colour ${color}`}
                  aria-pressed={activeFilters.color === color}
                  onClick={() =>
                    setFilter("color", activeFilters.color === color ? "" : color)
                  }
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    activeFilters.color === color
                      ? "border-orange-600 ring-2 ring-orange-200"
                      : "border-neutral-300 hover:border-neutral-500"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
              {filterOptions.color.length === 0 && (
                <p className="text-sm text-neutral-500">No colours available.</p>
              )}
            </div>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear all filters
            </Button>
          )}
        </aside>

        <div>
          {loading ? (
            <p className="text-neutral-500">Loading products…</p>
          ) : error ? (
            <p className="text-red-600">{error}</p>
          ) : products.length === 0 ? (
            <p className="text-neutral-500">
              No products match these filters. Try clearing a filter.
            </p>
          ) : (
            <>
              <p className="mb-4 text-sm text-neutral-500">
                {products.length} product{products.length === 1 ? "" : "s"}
              </p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-neutral-500">Loading products…</p>}>
      <CatalogContent />
    </Suspense>
  );
}
