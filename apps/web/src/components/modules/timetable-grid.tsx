"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DAYS_OF_WEEK } from "@dhasara/shared";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

interface TimetableItem {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subject: { code: string; name: string };
  teacher: { fullName: string };
  classroom: { name: string };
  section: { name: string; class: { code: string } };
}

export function TimetableGrid({ canEdit = false }: { canEdit?: boolean }) {
  const queryClient = useQueryClient();
  const [sectionId, setSectionId] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    academicTermId: "",
    sectionId: "",
    subjectId: "",
    teacherId: "",
    classroomId: "",
    dayOfWeek: "1",
    startTime: "09:00",
    endTime: "10:00",
  });

  const refs = useQuery({
    queryKey: ["tt-refs", canEdit],
    queryFn: async () => {
      const [secs, subs, rooms, terms] = await Promise.all([
        api.get<Array<{ id: string; name: string; classId: string; class: { code: string } }>>("/sections"),
        api.get<Array<{ id: string; code: string; name: string; classId: string }>>("/subjects"),
        api.get<Array<{ id: string; name: string }>>("/classrooms"),
        api.get<Array<{ id: string; name: string; isCurrent: boolean }>>("/terms"),
      ]);
      const teachers = canEdit
        ? (await api.get<Array<{ id: string; fullName: string }>>("/teachers?pageSize=50")).data
        : [];
      return { secs: secs.data, subs: subs.data, rooms: rooms.data, terms: terms.data, teachers };
    },
    enabled: canEdit,
  });

  const ttQuery = useQuery({
    queryKey: ["timetable", sectionId],
    queryFn: async () => {
      const qs = sectionId ? `?sectionId=${sectionId}` : "";
      return (await api.get<TimetableItem[]>(`/timetable${qs}`)).data;
    },
  });

  const createMutation = useMutation({
    mutationFn: () => api.post("/timetable", { ...form, dayOfWeek: Number(form.dayOfWeek) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      setAddOpen(false);
      toast.success("Timetable period added (no conflicts)");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Schedule conflict detected"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/timetable/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      toast.success("Period removed");
    },
  });

  React.useEffect(() => {
    if (canEdit && refs.data && !sectionId && refs.data.secs[0]) {
      setSectionId(refs.data.secs[0].id);
      const cur = refs.data.terms.find((t) => t.isCurrent) ?? refs.data.terms[0];
      setForm((f) => ({
        ...f,
        academicTermId: cur?.id ?? "",
        sectionId: refs.data.secs[0].id,
        classroomId: refs.data.rooms[0]?.id ?? "",
        teacherId: refs.data.teachers[0]?.id ?? "",
      }));
    }
  }, [canEdit, refs.data, sectionId]);

  if (ttQuery.isLoading) return <PageSkeleton />;

  const entries = ttQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Weekly Timetable"
        description={canEdit ? "Backend-validated schedule preventing teacher, classroom, and section overlaps." : "Your assigned weekly lecture schedule."}
        actions={
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <NativeSelect value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="h-9 w-44 text-xs">
                {(refs.data?.secs ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.class.code} — Sec {s.name}</option>
                ))}
              </NativeSelect>
            )}
            {canEdit && (
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Period
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {DAYS_OF_WEEK.slice(0, 5).map((day) => {
          const dayEntries = entries.filter((e) => e.dayOfWeek === day.value);
          return (
            <Card key={day.value}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{day.label}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {dayEntries.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[var(--text-muted)]">No classes scheduled.</p>
                ) : (
                  dayEntries.map((e) => (
                    <div key={e.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[var(--primary)]">
                          {e.startTime} – {e.endTime}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(e.id)}
                            aria-label="Remove period"
                            className="text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 font-semibold text-[var(--text)]">{e.subject.code} — {e.subject.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{e.teacher.fullName}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{e.classroom.name} • {e.section.class.code}-{e.section.name}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {canEdit && (
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogContent title="Schedule Timetable Period" description="Server validates teacher, classroom, and section overlaps.">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Section</Label>
                  <NativeSelect value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })}>
                    {(refs.data?.secs ?? []).map((s) => <option key={s.id} value={s.id}>{s.class.code}-{s.name}</option>)}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Day</Label>
                  <NativeSelect value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
                    {DAYS_OF_WEEK.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </NativeSelect>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Subject</Label>
                <NativeSelect value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                  <option value="">Select subject</option>
                  {(refs.data?.subs ?? []).map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </NativeSelect>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Teacher</Label>
                  <NativeSelect value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                    {(refs.data?.teachers ?? []).map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Classroom</Label>
                  <NativeSelect value={form.classroomId} onChange={(e) => setForm({ ...form, classroomId: e.target.value })}>
                    {(refs.data?.rooms ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </NativeSelect>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1"><Label>Start Time</Label><Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></div>
                <div className="space-y-1"><Label>End Time</Label><Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button loading={createMutation.isPending} disabled={!form.subjectId} onClick={() => createMutation.mutate()}>Save Period</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export default function AdminTimetablePage() {
  return <TimetableGrid canEdit={true} />;
}
