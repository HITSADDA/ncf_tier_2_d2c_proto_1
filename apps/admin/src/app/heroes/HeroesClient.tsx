"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CldImage } from "next-cloudinary";
import { saveHero } from "@/lib/actions";
import { HERO_PAGE_SLUGS, type AdminHero, type HeroFormInput, type HeroPageSlug } from "@/lib/types";
import { CloudinaryUploadButton } from "@/components/CloudinaryUploadButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TabsList, TabButton } from "@/components/ui/tabs";

export function HeroesClient({ pageSlug, hero }: { pageSlug: HeroPageSlug; hero: AdminHero | null }) {
  const router = useRouter();
  const [form, setForm] = useState<HeroFormInput>({
    pageSlug,
    title: hero?.title ?? "",
    subtitle: hero?.subtitle ?? "",
    ctaText: hero?.ctaText ?? "",
    ctaLink: hero?.ctaLink ?? "",
    imageUrl: hero?.imageUrl ?? "",
    publicId: hero?.publicId ?? "",
    isActive: hero?.isActive ?? true,
    sortOrder: hero?.sortOrder ?? 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setPending(true);
    const result = await saveHero(pageSlug, form);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "Could not save the hero.");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <TabsList>
        {HERO_PAGE_SLUGS.map((slug) => (
          <TabButton
            key={slug}
            active={slug === pageSlug}
            onClick={() => router.push(`/heroes?page=${slug}`)}
          >
            {slug}
          </TabButton>
        ))}
      </TabsList>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Preview — {pageSlug}</CardTitle>
            <CardDescription>
              {hero ? "The hero currently live for this page." : "No hero published for this page yet."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {form.imageUrl ? (
              <div className="overflow-hidden rounded-lg border">
                <CldImage
                  src={form.imageUrl}
                  width={1200}
                  height={600}
                  alt={form.title || `${pageSlug} hero`}
                  className="h-auto w-full object-cover"
                />
                <div className="space-y-1 p-4">
                  <p className="text-lg font-semibold">{form.title || "Untitled hero"}</p>
                  {form.subtitle ? (
                    <p className="text-sm text-muted-foreground">{form.subtitle}</p>
                  ) : null}
                  {form.ctaText ? (
                    <p className="text-sm font-medium text-primary">
                      {form.ctaText}
                      {form.ctaLink ? ` → ${form.ctaLink}` : ""}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No image yet — upload one in the form to see the preview.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{hero ? "Edit hero" : "Create hero"}</CardTitle>
            <CardDescription>
              Uploading a new image replaces the current hero image when you save.
              The API deletes the previous Cloudinary image.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="hero-title">Title</Label>
                <Input
                  id="hero-title"
                  value={form.title}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hero-subtitle">Subtitle</Label>
                <Textarea
                  id="hero-subtitle"
                  value={form.subtitle ?? ""}
                  onChange={(event) => setForm((current) => ({ ...current, subtitle: event.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="hero-cta-text">CTA text</Label>
                  <Input
                    id="hero-cta-text"
                    placeholder="Shop now"
                    value={form.ctaText}
                    onChange={(event) => setForm((current) => ({ ...current, ctaText: event.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="hero-cta-link">CTA link</Label>
                  <Input
                    id="hero-cta-link"
                    placeholder="/shop/men"
                    value={form.ctaLink}
                    onChange={(event) => setForm((current) => ({ ...current, ctaLink: event.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Hero image</Label>
                {form.imageUrl ? (
                  <p className="truncate text-xs text-muted-foreground" title={form.imageUrl}>
                    {form.imageUrl}
                  </p>
                ) : null}
                <CloudinaryUploadButton
                  folder="ncf/heroes"
                  label={form.imageUrl ? "Replace image" : "Upload image"}
                  onUploaded={(url, publicId) =>
                    setForm((current) => ({ ...current, imageUrl: url, publicId: publicId ?? "" }))
                  }
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive ?? true}
                  onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
                />
                Active (show on the storefront)
              </label>
              {error ? (
                <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              {saved ? (
                <p role="status" className="rounded-md border border-emerald-600/50 bg-emerald-600/10 px-3 py-2 text-sm text-emerald-700">
                  Hero saved.
                </p>
              ) : null}
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save hero"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
