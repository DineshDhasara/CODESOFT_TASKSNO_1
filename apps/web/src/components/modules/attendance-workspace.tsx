"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Download, FileText, Save } from "lucide-react";
import { toast } from "sonner";
import type { AttendanceStatus } from "@dhasara/shared";
import { api, ApiError, triggerDownload } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/states";

const STATUS_OPTS: AttendanceStatus[] = ["PRESENT", "ABSENT", "LATE", "EXCUSED"];

interface RosterStudent {
  id: string;
  admissionNumber: string;
  rollNumber?: string | null;
  fullName: string;
  status: AttendanceStatus;
  remarks: string;
}

export function AttendanceWorkspace({ isTeacher = false }: { isTeacher?: boolean }) {
  const queryClient = useQueryClient();
  const [sectionId, setSectionId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [termId, setTermId] = React.useState("");
  const [sessionDate, setSessionDate] = React.useState("2026-12-25");
  const [sessionSlot, setSessionSlot] = React.useState("PERIOD-1");
  const [topic, setTopic] = React.useState("");
  const [rows, setRows] = React.useState<RosterStudent[]>([]);

  const refs = useQuery({
    queryKey: ["attendance-refs", isTeacher],
    queryFn: async () => {
      if (isTeacher) {
        const [assigns, terms] = await Promise.all([
          api.get<Array<{ sectionId: string; subjectId: string; academicTermId: string; section: { name: string; class: { code: string } }; subject: { code: string; name: string } }>>("/teachers/me/assignments"),
          api.get<Array<{ id: string; name: string; isCurrent: boolean }>>("/terms"),
        ]);
        return {
          teacherAssignments: assigns.data,
          sections: Array.from(new Map(assigns.data.map((a) => [a.sectionId, { id: a.sectionId, label: `${a.section.class.code}-${a.section.name}`, classId: "" }])).values()),
          subjects: Array.from(new Map(assigns.data.map((a) => [a.subjectId, { id: a.subjectId, code: a.subject.code, name: a.subject.name, classId: "" }])).values()),
          terms: terms.data,
        };
      }
      const [secs, subs, terms] = await Promise.all([
        api.get<Array<{ id: string; name: string; classId: string; class: { code: string } }>>("/sections"),
        api.get<Array<{ id: string; code: string; name: string; classId: string }>>("/subjects"),
        api.get<Array<{ id: string; name: string; isCurrent: boolean }>>("/terms"),
      ]);
      return {
        teacherAssignments: null,
        sections: secs.data.map((s) => ({ id: s.id, label: `${s.class.code}-${s.name}`, classId: s.classId })),
        subjects: subs.data,
        terms: terms.data,
      };
    },
  });

  React.useEffect(() => {
    if (!refs.data) return;
    if (!termId) {
      const cur = refs.data.terms.find((t) => t.isCurrent) ?? refs.data.terms[0];
      if (cur) setTermId(cur.id);
    }
    if (!sectionId && refs.data.sections[0]) {
      setSectionId(refs.data.sections[0].id);
    }
  }, [refs.data, termId, sectionId]);

  const availableSubjects = React.useMemo(() => {
    if (!refs.data || !sectionId) return [];
    if (refs.data.teacherAssignments) {
      return refs.data.teacherAssignments
        .filter((a) => a.sectionId === sectionId)
        .map((a) => ({ id: a.subjectId, code: a.subject.code, name: a.subject.name }));
    }
    const sec = refs.data.sections.find((s) => s.id === sectionId);
    return refs.data.subjects.filter((s) => !sec?.classId || s.classId === sec.classId);
  }, [refs.data, sectionId]);

  React.useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.some((s) => s.id === subjectId)) {
      setSubjectId(availableSubjects[0].id);
    }
  }, [availableSubjects, subjectId]);

  const rosterQuery = useQuery({
    queryKey: ["attendance-roster", sectionId, subjectId, sessionDate, sessionSlot],
    queryFn: async () => {
      const params = new URLSearchParams({ sectionId, subjectId, sessionDate, sessionSlot });
      return (await api.get<{ isUpdate: boolean; topic: string; students: RosterStudent[] }>(`/attendance/roster?${params}`)).data;
    },
    enabled: Boolean(sectionId && subjectId && sessionDate),
  });

  React.useEffect(() => {
    if (rosterQuery.data) {
      setRows(rosterQuery.data.students);
      setTopic(rosterQuery.data.topic || "");
    }
  }, [rosterQuery.data]);

  const sessionsQuery = useQuery({
    queryKey: ["attendance-sessions"],
    queryFn: async () =>
      (await api.get<Array<{ id: string; sectionLabel: string; subjectCode: string; subjectName: string; sessionDate: string; sessionSlot: string; markedByName: string; counts: { present: number; absent: number; late: number; excused: number } }>>("/attendance/sessions")).data,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      api.post("/attendance/sessions", {
        sectionId,
        subjectId,
        academicTermId: termId,
        sessionDate,
        sessionSlot,
        topic: topic || null,
        records: rows.map((r) => ({ studentId: r.id, status: r.status, remarks: r.remarks || null })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-roster"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`Attendance saved for ${rows.length} students`);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Failed to save attendance"),
  });

  const markAllPresent = () => setRows((prev) => prev.map((r) => ({ ...r, status: "PRESENT" })));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance Management"
        description="Fast keyboard-friendly attendance marking. Policy: Late = 1.0x credit, Excused excluded from denominator."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => triggerDownload(`/attendance/analytics?format=csv${sectionId ? `&sectionId=${sectionId}` : ""}`, "attendance.csv")}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => triggerDownload(`/attendance/analytics?format=pdf${sectionId ? `&sectionId=${sectionId}` : ""}`, "attendance.pdf")}>
              <FileText className="h-3.5 w-3.5" /> Export PDF
            </Button>
          </>
        }
      />

      {/* Session Selector */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label>Class Section</Label>
            <NativeSelect value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="h-9 text-xs">
              {(refs.data?.sections ?? []).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Subject</Label>
            <NativeSelect value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-9 text-xs">
              {availableSubjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Date</Label>
            <Input type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} className="h-9 text-xs" />
          </div>
          <div className="space-y-1">
            <Label>Session Slot</Label>
            <NativeSelect value={sessionSlot} onChange={(e) => setSessionSlot(e.target.value)} className="h-9 text-xs">
              <option value="PERIOD-1">Period 1 (09:00)</option>
              <option value="PERIOD-2">Period 2 (10:15)</option>
              <option value="PERIOD-3">Period 3 (11:30)</option>
              <option value="PERIOD-4">Period 4 (14:00)</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Topic (Optional)</Label>
            <Input placeholder="Unit lecture topic" value={topic} onChange={(e) => setTopic(e.target.value)} className="h-9 text-xs" />
          </div>
        </CardContent>
      </Card>

      {/* Roster Table */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle>
              Student Roster {rosterQuery.data?.isUpdate && <Badge variant="info" className="ml-2">Updating Saved Session</Badge>}
            </CardTitle>
            <CardDescription>{rows.length} active students in selected section</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={markAllPresent} disabled={rows.length === 0}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Present
            </Button>
            <Button size="sm" loading={saveMutation.isPending} disabled={rows.length === 0 || !termId} onClick={() => saveMutation.mutate()}>
              <Save className="h-3.5 w-3.5" /> Save Attendance
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {rosterQuery.isLoading ? (
            <div className="space-y-2 p-5">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <div className="p-6"><EmptyState title="No students in roster" description="Select a class section with enrolled students." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Roll No</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {rows.map((r, idx) => (
                    <tr key={r.id} className="hover:bg-[var(--surface-muted)]/30">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--text-muted)]">{r.rollNumber || r.admissionNumber}</td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--text)]">{r.fullName}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1" role="group" aria-label={`Attendance status for ${r.fullName}`}>
                          {STATUS_OPTS.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, status: st } : x)))}
                              className={cn(
                                "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer",
                                r.status === st
                                  ? st === "PRESENT"
                                    ? "border-emerald-600 bg-emerald-600 text-white"
                                    : st === "ABSENT"
                                      ? "border-rose-600 bg-rose-600 text-white"
                                      : st === "LATE"
                                        ? "border-amber-500 bg-amber-500 text-white"
                                        : "border-sky-600 bg-sky-600 text-white"
                                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]",
                              )}
                            >
                              {st[0] + st.slice(1).toLowerCase()}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <Input
                          value={r.remarks}
                          placeholder="Optional note"
                          onChange={(e) => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, remarks: e.target.value } : x)))}
                          className="h-8 text-xs min-w-[160px]"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Sessions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Attendance Sessions</CardTitle>
          <CardDescription>Persisted session history</CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Slot</th>
                <th className="px-4 py-2.5">Section</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5">Summary</th>
                <th className="px-4 py-2.5">Marked By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(sessionsQuery.data ?? []).slice(0, 12).map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 font-medium">{formatDate(s.sessionDate)}</td>
                  <td className="px-4 py-2.5">{s.sessionSlot}</td>
                  <td className="px-4 py-2.5">{s.sectionLabel}</td>
                  <td className="px-4 py-2.5">{s.subjectCode} — {s.subjectName}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-emerald-600 font-semibold">P:{s.counts.present}</span>{" "}
                    <span className="text-amber-600 font-semibold">L:{s.counts.late}</span>{" "}
                    <span className="text-rose-600 font-semibold">A:{s.counts.absent}</span>{" "}
                    <span className="text-sky-600 font-semibold">E:{s.counts.excused}</span>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--text-muted)]">{s.markedByName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminAttendancePage() {
  return <AttendanceWorkspace isTeacher={false} />;
}
