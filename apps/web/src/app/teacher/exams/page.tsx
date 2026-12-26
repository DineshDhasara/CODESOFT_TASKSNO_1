"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatDate, statusBadgeVariant } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

export default function TeacherExamsPage() {
  const q = useQuery({
    queryKey: ["teacher-exams"],
    queryFn: async () =>
      (await api.get<Array<{ id: string; name: string; type: string; status: string; startDate: string; endDate: string; subjects: Array<{ id: string; examDate: string; startTime: string; endTime: string; subject: { code: string; name: string }; section: { name: string; class: { code: string } } }> }>>("/exams")).data,
  });
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div className="space-y-5">
      <PageHeader title="Examinations" description="Examination schedules relevant to your assigned classes." />
      {(q.data ?? []).map((ex) => (
        <Card key={ex.id}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div><CardTitle>{ex.name}</CardTitle><CardDescription>{formatDate(ex.startDate)} – {formatDate(ex.endDate)}</CardDescription></div>
            <Badge variant={statusBadgeVariant(ex.status)}>{ex.status}</Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {ex.subjects.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between rounded-xl border border-[var(--border)] p-3">
                <span className="font-semibold">{s.subject.code} — {s.subject.name} ({s.section.class.code}-{s.section.name})</span>
                <span className="text-[var(--text-muted)]">{formatDate(s.examDate)} • {s.startTime}–{s.endTime}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

