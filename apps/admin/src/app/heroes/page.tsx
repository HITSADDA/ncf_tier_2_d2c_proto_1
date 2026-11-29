import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getHero } from "@/lib/api";
import { HERO_PAGE_SLUGS, type HeroPageSlug } from "@/lib/types";
import { HeroesClient } from "@/app/heroes/HeroesClient";

export default async function HeroesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const session = await auth();
  if (session?.user?.role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const params = await searchParams;
  const requested = Array.isArray(params.page) ? params.page[0] : params.page;
  const pageSlug: HeroPageSlug = (
    HERO_PAGE_SLUGS as readonly string[]
  ).includes(requested ?? "")
    ? (requested as HeroPageSlug)
    : "home";

  const hero = await getHero(pageSlug);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Heroes</h1>
        <p className="text-muted-foreground">
          Homepage and category hero banners. Only super admins can change these.
        </p>
      </div>
      <HeroesClient pageSlug={pageSlug} hero={hero} />
    </div>
  );
}
