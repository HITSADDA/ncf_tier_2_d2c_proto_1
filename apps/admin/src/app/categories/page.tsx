import { listCategories } from "@/lib/api";
import { CategoriesClient } from "@/app/categories/CategoriesClient";

export default async function CategoriesPage() {
  const categories = await listCategories();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
        <p className="text-muted-foreground">Create, edit and remove product categories.</p>
      </div>
      <CategoriesClient categories={categories} />
    </div>
  );
}
