"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Download } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, triggerDownload } from "@/lib/api";
import { statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/states";

interface MarksRow {
  studentId: string;
  admissionNumber: string;
  rollNumber?: string | null;
  fullName: string;
  marksObtained: number | null;
  isAbsent: boolean;
  percentage: number | null;
  grade: string | null;
  gradePoint: number | null;
  passed: boolean;
  status: string;
  remarks: string;
}

export function MarksEntryWorkspace({ title = "Marks & Results Management" }: { title?: string }) {
  const queryClient = useQueryClient();
  const [examId, setExamId] = React.useState("");
  const [examSubjectId, setExamSubjectId] = React.useState("");
  const [rows, setRows] = React.useState<MarksRow[]>([]);

  const examsQuery = useQuery({
    queryKey: ["exams"],
    queryFn: async () =>
      (await api.get<Array<{ id: string; name: string; status: string; subjects: Array<{ id: string; maxMarks: string; passingMarks: string; subject: { code: string; name: string }; section: { name: string; class: { code: string } } }> }>>("/exams")).data,
  });

  React.useEffect(() => {
    if (examsQuery.data?.length && !examId) {
      setExamId(examsQuery.data[0].id);
    }
  }, [examsQuery.data, examId]);

  const selectedExam = examsQuery.data?.find((e) => e.id === examId);

  React.useEffect(() => {
    if (selectedExam?.subjects.length && !selectedExam.subjects.some((s) => s.id === examSubjectId)) {
      setExamSubjectId(selectedExam.subjects[0].id);
    }
  }, [selectedExam, examSubjectId]);

  const sheetQuery = useQuery({
    queryKey: ["results-sheet", examSubjectId],
    queryFn: async () =>
      (await api.get<{ examSubject: { id: string; examId: string; examName: string; examStatus: string; subjectCode: string; subjectName: string; sectionLabel: string; maxMarks: number; passingMarks: number }; rows: MarksRow[] }>(`/results/sheet/${examSubjectId}`)).data,
    enabled: Boolean(examSubjectId),
  });

  React.useEffect(() => {
    if (sheetQuery.data) setRows(sheetQuery.data.rows);
  }, [sheetQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.post<{ savedCount: number }>("/results/marks", {
        examSubjectId,
        entries: rows.map((r) => ({
          studentId: r.studentId,
          marksObtained: r.isAbsent ? null : r.marksObtained,
          isAbsent: r.isAbsent,
          remarks: r.remarks || null,
        })),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["results-sheet", examSubjectId] });
      toast.success(`Saved ${res.data.savedCount} mark record(s)`);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed to save marks"),
  });

  const meta = sheetQuery.data?.examSubject;

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        description="Spreadsheet-style bulk marks entry. Absent students are strictly distinguished from zero marks."
        actions={
          <Button size="sm" loading={saveMutation.isPending} disabled={rows.length === 0 || !examSubjectId} onClick={() => saveMutation.mutate()}>
            <Save className="h-3.5 w-3.5" /> Save Marks
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Examination</Label>
            <NativeSelect value={examId} onChange={(e) => { setExamId(e.target.value); setExamSubjectId(""); }} className="h-9 text-xs">
              {(examsQuery.data ?? []).map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.status})</option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Subject Paper &amp; Section</Label>
            <NativeSelect value={examSubjectId} onChange={(e) => setExamSubjectId(e.target.value)} className="h-9 text-xs">
              {(selectedExam?.subjects ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject.code} — {s.subject.name} ({s.section.class.code}-{s.section.name})
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle>
              {meta ? `${meta.subjectCode} — ${meta.subjectName} (${meta.sectionLabel})` : "Select an examination paper"}
            </CardTitle>
            {meta && (
              <CardDescription>
                Max marks: {meta.maxMarks} • Passing marks: {meta.passingMarks} • Exam status: {meta.examStatus}
              </CardDescription>
            )}
          </div>
          {meta && <Badge variant={statusBadgeVariant(meta.examStatus)}>{meta.examStatus}</Badge>}
        </CardHeader>
        <CardContent className="p-0">
          {sheetQuery.isLoading ? (
            <div className="space-y-2 p-5">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : sheetQuery.isError ? (
            <div className="p-6"><EmptyState title="Not authorized or unavailable" description="You can only enter marks for subjects and sections assigned to you." /></div>
          ) : rows.length === 0 ? (
            <div className="p-6"><EmptyState title="No students loaded" description="Choose an examination and subject paper above." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Roll No</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5 w-28">Marks (0–{meta?.maxMarks})</th>
                    <th className="px-4 py-2.5 w-20 text-center">Absent</th>
                    <th className="px-4 py-2.5">% / Grade</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {rows.map((r, idx) => (
                    <tr key={r.studentId}>
                      <td className="px-4 py-2 font-mono text-[11px] text-[var(--text-muted)]">{r.rollNumber || r.admissionNumber}</td>
                      <td className="px-4 py-2 font-semibold">{r.fullName}</td>
                      <td className="px-4 py-2">
                        <Input
                          type="number"
                          min={0}
                          max={meta?.maxMarks ?? 100}
                          disabled={r.isAbsent}
                          value={r.marksObtained ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? null : Number(e.target.value);
                            setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, marksObtained: val } : x)));
                          }}
                          className="h-8 text-xs"
                        />
                      </td>
                      <td className="px-4 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Mark ${r.fullName} absent`}
                          checked={r.isAbsent}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, isAbsent: e.target.checked, marksObtained: e.target.checked ? null : x.marksObtained } : x,
                              ),
                            )
                          }
                          className="h-4 w-4 accent-[#EF4444]"
                        />
                      </td>
                      <td className="px-4 py-2">
                        {r.isAbsent ? (
                          <Badge variant="warning">AB</Badge>
                        ) : r.percentage !== null ? (
                          <span className="font-medium">{r.percentage.toFixed(1)}% ({r.grade || "—"})</span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge>
                      </td>
                      <td className="px-4 py-2">
                        {meta && (
                          <Button variant="ghost" size="sm" onClick={() => triggerDownload(`/results/report-card/${meta.examId}/${r.studentId}`)}>
                            <Download className="h-3.5 w-3.5" /> PDF
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminResultsPage() {
  return <MarksEntryWorkspace title="Marks & Results Management" />;
}
