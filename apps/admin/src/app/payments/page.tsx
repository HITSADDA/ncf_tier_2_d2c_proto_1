import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getMonthlyPayments } from "@/lib/api";
import { PaymentsClient } from "@/app/payments/PaymentsClient";

export default async function PaymentsPage() {
  const session = await auth();
  if (session?.user?.role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const monthly = await getMonthlyPayments();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="text-muted-foreground">
          Monthly payment totals. Only super admins can view these.
        </p>
      </div>
      <PaymentsClient monthly={monthly} />
    </div>
  );
}
