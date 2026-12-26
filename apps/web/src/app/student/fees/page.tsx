"use client";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { api, triggerDownload } from "@/lib/api";
import { formatDate, formatMoney, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

export default function StudentFeesPage() {
  const q = useQuery({
    queryKey: ["student", "invoices"],
    queryFn: async () =>
      (await api.get<Array<{ id: string; invoiceNumber: string; totalAmount: string; paidAmount: string; balanceAmount: string; dueDate: string; status: string; items: Array<{ id: string; description: string; lineTotal: string }>; allocations: Array<{ payment: { id: string; receiptNumber: string; amount: string; method: string; paidAt: string; isReversed: boolean } }> }>>("/fees/invoices?pageSize=20")).data,
  });
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div className="space-y-5">
      <PageHeader title="Fees & Receipts" description="View your fee invoices, remaining balances, and download official PDF payment receipts." />
      {(q.data ?? []).map((inv) => (
        <Card key={inv.id}>
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="font-mono">{inv.invoiceNumber}</CardTitle>
              <CardDescription>Due date: {formatDate(inv.dueDate)}</CardDescription>
            </div>
            <Badge variant={statusBadgeVariant(inv.status)}>{inv.status.replace(/_/g, " ")}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl bg-[var(--surface-muted)] p-3"><p className="text-[var(--text-muted)]">Total Invoice</p><p className="text-lg font-bold">{formatMoney(inv.totalAmount)}</p></div>
              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 p-3"><p className="text-[var(--text-muted)]">Total Paid</p><p className="text-lg font-bold text-emerald-600">{formatMoney(inv.paidAmount)}</p></div>
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-500/10 p-3"><p className="text-[var(--text-muted)]">Remaining Balance</p><p className="text-lg font-bold text-amber-600">{formatMoney(inv.balanceAmount)}</p></div>
            </div>
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] text-xs">
              {inv.items.map((it) => (
                <div key={it.id} className="flex justify-between px-3 py-2">
                  <span>{it.description}</span>
                  <span className="font-medium">{formatMoney(it.lineTotal)}</span>
                </div>
              ))}
            </div>
            {inv.allocations.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Payment Receipts</p>
                <div className="flex flex-wrap gap-2">
                  {inv.allocations.map((a) => (
                    <Button key={a.payment.id} variant="outline" size="sm" onClick={() => triggerDownload(`/fees/payments/${a.payment.id}/receipt`, `${a.payment.receiptNumber}.pdf`)}>
                      <FileText className="h-3.5 w-3.5" /> {a.payment.receiptNumber} — {formatMoney(a.payment.amount)}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

