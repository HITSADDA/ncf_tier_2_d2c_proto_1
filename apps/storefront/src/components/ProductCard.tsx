import Link from "next/link";
import Image from "next/image";
import {
  productColors,
  productImage,
  productPrice,
  productTitle,
  productTotalStock,
  type Product,
} from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const COLOR_HEX: Record<string, string> = {
  black: "#171717",
  white: "#ffffff",
  red: "#dc2626",
  blue: "#2563eb",
  green: "#16a34a",
  yellow: "#eab308",
  pink: "#ec4899",
  orange: "#ea580c",
  purple: "#9333ea",
  brown: "#92400e",
  grey: "#6b7280",
  gray: "#6b7280",
  beige: "#d6c8a8",
  navy: "#1e3a5f",
  maroon: "#7f1d1d",
};

export default function ProductCard({ product }: { product: Product }) {
  const image = productImage(product);
  const colors = productColors(product);
  const stock = productTotalStock(product);
  return (
    <Link href={`/products/${product.slug}`}>
      <Card className="group h-full overflow-hidden transition-shadow hover:shadow-md">
        <div className="relative aspect-square w-full overflow-hidden bg-neutral-100">
          {image ? (
            <Image
              src={image}
              alt={productTitle(product)}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-neutral-400">
              No image
            </div>
          )}
          {stock <= 0 && (
            <Badge variant="destructive" className="absolute left-2 top-2">
              Out of stock
            </Badge>
          )}
        </div>
        <CardContent className="space-y-2 p-4">
          <h3 className="line-clamp-1 font-medium">{productTitle(product)}</h3>
          <p className="text-sm text-neutral-500">
            {product.category}
            {product.gender ? ` · ${product.gender}` : ""}
            {product.fashion ? ` · ${product.fashion}` : ""}
          </p>
          {colors.length > 0 && (
            <div className="flex items-center gap-1.5" aria-label="Available colours">
              {colors.slice(0, 6).map((color) => (
                <span
                  key={color}
                  title={color}
                  className="h-4 w-4 rounded-full border border-neutral-300"
                  style={{ backgroundColor: COLOR_HEX[color.toLowerCase()] ?? color }}
                />
              ))}
            </div>
          )}
          <p className="text-base font-semibold">{formatINR(productPrice(product))}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
