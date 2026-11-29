"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", roles: ["SUPER_ADMIN", "STAFF"] },
  { href: "/orders", label: "Orders", roles: ["SUPER_ADMIN", "STAFF"] },
  { href: "/stock", label: "Stock", roles: ["SUPER_ADMIN", "STAFF"] },
  { href: "/categories", label: "Categories", roles: ["SUPER_ADMIN", "STAFF"] },
  { href: "/heroes", label: "Heroes", roles: ["SUPER_ADMIN"] },
  { href: "/payments", label: "Payments", roles: ["SUPER_ADMIN"] },
];

/**
 * Role-aware sidebar. STAFF never sees the Heroes or Payments links; the
 * pages themselves also enforce the role server-side, so hiding the link is
 * navigation convenience, not the security boundary.
 */
export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r bg-card">
      <div className="flex h-16 items-center border-b px-6">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Nova<span className="text-orange-500">CodeForge</span>
          <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            ADMIN
          </span>
        </Link>
      </div>
      <nav className="flex flex-col gap-1 p-4" aria-label="Admin navigation">
        {visibleItems.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto border-t p-4">
        <p className="text-xs text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{role.replaceAll("_", " ")}</span>
        </p>
      </div>
    </aside>
  );
}
