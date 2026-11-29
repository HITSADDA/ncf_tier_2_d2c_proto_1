"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { ShoppingCart, Package, LogIn, LogOut, Store } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { Button } from "@/components/ui/button";

export default function Header() {
  const { data: session, status } = useSession();
  const itemCount = useCartStore((state) => state.itemCount());

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <Store className="h-6 w-6 text-orange-600" />
          <span>
            Nova<span className="text-orange-600">CodeForge</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" asChild>
            <Link href="/products">Shop</Link>
          </Button>
          {status === "authenticated" && (
            <Button variant="ghost" asChild>
              <Link href="/orders" className="flex items-center gap-1.5">
                <Package className="h-4 w-4" />
                <span className="hidden sm:inline">My Orders</span>
              </Link>
            </Button>
          )}
          <Button variant="ghost" asChild>
            <Link href="/checkout" className="relative flex items-center gap-1.5">
              <ShoppingCart className="h-5 w-5" />
              <span className="hidden sm:inline">Cart</span>
              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-orange-600 text-[11px] font-bold text-white">
                  {itemCount}
                </span>
              )}
            </Link>
          </Button>
          {status === "authenticated" ? (
            <span className="flex items-center gap-2">
              <span className="hidden text-sm text-neutral-600 md:inline">
                {session?.user?.name ?? session?.user?.email}
              </span>
              <Button variant="outline" size="sm" onClick={() => signOut({ callbackUrl: "/" })}>
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </span>
          ) : (
            <Button variant="outline" size="sm" asChild>
              <Link href="/login" className="flex items-center gap-1.5">
                <LogIn className="h-4 w-4" />
                Login
              </Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
