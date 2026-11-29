"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteCategory, saveCategory } from "@/lib/actions";
import { slugify } from "@/lib/utils";
import type { AdminCategory, CategoryFormInput } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function toFormInput(category: AdminCategory | null): CategoryFormInput {
  if (!category) {
    return { name: "", slug: "", description: "", parentId: null, imageUrl: undefined, sortOrder: 0, isActive: true };
  }
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description ?? "",
    parentId: category.parentId ?? null,
    imageUrl: category.imageUrl ?? undefined,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
  };
}

export function CategoriesClient({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const [form, setForm] = useState<CategoryFormInput>(() => toFormInput(null));
  const [slugTouched, setSlugTouched] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function openCreate() {
    setForm(toFormInput(null));
    setSlugTouched(false);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(category: AdminCategory) {
    setForm(toFormInput(category));
    setSlugTouched(true);
    setError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await saveCategory(form);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "Could not save the category.");
      return;
    }
    setDialogOpen(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!deleting) return;
    setError(null);
    setPending(true);
    const result = await deleteCategory(deleting.id);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "Could not delete the category.");
      return;
    }
    setDeleting(null);
    router.refresh();
  }

  const sorted = [...categories].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>New category</Button>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {sorted.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No categories yet. Create the first one to organise products.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead>Sort order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="font-medium">{category.name}</TableCell>
                    <TableCell>{category.slug}</TableCell>
                    <TableCell>{category._count?.products ?? "—"}</TableCell>
                    <TableCell>{category.sortOrder}</TableCell>
                    <TableCell>
                      {category.isActive ? (
                        <Badge tone="success">Active</Badge>
                      ) : (
                        <Badge tone="secondary">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(category)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleting(category)}>
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={form.id ? `Edit ${form.name}` : "New category"}
        description="Categories group products on the storefront."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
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
            <Label htmlFor="category-slug">Slug</Label>
            <Input
              id="category-slug"
              value={form.slug}
              onChange={(event) => {
                setSlugTouched(true);
                setForm((current) => ({ ...current, slug: slugify(event.target.value) }));
              }}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category-description">Description</Label>
            <Textarea
              id="category-description"
              value={form.description ?? ""}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category-image">Image URL</Label>
              <Input
                id="category-image"
                type="url"
                placeholder="https://…"
                value={form.imageUrl ?? ""}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    imageUrl: event.target.value === "" ? undefined : event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category-sort">Sort order</Label>
              <Input
                id="category-sort"
                type="number"
                min={0}
                step={1}
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((current) => ({ ...current, sortOrder: Number(event.target.value) }))
                }
                required
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({ ...current, isActive: event.target.checked }))
              }
            />
            Active (visible on the storefront)
          </label>
          {error ? (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : form.id ? "Save changes" : "Create category"}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete category?"
        description={
          deleting
            ? `"${deleting.name}" will be removed. Products in this category may need reassigning first — the API will reject the delete if any still use it.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={pending} onClick={() => void handleDelete()}>
            {pending ? "Deleting…" : "Delete category"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
