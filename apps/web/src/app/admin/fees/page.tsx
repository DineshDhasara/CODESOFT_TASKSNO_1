"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, CreditCard, Download, FileText, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, triggerDownload } from "@/lib/api";
import { formatDate, formatMoney, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { ErrorState, PageHeader, Skeleton } from "@/components/ui/states";

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  subtotal: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  balanceAmount: string;
  dueDate: string;
  status: string;
  student: { id: string; admissionNumber: string; fullName: string; department: { code: string }; class: { code: string }; section: { name: string } };
  allocations: Array<{ payment: { id: string; receiptNumber: string; amount: string; method: string; paidAt: string; isReversed: boolean } }>;
}

export default function AdminFeesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [payInvoice, setPayInvoice] = React.useState<InvoiceItem | null>(null);
  const [payAmount, setPayAmount] = React.useState("");
  const [payMethod, setPayMethod] = React.useState("UPI");
  const [payRef, setPayRef] = React.useState("");
  const [reversePayId, setReversePayId] = React.useState<string | null>(null);
  const [reverseReason, setReverseReason] = React.useState("");

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("status")) setStatus(sp.get("status")!);
    }
  }, []);

  const invoicesQuery = useQuery({
    queryKey: ["invoices", page, search, status],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (search) params.set("search", search);
      if (status !== "ALL") params.set("status", status);
      return api.get<InvoiceItem[]>(`/fees/invoices?${params.toString()}`);
    },
  });

  const payMutation = useMutation({
    mutationFn: () =>
      api.post("/fees/payments", {
        invoiceId: payInvoice!.id,
        amount: payAmount,
        method: payMethod,
        referenceNumber: payRef || undefined,
        idempotencyKey: `ui-pay-${payInvoice!.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setPayInvoice(null);
      setPayAmount("");
      setPayRef("");
      toast.success("Payment recorded atomically & receipt generated");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Payment failed"),
  });

  const reverseMutation = useMutation({
    mutationFn: () => api.post(`/fees/payments/${reversePayId}/reverse`, { reason: reverseReason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setReversePayId(null);
      setReverseReason("");
      toast.success("Payment reversal recorded (ledger preserved)");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Reversal failed"),
  });

  const meta = invoicesQuery.data?.meta;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fees & Payment Tracking"
        description="Transactional INR fee ledger with decimal-safe balances, idempotent payments, printable PDF receipts, and audit-safe reversals."
        actions={
          <Button variant="outline" size="sm" onClick={() => triggerDownload("/fees/invoices/export", "invoices.csv")}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              placeholder="Search invoice, student name, or admission no..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-9 h-9 text-xs"
            />
          </div>
          <NativeSelect value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-9 w-44 text-xs">
            <option value="ALL">All Statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="PAID">Paid</option>
          </NativeSelect>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        {invoicesQuery.isLoading ? (
          <div className="space-y-2 p-5">{[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : invoicesQuery.isError ? (
          <div className="p-5"><ErrorState onRetry={() => invoicesQuery.refetch()} /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Paid</th>
                    <th className="px-4 py-3">Balance</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Receipts / Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {(invoicesQuery.data?.data ?? []).map((inv) => (
                    <tr key={inv.id} className="hover:bg-[var(--surface-muted)]/30">
                      <td className="px-4 py-3 font-mono font-semibold">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--text)]">{inv.student.fullName}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{inv.student.admissionNumber} • {inv.student.class.code}-{inv.student.section.name}</p>
                      </td>
                      <td className="px-4 py-3">{formatMoney(inv.totalAmount)}</td>
                      <td className="px-4 py-3 text-emerald-600 font-medium">{formatMoney(inv.paidAmount)}</td>
                      <td className="px-4 py-3 font-semibold">{formatMoney(inv.balanceAmount)}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{formatDate(inv.dueDate)}</td>
                      <td className="px-4 py-3"><Badge variant={statusBadgeVariant(inv.status)}>{inv.status.replace(/_/g, " ")}</Badge></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {Number(inv.balanceAmount) > 0 && inv.status !== "CANCELLED" && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setPayInvoice(inv);
                                setPayAmount(inv.balanceAmount);
                              }}
                            >
                              <CreditCard className="h-3.5 w-3.5" /> Record Pay
                            </Button>
                          )}
                          {inv.allocations.map((a) => (
                            <div key={a.payment.id} className="inline-flex items-center gap-0.5">
                              <Button
                                variant="outline"
                                size="sm"
                                title={a.payment.isReversed ? "Reversed receipt" : "Download PDF receipt"}
                                onClick={() => triggerDownload(`/fees/payments/${a.payment.id}/receipt`)}
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span className={a.payment.isReversed ? "line-through text-rose-500" : ""}>{a.payment.receiptNumber.slice(-5)}</span>
                              </Button>
                              {!a.payment.isReversed && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="Reverse payment"
                                  onClick={() => setReversePayId(a.payment.id)}
                                >
                                  <RotateCcw className="h-3.5 w-3.5 text-rose-500" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && (
              <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)]">
                <span>Page {meta.page} of {meta.totalPages} ({meta.total} invoices)</span>
                <div className="flex gap-1.5">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-3.5 w-3.5" /> Prev</Button>
                  <Button variant="outline" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Record Payment Modal */}
      <Dialog open={Boolean(payInvoice)} onOpenChange={(o) => !o && setPayInvoice(null)}>
        <DialogContent
          title={`Record Payment — ${payInvoice?.invoiceNumber}`}
          description={`Student: ${payInvoice?.student.fullName} • Remaining balance: ${formatMoney(payInvoice?.balanceAmount)}`}
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Amount (INR)</Label>
              <Input type="number" step="0.01" min="0.01" max={payInvoice?.balanceAmount} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Payment Method</Label>
              <NativeSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="CHEQUE">Cheque</option>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Reference / Transaction ID</Label>
              <Input placeholder="Optional UTR / receipt ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPayInvoice(null)}>Cancel</Button>
              <Button loading={payMutation.isPending} disabled={!payAmount || Number(payAmount) <= 0} onClick={() => payMutation.mutate()}>
                Confirm Payment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reversal Modal */}
      <Dialog open={Boolean(reversePayId)} onOpenChange={(o) => !o && setReversePayId(null)}>
        <DialogContent title="Reverse Payment Transaction" description="Creates an immutable reversal record instead of deleting financial history.">
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Reason for Reversal *</Label>
              <Input placeholder="e.g., Duplicate manual entry / bounced cheque" value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setReversePayId(null)}>Cancel</Button>
              <Button variant="danger" loading={reverseMutation.isPending} disabled={reverseReason.length < 5} onClick={() => reverseMutation.mutate()}>
                Confirm Reversal
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

