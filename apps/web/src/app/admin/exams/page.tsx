"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, CheckCircle2, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { formatDate, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { ErrorState, PageHeader, PageSkeleton } from "@/components/ui/states";

interface ExamItem {
  id: string;
  name: string;
  type: string;
  status: string;
  startDate: string;
  endDate: string;
  description?: string | null;
  academicTerm: { name: string };
  subjects: Array<{
    id: string;
    examDate: string;
    startTime: string;
    endTime: string;
    maxMarks: string;
    passingMarks: string;
    subject: { code: string; name: string };
    section: { name: string; class: { code: string } };
    invigilator?: { fullName: string } | null;
    _count: { results: number };
  }>;
}

export default function AdminExamsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    type: "MIDTERM",
    academicTermId: "",
    startDate: "2027-02-01",
    endDate: "2027-02-10",
    description: "",
  });

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("new=1")) setCreateOpen(true);
  }, []);

  const termsQuery = useQuery({
    queryKey: ["terms"],
    queryFn: async () => (await api.get<Array<{ id: string; name: string; isCurrent: boolean }>>("/terms")).data,
  });

  const examsQuery = useQuery({
    queryKey: ["exams"],
    queryFn: async () => (await api.get<ExamItem[]>("/exams")).data,
  });

  React.useEffect(() => {
    const cur = termsQuery.data?.find((t) => t.isCurrent) ?? termsQuery.data?.[0];
    if (cur && !form.academicTermId) setForm((f) => ({ ...f, academicTermId: cur.id }));
  }, [termsQuery.data, form.academicTermId]);

  const createMutation = useMutation({
    mutationFn: () => api.post("/exams", form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      setCreateOpen(false);
      toast.success("Examination created as DRAFT");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed to create exam"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/exams/${id}/status`, { status }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["exams"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(vars.status === "PUBLISHED" ? "Results published and students notified!" : `Exam moved to ${vars.status}`);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed to update status"),
  });

  if (examsQuery.isLoading) return <PageSkeleton />;
  if (examsQuery.isError) return <ErrorState onRetry={() => examsQuery.refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Examination Management"
        description="Schedule examinations, review draft marks, and control official result publication."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Create Examination
          </Button>
        }
      />

      <div className="space-y-4">
        {(examsQuery.data ?? []).map((ex) => (
          <Card key={ex.id}>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>{ex.name}</CardTitle>
                  <Badge variant={statusBadgeVariant(ex.status)}>{ex.status}</Badge>
                  <Badge variant="primary">{ex.type}</Badge>
                </div>
                <CardDescription className="mt-1">
                  {ex.academicTerm.name} • {formatDate(ex.startDate)} – {formatDate(ex.endDate)}
                  {ex.description ? ` • ${ex.description}` : ""}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {ex.status === "DRAFT" && (
                  <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: ex.id, status: "SCHEDULED" })}>
                    <CalendarClock className="h-3.5 w-3.5" /> Publish Schedule
                  </Button>
                )}
                {ex.status !== "PUBLISHED" && (
                  <Button size="sm" variant="success" onClick={() => statusMutation.mutate({ id: ex.id, status: "PUBLISHED" })}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Publish Results
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Section</th>
                    <th className="px-4 py-2.5">Max / Pass</th>
                    <th className="px-4 py-2.5">Results Entered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {ex.subjects.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-[var(--text-muted)]">No subject papers scheduled yet.</td></tr>
                  ) : (
                    ex.subjects.map((sub) => (
                      <tr key={sub.id}>
                        <td className="px-4 py-2.5 font-medium">{formatDate(sub.examDate)}</td>
                        <td className="px-4 py-2.5">{sub.startTime} – {sub.endTime}</td>
                        <td className="px-4 py-2.5">{sub.subject.code} — {sub.subject.name}</td>
                        <td className="px-4 py-2.5">{sub.section.class.code}-{sub.section.name}</td>
                        <td className="px-4 py-2.5">{Number(sub.maxMarks)} / {Number(sub.passingMarks)}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant={sub._count.results > 0 ? "success" : "neutral"}>
                            {sub._count.results} entries
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent title="Create Examination">
          <div className="space-y-3">
            <div className="space-y-1"><Label>Exam Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Unit Test II — 2027" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Type</Label>
                <NativeSelect value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="INTERNAL">Internal</option>
                  <option value="MIDTERM">Midterm</option>
                  <option value="SEMESTER">Semester</option>
                  <option value="PRACTICAL">Practical</option>
                  <option value="FINAL">Final</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Academic Term</Label>
                <NativeSelect value={form.academicTermId} onChange={(e) => setForm({ ...form, academicTermId: e.target.value })}>
                  {(termsQuery.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label>Start Date</Label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
              <div className="space-y-1"><Label>End Date</Label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button loading={createMutation.isPending} disabled={!form.name} onClick={() => createMutation.mutate()}>Create Exam</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

