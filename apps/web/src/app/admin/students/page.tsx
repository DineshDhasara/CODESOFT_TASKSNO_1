"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
  type VisibilityState,
} from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import {
  Search,
  UserPlus,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  Eye,
  Archive,
  RotateCcw,
  SlidersHorizontal,
  ArrowUpRight,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, triggerDownload } from "@/lib/api";
import { formatDate, getInitials, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui/states";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

interface StudentRow {
  id: string;
  admissionNumber: string;
  fullName: string;
  email: string;
  phone?: string | null;
  rollNumber?: string | null;
  status: string;
  admissionDate: string;
  archivedAt?: string | null;
  department: { id: string; code: string; name: string };
  class: { id: string; code: string; name: string };
  section: { id: string; name: string };
}

interface AcademicRefs {
  departments: Array<{ id: string; code: string; name: string }>;
  classes: Array<{ id: string; code: string; name: string; departmentId: string; sections: Array<{ id: string; name: string }> }>;
  years: Array<{ id: string; name: string; isCurrent: boolean }>;
}

export default function StudentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [selectedIds, setSelectedIds] = React.useState<Record<string, boolean>>({});
  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [promoteOpen, setPromoteOpen] = React.useState(false);
  const [csvFile, setCsvFile] = React.useState<File | null>(null);
  const [promoteYearId, setPromoteYearId] = React.useState("");
  const [promoteClassId, setPromoteClassId] = React.useState("");
  const [promoteSectionId, setPromoteSectionId] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("new=1")) {
      setAddOpen(true);
    }
  }, []);

  const refsQuery = useQuery({
    queryKey: ["academics", "refs-for-students"],
    queryFn: async () => {
      const [d, c, y] = await Promise.all([
        api.get<AcademicRefs["departments"]>("/departments"),
        api.get<AcademicRefs["classes"]>("/classes"),
        api.get<AcademicRefs["years"]>("/academic-years"),
      ]);
      return { departments: d.data, classes: c.data, years: y.data };
    },
  });

  const studentsQuery = useQuery({
    queryKey: ["students", page, debouncedSearch, departmentId, status],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (departmentId) params.set("departmentId", departmentId);
      if (status !== "ALL") params.set("status", status);
      if (status === "ARCHIVED") params.set("includeArchived", "true");
      return api.get<StudentRow[]>(`/students?${params.toString()}`);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: ({ id, restore }: { id: string; restore?: boolean }) =>
      api.post(`/students/${id}/${restore ? "restore" : "archive"}`),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success(vars.restore ? "Student restored to active" : "Student archived (history preserved)");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Action failed"),
  });

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return api.post<{ imported: number; failed: number; errors: Array<{ row: number; message: string }> }>(
        "/students/import",
        fd,
      );
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast.success(`Imported ${res.data.imported} student(s) (${res.data.failed} skipped)`);
      setImportOpen(false);
      setCsvFile(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "CSV import failed"),
  });

  const promoteMutation = useMutation({
    mutationFn: () =>
      api.post<{ promotedCount: number }>("/students/promote", {
        studentIds: Object.keys(selectedIds).filter((k) => selectedIds[k]),
        targetAcademicYearId: promoteYearId,
        targetClassId: promoteClassId,
        targetSectionId: promoteSectionId,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      setSelectedIds({});
      setPromoteOpen(false);
      toast.success(`Promoted ${res.data.promotedCount} student(s)`);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Promotion failed"),
  });

  const selectedCount = Object.values(selectedIds).filter(Boolean).length;

  const columns = React.useMemo<ColumnDef<StudentRow>[]>(
    () => [
      {
        id: "select",
        header: () => <span className="sr-only">Select</span>,
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.fullName}`}
            checked={Boolean(selectedIds[row.original.id])}
            onChange={(e) =>
              setSelectedIds((prev) => ({ ...prev, [row.original.id]: e.target.checked }))
            }
            className="h-4 w-4 rounded accent-[#4F46E5]"
          />
        ),
      },
      {
        accessorKey: "fullName",
        header: "Student",
        cell: ({ row }) => (
          <div className="flex items-center gap-3 min-w-[200px]">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary)]">
              {getInitials(row.original.fullName)}
            </div>
            <div className="min-w-0">
              <Link
                href={`/admin/students/${row.original.id}`}
                className="block truncate font-semibold text-[var(--text)] hover:text-[var(--primary)]"
              >
                {row.original.fullName}
              </Link>
              <p className="truncate text-xs text-[var(--text-muted)]">{row.original.email}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "admissionNumber",
        header: "Admission No",
        cell: ({ row }) => <span className="font-mono text-xs font-medium">{row.original.admissionNumber}</span>,
      },
      {
        id: "program",
        header: "Department / Class",
        cell: ({ row }) => (
          <div>
            <p className="text-xs font-medium text-[var(--text)]">
              {row.original.class.code} — Sec {row.original.section.name}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">{row.original.department.name}</p>
          </div>
        ),
      },
      {
        accessorKey: "rollNumber",
        header: "Roll No",
        cell: ({ row }) => <span className="text-xs">{row.original.rollNumber || "—"}</span>,
      },
      {
        accessorKey: "admissionDate",
        header: "Admitted",
        cell: ({ row }) => <span className="text-xs text-[var(--text-muted)]">{formatDate(row.original.admissionDate)}</span>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <Badge variant={statusBadgeVariant(row.original.status)}>{row.original.status}</Badge>,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" asChild title="View profile">
              <Link href={`/admin/students/${row.original.id}`}>
                <Eye className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="ID Card PDF"
              onClick={() => triggerDownload(`/students/${row.original.id}/id-card`, `id-${row.original.admissionNumber}.pdf`)}
            >
              <CreditCard className="h-4 w-4" />
            </Button>
            {row.original.status === "ARCHIVED" ? (
              <Button
                variant="ghost"
                size="icon"
                title="Restore student"
                onClick={() => archiveMutation.mutate({ id: row.original.id, restore: true })}
              >
                <RotateCcw className="h-4 w-4 text-emerald-600" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                title="Archive student"
                onClick={() => archiveMutation.mutate({ id: row.original.id })}
              >
                <Archive className="h-4 w-4 text-amber-600" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    [selectedIds, archiveMutation],
  );

  const table = useReactTable({
    data: studentsQuery.data?.data ?? [],
    columns,
    state: { columnVisibility },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
  });

  const meta = studentsQuery.data?.meta;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student Management"
        description="Manage student admissions, profiles, bulk CSV imports, academic promotions, and ID cards."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> Import CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => triggerDownload("/students/export", "students.csv")}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" /> Add Student
            </Button>
          </>
        }
      />

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                placeholder="Search by name, admission no, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
            <NativeSelect
              aria-label="Filter department"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-44 text-xs"
            >
              <option value="">All Departments</option>
              {(refsQuery.data?.departments ?? []).map((d) => (
                <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label="Filter status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="GRADUATED">Graduated</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="TRANSFERRED">Transferred</option>
              <option value="ARCHIVED">Archived</option>
            </NativeSelect>
          </div>

          <div className="flex items-center gap-2">
            {selectedCount > 0 && (
              <Button size="sm" variant="secondary" onClick={() => setPromoteOpen(true)}>
                <ArrowUpRight className="h-3.5 w-3.5" /> Promote ({selectedCount})
              </Button>
            )}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button variant="outline" size="sm">
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Columns
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" className="z-50 w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
                  {table
                    .getAllLeafColumns()
                    .filter((c) => c.id !== "select" && c.id !== "actions")
                    .map((col) => (
                      <label
                        key={col.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs hover:bg-[var(--surface-muted)]"
                      >
                        <input
                          type="checkbox"
                          checked={col.getIsVisible()}
                          onChange={col.getToggleVisibilityHandler()}
                          className="accent-[#4F46E5]"
                        />
                        <span className="capitalize">{col.id}</span>
                      </label>
                    ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card className="overflow-hidden">
        {studentsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : studentsQuery.isError ? (
          <div className="p-5">
            <ErrorState onRetry={() => studentsQuery.refetch()} />
          </div>
        ) : (studentsQuery.data?.data ?? []).length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No students found"
              description="Try adjusting your search or filter criteria, or enroll a new student."
              action={<Button size="sm" onClick={() => setAddOpen(true)}><UserPlus className="h-3.5 w-3.5" /> Add Student</Button>}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {table.getHeaderGroups().map((hg) => (
                    <tr key={hg.id}>
                      {hg.headers.map((h) => (
                        <th key={h.id} className="px-4 py-3">
                          {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {table.getRowModel().rows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-[var(--surface-muted)]/40">
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3 align-middle">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {meta && (
              <div className="flex flex-col items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)] sm:flex-row">
                <span>
                  Showing page <strong className="text-[var(--text)]">{meta.page}</strong> of{" "}
                  <strong className="text-[var(--text)]">{meta.totalPages}</strong> ({meta.total} total records)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="h-3.5 w-3.5" /> Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Add Student Modal */}
      <AddStudentDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        refs={refsQuery.data}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["students"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          setAddOpen(false);
        }}
      />

      {/* CSV Import Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent
          title="Import Students from CSV"
          description="Required columns: admissionNumber, fullName, email, departmentCode, classCode, sectionName (optional: phone)."
        >
          <div className="space-y-4">
            <Input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
              <Button
                loading={importMutation.isPending}
                disabled={!csvFile}
                onClick={() => csvFile && importMutation.mutate(csvFile)}
              >
                Import Records
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Promote Students Modal */}
      <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
        <DialogContent
          title={`Promote ${selectedCount} Selected Student(s)`}
          description="Creates a new enrollment record while preserving full historical enrollment records."
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Target Academic Year</Label>
              <NativeSelect value={promoteYearId} onChange={(e) => setPromoteYearId(e.target.value)}>
                <option value="">Select academic year</option>
                {(refsQuery.data?.years ?? []).map((y) => (
                  <option key={y.id} value={y.id}>{y.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Target Class</Label>
              <NativeSelect
                value={promoteClassId}
                onChange={(e) => {
                  setPromoteClassId(e.target.value);
                  setPromoteSectionId("");
                }}
              >
                <option value="">Select class</option>
                {(refsQuery.data?.classes ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Target Section</Label>
              <NativeSelect value={promoteSectionId} onChange={(e) => setPromoteSectionId(e.target.value)}>
                <option value="">Select section</option>
                {(refsQuery.data?.classes.find((c) => c.id === promoteClassId)?.sections ?? []).map((s) => (
                  <option key={s.id} value={s.id}>Section {s.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPromoteOpen(false)}>Cancel</Button>
              <Button
                disabled={!promoteYearId || !promoteClassId || !promoteSectionId}
                loading={promoteMutation.isPending}
                onClick={() => promoteMutation.mutate()}
              >
                Confirm Promotion
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface AddFormValues {
  admissionNumber: string;
  fullName: string;
  email: string;
  phone: string;
  admissionDate: string;
  departmentId: string;
  classId: string;
  sectionId: string;
  academicYearId: string;
  rollNumber: string;
  guardianName: string;
  guardianPhone: string;
}

function AddStudentDialog({
  open,
  onOpenChange,
  refs,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  refs?: AcademicRefs;
  onSuccess: () => void;
}) {
  const form = useForm<AddFormValues>({
    defaultValues: {
      admissionNumber: "",
      fullName: "",
      email: "",
      phone: "",
      admissionDate: new Date().toISOString().slice(0, 10),
      departmentId: "",
      classId: "",
      sectionId: "",
      academicYearId: "",
      rollNumber: "",
      guardianName: "",
      guardianPhone: "",
    },
  });

  const deptId = form.watch("departmentId");
  const clsId = form.watch("classId");
  const filteredClasses = (refs?.classes ?? []).filter((c) => !deptId || c.departmentId === deptId);
  const filteredSections = filteredClasses.find((c) => c.id === clsId)?.sections ?? [];

  React.useEffect(() => {
    const currentYear = refs?.years.find((y) => y.isCurrent) ?? refs?.years[0];
    if (currentYear && !form.getValues("academicYearId")) {
      form.setValue("academicYearId", currentYear.id);
    }
  }, [refs, form]);

  const createMutation = useMutation({
    mutationFn: (v: AddFormValues) =>
      api.post("/students", {
        admissionNumber: v.admissionNumber,
        fullName: v.fullName,
        email: v.email,
        phone: v.phone || undefined,
        admissionDate: v.admissionDate,
        departmentId: v.departmentId,
        classId: v.classId,
        sectionId: v.sectionId,
        academicYearId: v.academicYearId,
        rollNumber: v.rollNumber || undefined,
        guardian:
          v.guardianName && v.guardianPhone
            ? { fullName: v.guardianName, relationship: "Parent", phone: v.guardianPhone, isPrimary: true }
            : undefined,
      }),
    onSuccess: () => {
      toast.success("Student enrolled successfully");
      form.reset();
      onSuccess();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not enroll student"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-xl"
        title="Enroll New Student"
        description="Creates an authenticated student account, profile, and academic year enrollment atomically."
      >
        <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="adm-no">Admission Number *</Label>
            <Input id="adm-no" placeholder="ADM-2026-0999" required {...form.register("admissionNumber")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-name">Full Name *</Label>
            <Input id="st-name" placeholder="Riya Menon" required {...form.register("fullName")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-email">Email *</Label>
            <Input id="st-email" type="email" placeholder="riya@student.dhasara.example" required {...form.register("email")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-phone">Phone</Label>
            <Input id="st-phone" placeholder="+91 98450 00000" {...form.register("phone")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-dept">Department *</Label>
            <NativeSelect
              id="st-dept"
              required
              {...form.register("departmentId")}
              onChange={(e) => {
                form.setValue("departmentId", e.target.value);
                form.setValue("classId", "");
                form.setValue("sectionId", "");
              }}
            >
              <option value="">Select department</option>
              {(refs?.departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-cls">Class *</Label>
            <NativeSelect
              id="st-cls"
              required
              {...form.register("classId")}
              onChange={(e) => {
                form.setValue("classId", e.target.value);
                form.setValue("sectionId", "");
              }}
            >
              <option value="">Select class</option>
              {filteredClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-sec">Section *</Label>
            <NativeSelect id="st-sec" required {...form.register("sectionId")}>
              <option value="">Select section</option>
              {filteredSections.map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-yr">Academic Year *</Label>
            <NativeSelect id="st-yr" required {...form.register("academicYearId")}>
              <option value="">Select year</option>
              {(refs?.years ?? []).map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-adm-date">Admission Date *</Label>
            <Input id="st-adm-date" type="date" required {...form.register("admissionDate")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-roll">Roll Number</Label>
            <Input id="st-roll" placeholder="CSE-Y1-A-21" {...form.register("rollNumber")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-name">Guardian Name</Label>
            <Input id="g-name" placeholder="Optional" {...form.register("guardianName")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="g-phone">Guardian Phone</Label>
            <Input id="g-phone" placeholder="Optional" {...form.register("guardianPhone")} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Enroll Student</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

