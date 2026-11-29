"use client";

import { useState, type FormEvent } from "react";
import { saveProduct } from "@/lib/actions";
import {
  GENDERS,
  type AdminCategory,
  type AdminProduct,
  type ProductFormInput,
} from "@/lib/types";
import { slugify } from "@/lib/utils";
import { CloudinaryUploadButton } from "@/components/CloudinaryUploadButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ProductVariantInput } from "@ncf/shared-types";

function emptyVariant(): ProductVariantInput {
  return { color: "", size: "", sku: "", stock: 0, weightGrams: 500, price: undefined };
}

function toFormInput(product: AdminProduct | null): ProductFormInput {
  if (!product) {
    return {
      name: "",
      slug: "",
      description: "",
      categoryId: "",
      gender: "UNISEX",
      fashionType: "",
      basePrice: 0,
      sortOrder: 0,
      images: [],
      variants: [emptyVariant()],
      isActive: true,
    };
  }
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    categoryId: product.categoryId,
    gender: product.gender,
    fashionType: product.fashionType,
    basePrice: product.basePrice,
    sortOrder: product.sortOrder,
    images: product.images.map((image) => ({
      url: image.url,
      publicId: image.publicId ?? undefined,
      alt: image.alt ?? undefined,
    })),
    variants: product.variants.map((variant) => ({
      color: variant.color,
      size: variant.size,
      sku: variant.sku,
      stock: variant.stock,
      weightGrams: variant.weightGrams,
      price: variant.price,
    })),
    isActive: product.isActive,
  };
}

export function ProductForm({
  product,
  categories,
  onSaved,
  onCancel,
}: {
  product: AdminProduct | null;
  categories: AdminCategory[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ProductFormInput>(() => toFormInput(product));
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function setField<K extends keyof ProductFormInput>(key: K, value: ProductFormInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setVariant(index: number, patch: Partial<ProductVariantInput>) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, i) =>
        i === index ? { ...variant, ...patch } : variant,
      ),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await saveProduct(form);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "Could not save the product.");
      return;
    }
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="product-name">Name</Label>
          <Input
            id="product-name"
            value={form.name}
            onChange={(event) => {
              const name = event.target.value;
              setForm((current) => ({
                ...current,
                name,
                slug: slugTouched ? current.slug : slugify(name),
              }));
            }}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="product-slug">Slug</Label>
          <Input
            id="product-slug"
            value={form.slug}
            onChange={(event) => {
              setSlugTouched(true);
              setField("slug", slugify(event.target.value));
            }}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="product-description">Description</Label>
        <Textarea
          id="product-description"
          value={form.description}
          onChange={(event) => setField("description", event.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="product-price">Base price (₹)</Label>
          <Input
            id="product-price"
            type="number"
            min={0}
            step="0.01"
            value={form.basePrice}
            onChange={(event) => setField("basePrice", Number(event.target.value))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="product-fashion-type">Fashion type</Label>
          <Input
            id="product-fashion-type"
            placeholder="oversized-tee"
            value={form.fashionType}
            onChange={(event) => setField("fashionType", event.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="product-sort">Sort order</Label>
          <Input
            id="product-sort"
            type="number"
            min={0}
            step={1}
            value={form.sortOrder ?? 0}
            onChange={(event) => setField("sortOrder", Number(event.target.value))}
            required
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="product-category">Category</Label>
          <Select
            id="product-category"
            value={form.categoryId}
            onChange={(event) => setField("categoryId", event.target.value)}
            placeholder="Choose a category"
            options={categories.map((category) => ({ value: category.id, label: category.name }))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="product-gender">Gender</Label>
          <Select
            id="product-gender"
            value={form.gender}
            onChange={(event) => setField("gender", event.target.value as ProductFormInput["gender"])}
            options={GENDERS.map((gender) => ({ value: gender, label: gender }))}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Images</Label>
        {form.images.length === 0 ? (
          <p className="text-xs text-muted-foreground">No images yet — upload at least one.</p>
        ) : (
          <ul className="space-y-1">
            {form.images.map((image, index) => (
              <li key={`${image.url}-${index}`} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate" title={image.url}>
                  {image.url}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setField(
                      "images",
                      form.images.filter((_, i) => i !== index),
                    )
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
        <CloudinaryUploadButton
          folder="ncf/products"
          label="Upload images"
          multiple
          onUploaded={(url, publicId) =>
            setField("images", [...form.images, { url, publicId }])
          }
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Variants</Label>
          <Button type="button" variant="outline" size="sm" onClick={() => setField("variants", [...form.variants, emptyVariant()])}>
            Add variant
          </Button>
        </div>
        {form.variants.map((variant, index) => (
          <div key={index} className="grid grid-cols-2 gap-2 rounded-md border p-3 sm:grid-cols-3">
            <Input
              aria-label={`Variant ${index + 1} colour`}
              placeholder="Colour"
              value={variant.color}
              onChange={(event) => setVariant(index, { color: event.target.value })}
              required
            />
            <Input
              aria-label={`Variant ${index + 1} size`}
              placeholder="Size"
              value={variant.size}
              onChange={(event) => setVariant(index, { size: event.target.value })}
              required
            />
            <Input
              aria-label={`Variant ${index + 1} SKU`}
              placeholder="SKU (optional)"
              value={variant.sku ?? ""}
              onChange={(event) =>
                setVariant(index, { sku: event.target.value === "" ? undefined : event.target.value })
              }
            />
            <Input
              aria-label={`Variant ${index + 1} stock`}
              type="number"
              min={0}
              step={1}
              placeholder="Stock"
              value={variant.stock}
              onChange={(event) => setVariant(index, { stock: Number(event.target.value) })}
              required
            />
            <Input
              aria-label={`Variant ${index + 1} weight in grams`}
              type="number"
              min={1}
              step={1}
              placeholder="Weight (g)"
              value={variant.weightGrams}
              onChange={(event) => setVariant(index, { weightGrams: Number(event.target.value) })}
              required
            />
            <div className="flex items-center gap-2">
              <Input
                aria-label={`Variant ${index + 1} price override`}
                type="number"
                min={0}
                step="0.01"
                placeholder={`Price (base ₹${form.basePrice})`}
                value={variant.price ?? ""}
                onChange={(event) =>
                  setVariant(index, { price: event.target.value === "" ? undefined : Number(event.target.value) })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={form.variants.length <= 1}
                onClick={() =>
                  setField(
                    "variants",
                    form.variants.filter((_, i) => i !== index),
                  )
                }
              >
                ✕
              </Button>
            </div>
          </div>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isActive ?? true}
          onChange={(event) => setField("isActive", event.target.checked)}
        />
        Active (visible on the storefront)
      </label>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : product ? "Save changes" : "Create product"}
        </Button>
      </div>
    </form>
  );
}
