"use client";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { api, triggerDownload } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui/states";

export default function StudentResultsPage() {
  const q = useQuery({
    queryKey: ["student", "results"],
    queryFn: async () =>
      (await api.get<Array<{ examId: string; examName: string; termName: string; gpaEnabled: boolean; overallPercentage: number | null; overallGpa: number | null; rows: Array<{ id: string; subjectCode: string; subjectName: string; maxMarks: number; marksObtained: number | null; isAbsent: boolean; percentage: number | null; grade: string | null; passed: boolean }> }>>("/results/student/me")).data,
  });
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div className="space-y-5">
      <PageHeader title="Published Results" description="Only administrator-published examination results appear here." />
      {(q.data ?? []).length === 0 ? (
        <EmptyState title="No published results yet" description="Results appear once reviewed and published by administration." />
      ) : (
        (q.data ?? []).map((ex) => (
          <Card key={ex.examId} className="overflow-hidden">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>{ex.examName}</CardTitle>
                <CardDescription>
                  {ex.termName}
                  {ex.overallPercentage !== null && ` • Overall: ${ex.overallPercentage.toFixed(2)}%`}
                  {ex.gpaEnabled && ex.overallGpa !== null && ` • GPA: ${ex.overallGpa.toFixed(2)}`}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => triggerDownload(`/results/report-card/${ex.examId}/me`, `report-card.pdf`)}>
                <Download className="h-3.5 w-3.5" /> Report Card PDF
              </Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
                  <tr><th className="px-4 py-2.5">Code</th><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Marks</th><th className="px-4 py-2.5">%</th><th className="px-4 py-2.5">Grade</th><th className="px-4 py-2.5">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {ex.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-mono">{r.subjectCode}</td>
                      <td className="px-4 py-2.5 font-medium">{r.subjectName}</td>
                      <td className="px-4 py-2.5">{r.isAbsent ? "AB" : `${r.marksObtained} / ${r.maxMarks}`}</td>
                      <td className="px-4 py-2.5">{r.percentage !== null ? `${r.percentage.toFixed(1)}%` : "—"}</td>
                      <td className="px-4 py-2.5 font-bold">{r.grade || "—"}</td>
                      <td className="px-4 py-2.5"><Badge variant={r.isAbsent ? "warning" : r.passed ? "success" : "error"}>{r.isAbsent ? "ABSENT" : r.passed ? "PASS" : "FAIL"}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

