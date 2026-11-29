import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";

/**
 * Idempotent seed: every record is upserted by its unique key, so
 * re-running `npm run seed` never duplicates users, categories,
 * banners or products.
 */
async function main(): Promise<void> {
  const adminHash = await bcrypt.hash("Admin@123456", 10);
  const staffHash = await bcrypt.hash("Staff@123456", 10);

  await prisma.user.upsert({
    where: { email: "admin@store.com" },
    update: { role: "SUPER_ADMIN", name: "Store Admin" },
    create: {
      email: "admin@store.com",
      passwordHash: adminHash,
      name: "Store Admin",
      role: "SUPER_ADMIN",
    },
  });
  await prisma.user.upsert({
    where: { email: "staff@store.com" },
    update: { role: "STAFF", name: "Store Staff" },
    create: {
      email: "staff@store.com",
      passwordHash: staffHash,
      name: "Store Staff",
      role: "STAFF",
    },
  });

  const categoryData = [
    { name: "Streetwear", slug: "streetwear", description: "Bold everyday streetwear.", sortOrder: 1 },
    { name: "Essentials", slug: "essentials", description: "Everyday wardrobe essentials.", sortOrder: 2 },
    { name: "Outerwear", slug: "outerwear", description: "Jackets and layers for every season.", sortOrder: 3 },
    { name: "Footwear", slug: "footwear", description: "Sneakers and shoes.", sortOrder: 4 },
  ];
  const categories = new Map<string, string>();
  for (const c of categoryData) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, description: c.description, sortOrder: c.sortOrder },
      create: c,
    });
    categories.set(c.slug, cat.id);
  }

  const banners = [
    {
      pageSlug: "home",
      title: "New Season Streetwear",
      subtitle: "Fresh drops, everyday prices.",
      ctaText: "Shop Now",
      ctaLink: "/shop?category=streetwear",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      sortOrder: 0,
    },
    {
      pageSlug: "men",
      title: "Men's Collection",
      subtitle: "Streetwear, essentials and outerwear for men.",
      ctaText: "Shop Men",
      ctaLink: "/shop?gender=MEN",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      sortOrder: 0,
    },
    {
      pageSlug: "women",
      title: "Women's Collection",
      subtitle: "Streetwear, essentials and outerwear for women.",
      ctaText: "Shop Women",
      ctaLink: "/shop?gender=WOMEN",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      sortOrder: 0,
    },
  ];
  for (const b of banners) {
    await prisma.heroBanner.upsert({
      where: { pageSlug_sortOrder: { pageSlug: b.pageSlug, sortOrder: b.sortOrder } },
      update: { title: b.title, subtitle: b.subtitle, ctaText: b.ctaText, ctaLink: b.ctaLink, imageUrl: b.imageUrl, isActive: true },
      create: { ...b, isActive: true },
    });
  }

  const products = [
    {
      name: "Nova Oversized Tee",
      slug: "nova-oversized-tee",
      description: "Heavyweight 240 GSM oversized tee with a dropped shoulder.",
      categorySlug: "streetwear",
      gender: "UNISEX" as const,
      fashionType: "Oversized",
      basePrice: 999,
      sortOrder: 1,
      variants: [
        { sku: "NOVA-TEE-BLK-S", color: "Black", size: "S", price: 999, stock: 25, weightGrams: 300 },
        { sku: "NOVA-TEE-BLK-M", color: "Black", size: "M", price: 999, stock: 40, weightGrams: 300 },
        { sku: "NOVA-TEE-BLK-L", color: "Black", size: "L", price: 999, stock: 30, weightGrams: 300 },
        { sku: "NOVA-TEE-WHT-M", color: "White", size: "M", price: 999, stock: 20, weightGrams: 300 },
      ],
      images: [{ url: "https://res.cloudinary.com/demo/image/upload/sample.jpg", sortOrder: 0 }],
    },
    {
      name: "Forge Everyday Hoodie",
      slug: "forge-everyday-hoodie",
      description: "Brushed-fleece hoodie with kangaroo pocket and drawstring hood.",
      categorySlug: "outerwear",
      gender: "UNISEX" as const,
      fashionType: "Hoodie",
      basePrice: 1999,
      sortOrder: 2,
      variants: [
        { sku: "FORGE-HD-CHAR-M", color: "Charcoal", size: "M", price: 1999, stock: 15, weightGrams: 600 },
        { sku: "FORGE-HD-CHAR-L", color: "Charcoal", size: "L", price: 1999, stock: 18, weightGrams: 600 },
        { sku: "FORGE-HD-OLV-M", color: "Olive", size: "M", price: 1999, stock: 12, weightGrams: 600 },
      ],
      images: [{ url: "https://res.cloudinary.com/demo/image/upload/sample.jpg", sortOrder: 0 }],
    },
  ];
  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        description: p.description,
        categoryId: categories.get(p.categorySlug) as string,
        gender: p.gender,
        fashionType: p.fashionType,
        basePrice: new Prisma.Decimal(p.basePrice),
        sortOrder: p.sortOrder,
        isActive: true,
      },
      create: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        categoryId: categories.get(p.categorySlug) as string,
        gender: p.gender,
        fashionType: p.fashionType,
        basePrice: new Prisma.Decimal(p.basePrice),
        sortOrder: p.sortOrder,
        isActive: true,
      },
    });
    for (const v of p.variants) {
      await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: { color: v.color, size: v.size, price: new Prisma.Decimal(v.price), stock: v.stock, weightGrams: v.weightGrams },
        create: { ...v, productId: product.id, price: new Prisma.Decimal(v.price) },
      });
    }
    for (const [i, img] of p.images.entries()) {
      const existing = await prisma.productImage.findFirst({
        where: { productId: product.id, sortOrder: img.sortOrder },
      });
      if (existing) {
        await prisma.productImage.update({ where: { id: existing.id }, data: { url: img.url } });
      } else {
        await prisma.productImage.create({ data: { ...img, productId: product.id, sortOrder: i } });
      }
    }
  }

  console.log("Seed complete: 2 users, 4 categories, 3 hero banners, 2 products.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
