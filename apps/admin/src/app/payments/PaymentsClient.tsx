"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyPayment } from "@/lib/types";
import { formatINR, formatINRPrecise, formatMonth } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function PaymentsClient({ monthly }: { monthly: MonthlyPayment[] }) {
  const chartData = monthly.map((row) => ({
    month: row.month,
    label: formatMonth(row.month),
    total: row.totalRevenue,
    refunded: row.refundedAmount,
  }));

  const totals = monthly.reduce(
    (sum, row) => ({
      totalRevenue: sum.totalRevenue + row.totalRevenue,
      capturedCount: sum.capturedCount + row.capturedCount,
      refundedAmount: sum.refundedAmount + row.refundedAmount,
    }),
    { totalRevenue: 0, capturedCount: 0, refundedAmount: 0 },
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Monthly captured revenue</CardTitle>
          <CardDescription>Sum of CAPTURED payments per month.</CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payment data yet.</p>
          ) : (
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value: number) => formatINR(value)}
                    width={90}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatINRPrecise(Number(value)),
                      "Captured",
                    ]}
                    labelFormatter={(label) => String(label)}
                  />
                  <Bar dataKey="total" fill="#f97316" name="Captured" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Monthly breakdown</CardTitle>
          <CardDescription>Captured and refunded amounts per month.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {monthly.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No payment data yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right">Captured payments</TableHead>
                  <TableHead className="text-right">Captured revenue</TableHead>
                  <TableHead className="text-right">Refunded</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthly.map((row) => (
                  <TableRow key={row.month}>
                    <TableCell className="font-medium">{formatMonth(row.month)}</TableCell>
                    <TableCell className="text-right">{row.capturedCount}</TableCell>
                    <TableCell className="text-right">{formatINRPrecise(row.totalRevenue)}</TableCell>
                    <TableCell className="text-right">{formatINRPrecise(row.refundedAmount)}</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatINRPrecise(row.totalRevenue - row.refundedAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right">{totals.capturedCount}</TableCell>
                  <TableCell className="text-right">{formatINRPrecise(totals.totalRevenue)}</TableCell>
                  <TableCell className="text-right">{formatINRPrecise(totals.refundedAmount)}</TableCell>
                  <TableCell className="text-right">
                    {formatINRPrecise(totals.totalRevenue - totals.refundedAmount)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
