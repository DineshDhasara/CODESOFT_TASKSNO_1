"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatDate, statusBadgeVariant } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

export default function StudentAttendancePage() {
  const q = useQuery({
    queryKey: ["student", "attendance"],
    queryFn: async () =>
      (await api.get<{
        policy: { lowThresholdPercent: number; lateWeight: number; excludeExcused: boolean };
        overall: { present: number; absent: number; late: number; excused: number; percentage: number | null; isLowAttendance: boolean };
        bySubject: Array<{ code: string; name: string; present: number; absent: number; late: number; excused: number; percentage: number | null; isLowAttendance: boolean }>;
        recentRecords: Array<{ id: string; date: string; slot: string; subjectCode: string; subjectName: string; status: string; remarks?: string | null }>;
      }>("/attendance/my-summary")).data,
  });
  if (q.isLoading || !q.data) return <PageSkeleton />;
  const d = q.data;
  return (
    <div className="space-y-5">
      <PageHeader
        title="My Attendance"
        description={`Threshold: ${d.policy.lowThresholdPercent}% • Late weight: ${d.policy.lateWeight} • Excused excluded: ${d.policy.excludeExcused ? "Yes" : "No"}`}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-[var(--text-muted)]">Overall Rate</p><p className="text-2xl font-bold">{d.overall.percentage !== null ? `${d.overall.percentage.toFixed(1)}%` : "N/A"}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-[var(--text-muted)]">Present</p><p className="text-2xl font-bold text-emerald-600">{d.overall.present}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-[var(--text-muted)]">Late / Excused</p><p className="text-2xl font-bold text-amber-600">{d.overall.late} / {d.overall.excused}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-[var(--text-muted)]">Absent</p><p className="text-2xl font-bold text-rose-600">{d.overall.absent}</p></CardContent></Card>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {d.bySubject.map((s) => (
          <Card key={s.code}>
            <CardContent className="p-4">
              <div className="flex justify-between"><span className="font-mono text-xs">{s.code}</span><Badge variant={s.isLowAttendance ? "error" : "success"}>{s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "N/A"}</Badge></div>
              <p className="mt-1 font-semibold text-sm">{s.name}</p>
              <p className="text-xs text-[var(--text-muted)]">P:{s.present} • L:{s.late} • E:{s.excused} • A:{s.absent}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="overflow-x-auto">
        <CardHeader><CardTitle>Attendance Log</CardTitle><CardDescription>Most recent recorded sessions</CardDescription></CardHeader>
        <table className="w-full text-left text-xs">
          <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
            <tr><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">Slot</th><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Remarks</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {d.recentRecords.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5">{formatDate(r.date)}</td>
                <td className="px-4 py-2.5">{r.slot}</td>
                <td className="px-4 py-2.5">{r.subjectCode} — {r.subjectName}</td>
                <td className="px-4 py-2.5"><Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-2.5 text-[var(--text-muted)]">{r.remarks || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

