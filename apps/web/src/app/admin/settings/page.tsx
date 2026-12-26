"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Shield, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState<"institution" | "security" | "audit">("institution");
  const [pwForm, setPwForm] = React.useState({ currentPassword: "", newPassword: "" });

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("tab=audit")) setTab("audit");
  }, []);

  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<Record<string, unknown>>("/settings")).data,
  });

  const auditQuery = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () =>
      (await api.get<Array<{ id: string; action: string; entityType: string; summary: string; createdAt: string; actor?: { fullName: string; role: string } | null }>>("/audit-logs?pageSize=40")).data,
    enabled: tab === "audit",
  });

  const [form, setForm] = React.useState({
    institutionName: "DHASARA Academy",
    tagline: "Education. Simplified.",
    email: "",
    phone: "",
    address: "",
    currency: "INR",
    timezone: "Asia/Kolkata",
    dateFormat: "DD MMM YYYY",
    lowAttendanceThreshold: "75",
    lateAttendanceWeight: "1",
    excludeExcusedAttendance: true,
    supportLowMarksThreshold: "40",
    gpaEnabled: true,
  });

  React.useEffect(() => {
    if (settingsQuery.data) {
      const s = settingsQuery.data;
      setForm({
        institutionName: String(s.institutionName ?? "DHASARA Academy"),
        tagline: String(s.tagline ?? ""),
        email: String(s.email ?? ""),
        phone: String(s.phone ?? ""),
        address: String(s.address ?? ""),
        currency: String(s.currency ?? "INR"),
        timezone: String(s.timezone ?? "Asia/Kolkata"),
        dateFormat: String(s.dateFormat ?? "DD MMM YYYY"),
        lowAttendanceThreshold: String(s.lowAttendanceThreshold ?? "75"),
        lateAttendanceWeight: String(s.lateAttendanceWeight ?? "1"),
        excludeExcusedAttendance: Boolean(s.excludeExcusedAttendance ?? true),
        supportLowMarksThreshold: String(s.supportLowMarksThreshold ?? "40"),
        gpaEnabled: Boolean(s.gpaEnabled ?? false),
      });
    }
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.patch("/settings", {
        ...form,
        lowAttendanceThreshold: Number(form.lowAttendanceThreshold),
        lateAttendanceWeight: Number(form.lateAttendanceWeight),
        supportLowMarksThreshold: Number(form.supportLowMarksThreshold),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Institutional settings saved");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed to save"),
  });

  const pwMutation = useMutation({
    mutationFn: () => api.post("/auth/change-password", pwForm),
    onSuccess: () => {
      setPwForm({ currentPassword: "", newPassword: "" });
      toast.success("Password updated successfully");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Password change failed"),
  });

  if (settingsQuery.isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader title="Settings & Governance" description="Configure institutional policies, currency, timezone, security, and inspect audit logs." />

      <div className="flex gap-1 border-b border-[var(--border)]">
        {[
          { key: "institution", label: "Institution Policies" },
          { key: "security", label: "Account Security" },
          { key: "audit", label: "Audit Logs" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as "institution" | "security" | "audit")}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold cursor-pointer ${
              tab === t.key ? "border-[var(--primary)] text-[var(--primary)]" : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "institution" && (
        <Card>
          <CardHeader><CardTitle>Institutional Configuration</CardTitle><CardDescription>Applied across reports, attendance rules, and grading policies.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1"><Label>Institution Name</Label><Input value={form.institutionName} onChange={(e) => setForm({ ...form, institutionName: e.target.value })} /></div>
            <div className="space-y-1"><Label>Tagline</Label><Input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></div>
            <div className="space-y-1"><Label>Contact Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="space-y-1"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="space-y-1"><Label>Currency (ISO 4217)</Label><Input maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} /></div>
            <div className="space-y-1"><Label>Timezone</Label><Input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} /></div>
            <div className="space-y-1"><Label>Low Attendance Threshold (%)</Label><Input type="number" value={form.lowAttendanceThreshold} onChange={(e) => setForm({ ...form, lowAttendanceThreshold: e.target.value })} /></div>
            <div className="space-y-1"><Label>Late Attendance Weight (0.0 – 1.0)</Label><Input type="number" step="0.1" min="0" max="1" value={form.lateAttendanceWeight} onChange={(e) => setForm({ ...form, lateAttendanceWeight: e.target.value })} /></div>
            <div className="space-y-1"><Label>Advisory Low Marks Threshold (%)</Label><Input type="number" value={form.supportLowMarksThreshold} onChange={(e) => setForm({ ...form, supportLowMarksThreshold: e.target.value })} /></div>
            <div className="flex flex-col justify-center gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.excludeExcusedAttendance} onChange={(e) => setForm({ ...form, excludeExcusedAttendance: e.target.checked })} className="accent-[#4F46E5]" />
                Exclude excused sessions from denominator
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.gpaEnabled} onChange={(e) => setForm({ ...form, gpaEnabled: e.target.checked })} className="accent-[#4F46E5]" />
                Enable GPA calculation (requires configured grade points)
              </label>
            </div>
            <div className="sm:col-span-2 flex justify-end pt-2">
              <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                <Save className="h-4 w-4" /> Save Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "security" && (
        <Card className="max-w-lg">
          <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-[var(--primary)]" /> Change Password</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1"><Label>Current Password</Label><Input type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} /></div>
            <div className="space-y-1"><Label>New Password (min 8 chars, upper, lower, digit)</Label><Input type="password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} /></div>
            <Button loading={pwMutation.isPending} onClick={() => pwMutation.mutate()}>Update Password</Button>
          </CardContent>
        </Card>
      )}

      {tab === "audit" && (
        <Card className="overflow-x-auto">
          <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-4 w-4 text-[var(--primary)]" /> System Audit Log</CardTitle></CardHeader>
          <table className="w-full text-left text-xs">
            <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr><th className="px-4 py-2.5">Timestamp</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Summary</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(auditQuery.data ?? []).map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-[var(--text-muted)]">{formatDateTime(log.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{log.actor?.fullName || "System"}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{log.action}</td>
                  <td className="px-4 py-2.5">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

