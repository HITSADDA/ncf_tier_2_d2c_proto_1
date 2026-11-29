import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";

export function Header({ userName, userEmail }: { userName: string; userEmail: string }) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-6">
      <p className="text-sm font-medium">Tier 2 D2C — Store Admin</p>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <p className="text-sm font-medium leading-none">{userName}</p>
          <p className="mt-1 text-xs leading-none text-muted-foreground">{userEmail}</p>
        </div>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <Button variant="outline" size="sm" type="submit">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
