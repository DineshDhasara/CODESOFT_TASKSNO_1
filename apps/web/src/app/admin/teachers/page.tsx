"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Search, UserPlus, Link2, Eye } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { getInitials, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, SheetContent } from "@/components/ui/dialog";
import { EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui/states";

interface TeacherRow {
  id: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  designation: string;
  qualification: string;
  joiningDate: string;
  employmentStatus: string;
  department: { id: string; code: string; name: string };
  assignments: Array<{
    id: string;
    isClassTeacher: boolean;
    subject: { id: string; code: string; name: string };
    section: { id: string; name: string; class: { code: string; name: string } };
  }>;
  _count: { assignments: number; timetableEntries: number };
}

export default function TeachersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [assignTeacher, setAssignTeacher] = React.useState<TeacherRow | null>(null);
  const [viewTeacher, setViewTeacher] = React.useState<TeacherRow | null>(null);
  const [assignSubjectId, setAssignSubjectId] = React.useState("");
  const [assignSectionId, setAssignSectionId] = React.useState("");
  const [assignTermId, setAssignTermId] = React.useState("");

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("new=1")) {
      setAddOpen(true);
    }
  }, []);

  const refs = useQuery({
    queryKey: ["academics", "teacher-refs"],
    queryFn: async () => {
      const [d, sub, sec, t] = await Promise.all([
        api.get<Array<{ id: string; code: string; name: string }>>("/departments"),
        api.get<Array<{ id: string; code: string; name: string; classId: string }>>("/subjects"),
        api.get<Array<{ id: string; name: string; classId: string; class: { code: string; name: string } }>>("/sections"),
        api.get<Array<{ id: string; name: string; isCurrent: boolean }>>("/terms"),
      ]);
      return { departments: d.data, subjects: sub.data, sections: sec.data, terms: t.data };
    },
  });

  const teachersQuery = useQuery({
    queryKey: ["teachers", search, departmentId],
    queryFn: async () => {
      const params = new URLSearchParams({ pageSize: "50" });
      if (search) params.set("search", search);
      if (departmentId) params.set("departmentId", departmentId);
      return api.get<TeacherRow[]>(`/teachers?${params.toString()}`);
    },
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      api.post("/teachers/assignments", {
        teacherId: assignTeacher!.id,
        subjectId: assignSubjectId,
        sectionId: assignSectionId,
        academicTermId: assignTermId,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teachers"] });
      setAssignTeacher(null);
      setAssignSubjectId("");
      setAssignSectionId("");
      toast.success("Teacher assigned to subject & section");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Assignment failed"),
  });

  const form = useForm({
    defaultValues: {
      employeeId: "",
      fullName: "",
      email: "",
      phone: "",
      departmentId: "",
      designation: "Assistant Professor",
      qualification: "M.Tech",
      joiningDate: new Date().toISOString().slice(0, 10),
    },
  });

  const createMutation = useMutation({
    mutationFn: (v: Record<string, string>) => api.post("/teachers", v),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teachers"] });
      setAddOpen(false);
      form.reset();
      toast.success("Teacher account created");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Creation failed"),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teacher Management"
        description="Manage faculty directory, department allocations, subject assignments, and teaching workloads."
        actions={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" /> Add Teacher
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              placeholder="Search by name, employee ID, or designation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
          <NativeSelect
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="h-9 w-48 text-xs"
          >
            <option value="">All Departments</option>
            {(refs.data?.departments ?? []).map((d) => (
              <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
            ))}
          </NativeSelect>
        </CardContent>
      </Card>

      {teachersQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : teachersQuery.isError ? (
        <ErrorState onRetry={() => teachersQuery.refetch()} />
      ) : (teachersQuery.data?.data ?? []).length === 0 ? (
        <EmptyState title="No teachers found" description="Try another filter or add a new faculty member." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(teachersQuery.data?.data ?? []).map((t) => (
            <Card key={t.id} className="flex flex-col justify-between">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary)]">
                      {getInitials(t.fullName)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text)]">{t.fullName}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">{t.designation}</p>
                    </div>
                  </div>
                  <Badge variant={statusBadgeVariant(t.employmentStatus)}>{t.employmentStatus}</Badge>
                </div>

                <div className="space-y-1 text-xs text-[var(--text-muted)]">
                  <p><strong className="text-[var(--text)]">{t.employeeId}</strong> • {t.department.code}</p>
                  <p className="truncate">{t.qualification}</p>
                  <p>{t._count.assignments} subject assignments • {t._count.timetableEntries} weekly periods</p>
                </div>

                <div className="flex flex-wrap gap-1">
                  {t.assignments.slice(0, 3).map((a) => (
                    <Badge key={a.id} variant="primary">{a.subject.code} ({a.section.class.code}-{a.section.name})</Badge>
                  ))}
                  {t.assignments.length > 3 && <Badge variant="neutral">+{t.assignments.length - 3}</Badge>}
                </div>

                <div className="flex gap-2 pt-1">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setViewTeacher(t)}>
                    <Eye className="h-3.5 w-3.5" /> Details
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setAssignTeacher(t);
                      const cur = refs.data?.terms.find((tm) => tm.isCurrent) ?? refs.data?.terms[0];
                      setAssignTermId(cur?.id ?? "");
                    }}
                  >
                    <Link2 className="h-3.5 w-3.5" /> Assign
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Teacher Slide-over Detail Panel */}
      <Dialog open={Boolean(viewTeacher)} onOpenChange={(o) => !o && setViewTeacher(null)}>
        <SheetContent
          title={viewTeacher?.fullName}
          description={`${viewTeacher?.employeeId} • ${viewTeacher?.designation}`}
        >
          {viewTeacher && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl bg-[var(--surface-muted)] p-3.5 space-y-1">
                <p><strong>Email:</strong> {viewTeacher.email}</p>
                <p><strong>Phone:</strong> {viewTeacher.phone || "—"}</p>
                <p><strong>Department:</strong> {viewTeacher.department.name}</p>
                <p><strong>Qualification:</strong> {viewTeacher.qualification}</p>
              </div>
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Assigned Subjects & Classes
                </h4>
                <div className="space-y-2">
                  {viewTeacher.assignments.length === 0 ? (
                    <p className="text-[var(--text-muted)]">No assignments yet.</p>
                  ) : (
                    viewTeacher.assignments.map((a) => (
                      <div key={a.id} className="rounded-xl border border-[var(--border)] p-3">
                        <p className="font-semibold text-[var(--text)]">{a.subject.code} — {a.subject.name}</p>
                        <p className="text-[var(--text-muted)]">
                          {a.section.class.name} • Section {a.section.name}
                          {a.isClassTeacher ? " • Class Teacher" : ""}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Dialog>

      {/* Assign Subject Modal */}
      <Dialog open={Boolean(assignTeacher)} onOpenChange={(o) => !o && setAssignTeacher(null)}>
        <DialogContent
          title={`Assign ${assignTeacher?.fullName ?? "Teacher"}`}
          description="Subject and section must belong to the same class."
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Academic Term</Label>
              <NativeSelect value={assignTermId} onChange={(e) => setAssignTermId(e.target.value)}>
                <option value="">Select term</option>
                {(refs.data?.terms ?? []).map((tm) => <option key={tm.id} value={tm.id}>{tm.name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Subject</Label>
              <NativeSelect
                value={assignSubjectId}
                onChange={(e) => {
                  setAssignSubjectId(e.target.value);
                  setAssignSectionId("");
                }}
              >
                <option value="">Select subject</option>
                {(refs.data?.subjects ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Class Section</Label>
              <NativeSelect value={assignSectionId} onChange={(e) => setAssignSectionId(e.target.value)}>
                <option value="">Select section</option>
                {(refs.data?.sections ?? [])
                  .filter((sec) => {
                    const sub = refs.data?.subjects.find((s) => s.id === assignSubjectId);
                    return !sub || sec.classId === sub.classId;
                  })
                  .map((sec) => (
                    <option key={sec.id} value={sec.id}>{sec.class.code} — Section {sec.name}</option>
                  ))}
              </NativeSelect>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAssignTeacher(null)}>Cancel</Button>
              <Button
                disabled={!assignSubjectId || !assignSectionId || !assignTermId}
                loading={assignMutation.isPending}
                onClick={() => assignMutation.mutate()}
              >
                Save Assignment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Teacher Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent title="Add Faculty Member" description="Creates a teacher account with role-restricted permissions.">
          <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label>Employee ID *</Label><Input required placeholder="EMP-1020" {...form.register("employeeId")} /></div>
            <div className="space-y-1"><Label>Full Name *</Label><Input required placeholder="Dr. Ravi Menon" {...form.register("fullName")} /></div>
            <div className="space-y-1"><Label>Email *</Label><Input required type="email" {...form.register("email")} /></div>
            <div className="space-y-1"><Label>Phone</Label><Input {...form.register("phone")} /></div>
            <div className="space-y-1">
              <Label>Department *</Label>
              <NativeSelect required {...form.register("departmentId")}>
                <option value="">Select department</option>
                {(refs.data?.departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </NativeSelect>
            </div>
            <div className="space-y-1"><Label>Designation *</Label><Input required {...form.register("designation")} /></div>
            <div className="space-y-1"><Label>Qualification *</Label><Input required {...form.register("qualification")} /></div>
            <div className="space-y-1"><Label>Joining Date *</Label><Input required type="date" {...form.register("joiningDate")} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" loading={createMutation.isPending}>Create Teacher</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

