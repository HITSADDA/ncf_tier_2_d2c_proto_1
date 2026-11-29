import Link from "next/link";
import { CldImage } from "next-cloudinary";
import { fetchHomeHero, fetchProducts } from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [hero, products] = await Promise.all([
    fetchHomeHero().catch(() => null),
    fetchProducts().catch(() => []),
  ]);
  const featured = [...products]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .slice(0, 8);

  return (
    <div>
      {hero && (
        <section className="relative overflow-hidden bg-neutral-900 text-white">
          {(hero.imagePublicId || hero.imageUrl) && (
            <CldImage
              src={hero.imagePublicId ?? hero.imageUrl ?? ""}
              alt={hero.title}
              width={1600}
              height={600}
              crop="fill"
              className="h-[320px] w-full object-cover opacity-70 sm:h-[420px]"
              priority
            />
          )}
          <div className="absolute inset-0 flex flex-col items-start justify-center gap-4 px-4 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">
              <h1 className="max-w-xl text-3xl font-bold sm:text-5xl">{hero.title}</h1>
              {hero.subtitle && (
                <p className="mt-3 max-w-lg text-base text-neutral-200 sm:text-lg">
                  {hero.subtitle}
                </p>
              )}
              {hero.ctaText && (
                <Button size="lg" className="mt-6" asChild>
                  <Link href={hero.ctaLink ?? "/products"}>{hero.ctaText}</Link>
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold">Featured products</h2>
          <Button variant="ghost" asChild>
            <Link href="/products">View all →</Link>
          </Button>
        </div>
        {featured.length === 0 ? (
          <p className="mt-6 text-neutral-500">
            No products are available right now. Please check back soon.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
