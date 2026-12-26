"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CreditCard, Download, Edit2, FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, triggerDownload } from "@/lib/api";
import { formatBytes, formatDate, formatMoney, getInitials, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { ErrorState, PageSkeleton } from "@/components/ui/states";

const TABS = ["Overview", "Personal", "Academic History", "Attendance", "Examinations", "Fee History", "Documents"] as const;

interface StudentProfile {
  id: string;
  admissionNumber: string;
  fullName: string;
  email: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender: string;
  bloodGroup?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  admissionDate: string;
  rollNumber?: string | null;
  status: string;
  department: { name: string; code: string };
  class: { name: string; code: string };
  section: { name: string };
  guardians: Array<{ id: string; fullName: string; relationship: string; phone: string; email?: string | null; occupation?: string | null }>;
  enrollments: Array<{ id: string; status: string; rollNumber?: string | null; enrolledAt: string; notes?: string | null; academicYear: { name: string }; class: { code: string; name: string }; section: { name: string } }>;
  documents: Array<{ id: string; title: string; category: string; originalName: string; sizeBytes: number; createdAt: string }>;
  attendanceSummary: { present: number; absent: number; late: number; excused: number; totalSessions: number; percentage: number | null; isLowAttendance: boolean };
  subjectAttendance: Array<{ code: string; name: string; present: number; absent: number; late: number; excused: number; percentage: number | null; isLowAttendance: boolean }>;
  examResults: Array<{ id: string; marksObtained: string | null; isAbsent: boolean; percentage: string | null; grade: string | null; passed: boolean; status: string; examSubject: { maxMarks: string; exam: { id: string; name: string }; subject: { code: string; name: string } } }>;
  invoices?: Array<{ id: string; invoiceNumber: string; totalAmount: string; paidAmount: string; balanceAmount: string; dueDate: string; status: string; allocations: Array<{ payment: { id: string; receiptNumber: string; amount: string; method: string; paidAt: string } }> }>;
}

export default function StudentProfilePage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Overview");
  const [editOpen, setEditOpen] = React.useState(false);
  const [editPhone, setEditPhone] = React.useState("");
  const [editAddress, setEditAddress] = React.useState("");
  const [editName, setEditName] = React.useState("");
  const [uploadTitle, setUploadTitle] = React.useState("");
  const [uploadFile, setUploadFile] = React.useState<File | null>(null);

  const query = useQuery({
    queryKey: ["student", params.id],
    queryFn: async () => (await api.get<StudentProfile>(`/students/${params.id}`)).data,
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      api.patch(`/students/${params.id}`, {
        fullName: editName,
        phone: editPhone || null,
        address: editAddress || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student", params.id] });
      toast.success("Student profile updated");
      setEditOpen(false);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Update failed"),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadFile) return;
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("title", uploadTitle || uploadFile.name);
      fd.append("category", "ACADEMIC");
      return api.post(`/students/${params.id}/documents`, fd);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student", params.id] });
      setUploadFile(null);
      setUploadTitle("");
      toast.success("Document uploaded securely");
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Upload failed"),
  });

  if (query.isLoading) return <PageSkeleton />;
  if (query.isError || !query.data) return <ErrorState onRetry={() => query.refetch()} />;

  const st = query.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/students" aria-label="Back to students">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-base font-bold text-[var(--primary)]">
            {getInitials(st.fullName)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--text)]">{st.fullName}</h1>
              <Badge variant={statusBadgeVariant(st.status)}>{st.status}</Badge>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {st.admissionNumber} • {st.class.code}-{st.section.name} • {st.department.name}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => triggerDownload(`/students/${st.id}/id-card`, `id-${st.admissionNumber}.pdf`)}
          >
            <CreditCard className="h-3.5 w-3.5" /> Printable ID Card
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditName(st.fullName);
              setEditPhone(st.phone ?? "");
              setEditAddress(st.address ?? "");
              setEditOpen(true);
            }}
          >
            <Edit2 className="h-3.5 w-3.5" /> Edit Profile
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-[var(--border)]">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>Attendance Rate</CardTitle></CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[var(--text)]">
                {st.attendanceSummary.percentage !== null ? `${st.attendanceSummary.percentage.toFixed(1)}%` : "N/A"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {st.attendanceSummary.present} present • {st.attendanceSummary.late} late • {st.attendanceSummary.absent} absent • {st.attendanceSummary.excused} excused
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Enrollment</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-xs">
              <p><span className="text-[var(--text-muted)]">Roll No:</span> <strong>{st.rollNumber || "—"}</strong></p>
              <p><span className="text-[var(--text-muted)]">Admitted:</span> {formatDate(st.admissionDate)}</p>
              <p><span className="text-[var(--text-muted)]">Department:</span> {st.department.name}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Primary Guardian</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-xs">
              {st.guardians[0] ? (
                <>
                  <p className="font-semibold">{st.guardians[0].fullName} ({st.guardians[0].relationship})</p>
                  <p className="text-[var(--text-muted)]">{st.guardians[0].phone}</p>
                  <p className="text-[var(--text-muted)]">{st.guardians[0].occupation || "—"}</p>
                </>
              ) : (
                <p className="text-[var(--text-muted)]">No guardian recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "Personal" && (
        <Card>
          <CardContent className="grid gap-4 p-6 sm:grid-cols-2 text-sm">
            <div><p className="text-xs text-[var(--text-muted)]">Email</p><p className="font-medium">{st.email}</p></div>
            <div><p className="text-xs text-[var(--text-muted)]">Phone</p><p className="font-medium">{st.phone || "—"}</p></div>
            <div><p className="text-xs text-[var(--text-muted)]">Date of Birth</p><p className="font-medium">{formatDate(st.dateOfBirth)}</p></div>
            <div><p className="text-xs text-[var(--text-muted)]">Gender</p><p className="font-medium">{st.gender}</p></div>
            <div><p className="text-xs text-[var(--text-muted)]">Blood Group</p><p className="font-medium">{st.bloodGroup || "—"}</p></div>
            <div><p className="text-xs text-[var(--text-muted)]">Emergency Contact</p><p className="font-medium">{st.emergencyContact || "—"}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-[var(--text-muted)]">Address</p><p className="font-medium">{st.address || "—"}</p></div>
          </CardContent>
        </Card>
      )}

      {tab === "Academic History" && (
        <Card>
          <CardContent className="divide-y divide-[var(--border)] p-5">
            {st.enrollments.map((en) => (
              <div key={en.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[var(--text)]">{en.academicYear.name} — {en.class.name} ({en.section.name})</p>
                  <p className="text-[var(--text-muted)]">Roll No: {en.rollNumber || "—"} {en.notes ? `• ${en.notes}` : ""}</p>
                </div>
                <Badge variant={statusBadgeVariant(en.status)}>{en.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "Attendance" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {st.subjectAttendance.map((s) => (
            <Card key={s.code}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[var(--text-muted)]">{s.code}</span>
                  <Badge variant={s.isLowAttendance ? "error" : "success"}>
                    {s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "N/A"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm font-semibold">{s.name}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">P: {s.present} • L: {s.late} • A: {s.absent} • E: {s.excused}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "Examinations" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Exam</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Marks</th>
                <th className="px-4 py-3">Grade</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {st.examResults.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.examSubject.exam.name}</td>
                  <td className="px-4 py-3">{r.examSubject.subject.code} — {r.examSubject.subject.name}</td>
                  <td className="px-4 py-3">{r.isAbsent ? "AB" : `${r.marksObtained ?? "—"} / ${r.examSubject.maxMarks}`}</td>
                  <td className="px-4 py-3 font-semibold">{r.grade || "—"}</td>
                  <td className="px-4 py-3"><Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge></td>
                  <td className="px-4 py-3">
                    <Button variant="ghost" size="sm" onClick={() => triggerDownload(`/results/report-card/${r.examSubject.exam.id}/${st.id}`)}>
                      <Download className="h-3.5 w-3.5" /> PDF
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Fee History" && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Receipts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(st.invoices ?? []).map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono font-medium">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3">{formatMoney(inv.totalAmount)}</td>
                  <td className="px-4 py-3 text-emerald-600">{formatMoney(inv.paidAmount)}</td>
                  <td className="px-4 py-3 font-semibold">{formatMoney(inv.balanceAmount)}</td>
                  <td className="px-4 py-3">{formatDate(inv.dueDate)}</td>
                  <td className="px-4 py-3"><Badge variant={statusBadgeVariant(inv.status)}>{inv.status.replace(/_/g, " ")}</Badge></td>
                  <td className="px-4 py-3">
                    {inv.allocations.map((a) => (
                      <Button key={a.payment.id} variant="ghost" size="sm" onClick={() => triggerDownload(`/fees/payments/${a.payment.id}/receipt`)}>
                        <FileText className="h-3.5 w-3.5" /> {a.payment.receiptNumber}
                      </Button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "Documents" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div className="flex-1 min-w-[180px] space-y-1">
                <Label>Document Title</Label>
                <Input placeholder="Transfer Certificate" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="flex-1 min-w-[200px] space-y-1">
                <Label>File (PDF, PNG, JPG, WebP)</Label>
                <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)} className="h-9 text-xs" />
              </div>
              <Button size="sm" disabled={!uploadFile} loading={uploadMutation.isPending} onClick={() => uploadMutation.mutate()}>
                <Upload className="h-3.5 w-3.5" /> Upload
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="divide-y divide-[var(--border)] p-4">
              {st.documents.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">No documents uploaded yet.</p>
              ) : (
                st.documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-semibold">{doc.title}</p>
                      <p className="text-[var(--text-muted)]">{doc.originalName} • {formatBytes(doc.sizeBytes)}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => triggerDownload(`/students/${st.id}/documents/${doc.id}/download`, doc.originalName)}>
                      <Download className="h-3.5 w-3.5" /> Download
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent title="Edit Student Profile">
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Address</Label>
              <Input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button loading={updateMutation.isPending} onClick={() => updateMutation.mutate()}>Save Changes</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

