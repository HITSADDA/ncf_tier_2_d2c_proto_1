import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="text-sm text-neutral-600">
          © {new Date().getFullYear()} Nova Code Forge. All rights reserved.
        </p>
        <nav className="flex gap-4 text-sm text-neutral-600">
          <Link href="/products" className="hover:text-orange-600">
            Shop
          </Link>
          <Link href="/orders" className="hover:text-orange-600">
            My Orders
          </Link>
          <Link href="/login" className="hover:text-orange-600">
            Login
          </Link>
        </nav>
      </div>
    </footer>
  );
}
