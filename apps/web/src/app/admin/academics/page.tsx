"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Building2, Calendar, BookOpen, DoorOpen, Award } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { PageHeader, PageSkeleton, ErrorState } from "@/components/ui/states";

const TABS = ["Departments", "Years & Terms", "Classes & Sections", "Subjects", "Classrooms", "Grade Scales"] as const;

export default function AcademicsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Departments");
  const [deptOpen, setDeptOpen] = React.useState(false);
  const [subjectOpen, setSubjectOpen] = React.useState(false);
  const [roomOpen, setRoomOpen] = React.useState(false);
  const [deptForm, setDeptForm] = React.useState({ name: "", code: "", headName: "", description: "" });
  const [subForm, setSubForm] = React.useState({ departmentId: "", classId: "", name: "", code: "", credits: "3" });
  const [roomForm, setRoomForm] = React.useState({ name: "", building: "", capacity: "40" });

  const q = useQuery({
    queryKey: ["academics", "all"],
    queryFn: async () => {
      const [depts, years, classes, subjects, rooms, scales] = await Promise.all([
        api.get<Array<{ id: string; code: string; name: string; headName?: string; _count: { students: number; teachers: number; classes: number; subjects: number } }>>("/departments"),
        api.get<Array<{ id: string; name: string; startDate: string; endDate: string; isCurrent: boolean; terms: Array<{ id: string; name: string; startDate: string; endDate: string; isCurrent: boolean }> }>>("/academic-years"),
        api.get<Array<{ id: string; code: string; name: string; departmentId: string; department: { code: string }; sections: Array<{ id: string; name: string; capacity: number }>; _count: { students: number; subjects: number } }>>("/classes"),
        api.get<Array<{ id: string; code: string; name: string; credits: string; department: { code: string }; class: { code: string } }>>("/subjects"),
        api.get<Array<{ id: string; name: string; building?: string; capacity: number }>>("/classrooms"),
        api.get<Array<{ id: string; name: string; isDefault: boolean; gpaEnabled: boolean; bands: Array<{ id: string; label: string; minPercent: string; maxPercent: string; gradePoint: string | null; remark?: string }> }>>("/grade-scales"),
      ]);
      return { depts: depts.data, years: years.data, classes: classes.data, subjects: subjects.data, rooms: rooms.data, scales: scales.data };
    },
  });

  const createDept = useMutation({
    mutationFn: () => api.post("/departments", deptForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academics"] });
      setDeptOpen(false);
      setDeptForm({ name: "", code: "", headName: "", description: "" });
      toast.success("Department created");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const createSub = useMutation({
    mutationFn: () => api.post("/subjects", { ...subForm, credits: Number(subForm.credits) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academics"] });
      setSubjectOpen(false);
      setSubForm({ departmentId: "", classId: "", name: "", code: "", credits: "3" });
      toast.success("Subject added");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const createRoom = useMutation({
    mutationFn: () => api.post("/classrooms", { ...roomForm, capacity: Number(roomForm.capacity) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academics"] });
      setRoomOpen(false);
      setRoomForm({ name: "", building: "", capacity: "40" });
      toast.success("Classroom added");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  if (q.isLoading) return <PageSkeleton />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academic Structure"
        description="Configure departments, academic years, terms, classes, sections, subjects, classrooms, and grading scales."
        actions={
          <>
            {tab === "Departments" && <Button size="sm" onClick={() => setDeptOpen(true)}><Plus className="h-3.5 w-3.5" /> Add Department</Button>}
            {tab === "Subjects" && <Button size="sm" onClick={() => setSubjectOpen(true)}><Plus className="h-3.5 w-3.5" /> Add Subject</Button>}
            {tab === "Classrooms" && <Button size="sm" onClick={() => setRoomOpen(true)}><Plus className="h-3.5 w-3.5" /> Add Classroom</Button>}
          </>
        }
      />

      <div className="flex gap-1 overflow-x-auto border-b border-[var(--border)]">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t ? "border-[var(--primary)] text-[var(--primary)]" : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Departments" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {q.data.depts.map((d) => (
            <Card key={d.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                      <Building2 className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <CardTitle>{d.name}</CardTitle>
                      <CardDescription>{d.headName || "Head not assigned"}</CardDescription>
                    </div>
                  </div>
                  <Badge variant="primary">{d.code}</Badge>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[var(--surface-muted)] p-2"><p className="font-bold text-sm">{d._count.students}</p><p className="text-[var(--text-muted)]">Students</p></div>
                <div className="rounded-xl bg-[var(--surface-muted)] p-2"><p className="font-bold text-sm">{d._count.teachers}</p><p className="text-[var(--text-muted)]">Teachers</p></div>
                <div className="rounded-xl bg-[var(--surface-muted)] p-2"><p className="font-bold text-sm">{d._count.classes}</p><p className="text-[var(--text-muted)]">Classes</p></div>
                <div className="rounded-xl bg-[var(--surface-muted)] p-2"><p className="font-bold text-sm">{d._count.subjects}</p><p className="text-[var(--text-muted)]">Subjects</p></div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "Years & Terms" && (
        <div className="space-y-4">
          {q.data.years.map((y) => (
            <Card key={y.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4.5 w-4.5 text-[var(--primary)]" />
                  <div>
                    <CardTitle>{y.name}</CardTitle>
                    <CardDescription>{formatDate(y.startDate)} — {formatDate(y.endDate)}</CardDescription>
                  </div>
                </div>
                {y.isCurrent && <Badge variant="success">Current Year</Badge>}
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {y.terms.map((tm) => (
                  <div key={tm.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs">
                    <div>
                      <p className="font-semibold">{tm.name}</p>
                      <p className="text-[var(--text-muted)]">{formatDate(tm.startDate)} — {formatDate(tm.endDate)}</p>
                    </div>
                    {tm.isCurrent && <Badge variant="primary">Active Term</Badge>}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "Classes & Sections" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {q.data.classes.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{c.name}</CardTitle>
                  <Badge variant="primary">{c.code}</Badge>
                </div>
                <CardDescription>Dept: {c.department.code} • {c._count.students} students • {c._count.subjects} subjects</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {c.sections.map((s) => (
                  <Badge key={s.id} variant="neutral">Section {s.name} (Cap {s.capacity})</Badge>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "Subjects" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Class</th><th className="px-4 py-3">Credits</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {q.data.subjects.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono font-semibold"><BookOpen className="inline h-3.5 w-3.5 mr-1 text-[var(--primary)]" />{s.code}</td>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3">{s.department.code}</td>
                  <td className="px-4 py-3">{s.class.code}</td>
                  <td className="px-4 py-3">{s.credits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Classrooms" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {q.data.rooms.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <DoorOpen className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{r.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{r.building || "Main Campus"} • Capacity {r.capacity}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "Grade Scales" && (
        <div className="space-y-4">
          {q.data.scales.map((sc) => (
            <Card key={sc.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2">
                  <Award className="h-4.5 w-4.5 text-[var(--primary)]" />
                  <CardTitle>{sc.name}</CardTitle>
                </div>
                <div className="flex gap-2">
                  {sc.gpaEnabled && <Badge variant="info">GPA Enabled</Badge>}
                  {sc.isDefault && <Badge variant="success">Default Policy</Badge>}
                </div>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {sc.bands.map((b) => (
                  <div key={b.id} className="rounded-xl border border-[var(--border)] p-3 text-center text-xs">
                    <p className="text-base font-bold text-[var(--primary)]">{b.label}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{Number(b.minPercent)}–{Number(b.maxPercent)}%</p>
                    {b.gradePoint !== null && <p className="mt-0.5 text-[11px] font-semibold">GP: {Number(b.gradePoint)}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={deptOpen} onOpenChange={setDeptOpen}>
        <DialogContent title="Add Department">
          <div className="space-y-3">
            <div className="space-y-1"><Label>Name</Label><Input value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} /></div>
            <div className="space-y-1"><Label>Code</Label><Input value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} /></div>
            <div className="space-y-1"><Label>Head of Department</Label><Input value={deptForm.headName} onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDeptOpen(false)}>Cancel</Button>
              <Button loading={createDept.isPending} onClick={() => createDept.mutate()}>Create</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={subjectOpen} onOpenChange={setSubjectOpen}>
        <DialogContent title="Add Subject">
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Department</Label>
              <NativeSelect value={subForm.departmentId} onChange={(e) => setSubForm({ ...subForm, departmentId: e.target.value, classId: "" })}>
                <option value="">Select department</option>
                {q.data.depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Class</Label>
              <NativeSelect value={subForm.classId} onChange={(e) => setSubForm({ ...subForm, classId: e.target.value })}>
                <option value="">Select class</option>
                {q.data.classes.filter((c) => !subForm.departmentId || c.departmentId === subForm.departmentId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label>Subject Code</Label><Input value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} /></div>
              <div className="space-y-1"><Label>Credits</Label><Input type="number" step="0.5" value={subForm.credits} onChange={(e) => setSubForm({ ...subForm, credits: e.target.value })} /></div>
            </div>
            <div className="space-y-1"><Label>Subject Name</Label><Input value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSubjectOpen(false)}>Cancel</Button>
              <Button loading={createSub.isPending} onClick={() => createSub.mutate()}>Create</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={roomOpen} onOpenChange={setRoomOpen}>
        <DialogContent title="Add Classroom">
          <div className="space-y-3">
            <div className="space-y-1"><Label>Room Name</Label><Input value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} /></div>
            <div className="space-y-1"><Label>Building</Label><Input value={roomForm.building} onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })} /></div>
            <div className="space-y-1"><Label>Capacity</Label><Input type="number" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setRoomOpen(false)}>Cancel</Button>
              <Button loading={createRoom.isPending} onClick={() => createRoom.mutate()}>Create</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

