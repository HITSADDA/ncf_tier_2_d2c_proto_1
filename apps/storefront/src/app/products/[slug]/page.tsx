"use client";

import { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, ShoppingCart } from "lucide-react";
import {
  fetchProductBySlug,
  productImage,
  productTitle,
  type Product,
  type ShippingCheckResult,
} from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { useCartStore } from "@/store/useCartStore";
import PostcodeChecker from "@/components/PostcodeChecker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [, setShipping] = useState<ShippingCheckResult | null>(null);
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProductBySlug(slug)
      .then((p) => {
        if (cancelled) return;
        setProduct(p);
        const firstColor = [...new Set(p.variants.map((v) => v.color))][0] ?? "";
        setSelectedColor(firstColor);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load product");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const colors = useMemo(
    () => (product ? [...new Set(product.variants.map((v) => v.color))] : []),
    [product],
  );
  const sizesForColor = useMemo(
    () =>
      product
        ? product.variants.filter((v) => v.color === selectedColor)
        : [],
    [product, selectedColor],
  );
  const selectedVariant = useMemo(
    () =>
      sizesForColor.find((v) => v.size === selectedSize) ??
      sizesForColor.find((v) => v.stock > 0) ??
      sizesForColor[0],
    [sizesForColor, selectedSize],
  );

  useEffect(() => {
    if (selectedVariant && !selectedSize) {
      setSelectedSize(selectedVariant.size);
    }
  }, [selectedVariant, selectedSize]);

  if (loading) return <p className="p-8 text-neutral-500">Loading product…</p>;
  if (error || !product) {
    return <p className="p-8 text-red-600">{error ?? "Product not found."}</p>;
  }

  const image = productImage(product);
  const inStock = (selectedVariant?.stock ?? 0) > 0;

  const handleAddToCart = () => {
    if (!selectedVariant || !inStock) return;
    addItem(
      {
        variantId: selectedVariant.id,
        productId: product.id,
        title: productTitle(product),
        color: selectedVariant.color,
        size: selectedVariant.size,
        price: selectedVariant.price,
        weightGrams: selectedVariant.weightGrams ?? 0,
        imageUrl: selectedVariant.imageUrl ?? image,
      },
      quantity,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-neutral-100">
          {image ? (
            <Image
              src={image}
              alt={productTitle(product)}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
              priority
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-neutral-400">
              No image
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold">{productTitle(product)}</h1>
            <p className="mt-1 text-sm text-neutral-500">
              {product.category}
              {product.gender ? ` · ${product.gender}` : ""}
              {product.fashion ? ` · ${product.fashion}` : ""}
            </p>
            <p className="mt-3 text-2xl font-semibold">
              {formatINR(selectedVariant?.price ?? 0)}
            </p>
            {selectedVariant && (
              <div className="mt-2">
                {inStock ? (
                  <Badge variant="success">In stock · {selectedVariant.stock} left</Badge>
                ) : (
                  <Badge variant="destructive">Out of stock</Badge>
                )}
              </div>
            )}
          </div>

          {product.description && (
            <p className="text-neutral-700">{product.description}</p>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium">Colour</p>
            <div className="flex flex-wrap gap-2">
              {colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setSelectedColor(color);
                    setSelectedSize("");
                  }}
                  aria-pressed={selectedColor === color}
                  className={`rounded-full border px-4 py-2 text-sm ${
                    selectedColor === color
                      ? "border-orange-600 bg-orange-50 font-semibold text-orange-700"
                      : "border-neutral-300 hover:border-neutral-500"
                  }`}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Size</p>
            <div className="flex flex-wrap gap-2">
              {sizesForColor.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  disabled={variant.stock <= 0}
                  onClick={() => setSelectedSize(variant.size)}
                  aria-pressed={selectedSize === variant.size}
                  className={`rounded-md border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through ${
                    selectedSize === variant.size
                      ? "border-orange-600 bg-orange-50 font-semibold text-orange-700"
                      : "border-neutral-300 hover:border-neutral-500"
                  }`}
                >
                  {variant.size}
                  {variant.stock <= 0 ? " (sold out)" : ""}
                </button>
              ))}
              {sizesForColor.length === 0 && (
                <p className="text-sm text-neutral-500">No sizes for this colour.</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="quantity" className="text-sm font-medium">
              Quantity
            </label>
            <input
              id="quantity"
              type="number"
              min={1}
              max={Math.max(selectedVariant?.stock ?? 1, 1)}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="h-10 w-20 rounded-md border border-neutral-300 px-3 text-sm"
            />
          </div>

          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={!selectedVariant || !inStock}
            onClick={handleAddToCart}
          >
            {added ? (
              <>
                <Check className="h-4 w-4" /> Added to cart
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" /> Add to Cart
              </>
            )}
          </Button>

          <div className="rounded-lg border border-neutral-200 p-4">
            <PostcodeChecker onResult={setShipping} />
          </div>
        </div>
      </div>
    </div>
  );
}
