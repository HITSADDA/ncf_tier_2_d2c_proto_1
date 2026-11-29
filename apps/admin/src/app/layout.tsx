import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "NovaCodeForge Admin",
  description: "Admin dashboard for the Nova Code Forge Tier 2 D2C store.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await auth();

  // The login page renders without the admin shell; middleware already
  // redirects unauthenticated users there, so a missing session here only
  // happens on /login itself.
  if (!session?.user) {
    return (
      <html lang="en">
        <body className="min-h-screen bg-background font-sans text-foreground antialiased">
          {children}
        </body>
      </html>
    );
  }

  const role = session.user.role;
  if (role !== "SUPER_ADMIN" && role !== "STAFF") {
    redirect("/login");
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <div className="flex min-h-screen">
          <Sidebar role={role} />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header
              userName={session.user.name ?? session.user.email ?? "Admin"}
              userEmail={session.user.email ?? ""}
            />
            <main className="flex-1 p-6">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
