"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, KeyRound, Save } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

interface Prefs {
  examSchedule: boolean;
  resultPublished: boolean;
  feeDue: boolean;
  announcements: boolean;
  timetableUpdate: boolean;
  lowAttendance: boolean;
}

export function AccountSettings({ title = "Settings & Security" }: { title?: string }) {
  const queryClient = useQueryClient();
  const [pwForm, setPwForm] = React.useState({ currentPassword: "", newPassword: "" });
  const prefsQuery = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: async () => (await api.get<Prefs>("/notifications/preferences")).data,
  });

  const [prefs, setPrefs] = React.useState<Prefs>({
    examSchedule: true,
    resultPublished: true,
    feeDue: true,
    announcements: true,
    timetableUpdate: true,
    lowAttendance: true,
  });

  React.useEffect(() => {
    if (prefsQuery.data) setPrefs(prefsQuery.data);
  }, [prefsQuery.data]);

  const savePrefs = useMutation({
    mutationFn: () => api.patch("/notifications/preferences", prefs),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      toast.success("Notification preferences saved");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed to save"),
  });

  const changePw = useMutation({
    mutationFn: () => api.post("/auth/change-password", pwForm),
    onSuccess: () => {
      setPwForm({ currentPassword: "", newPassword: "" });
      toast.success("Password updated successfully");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Password change failed"),
  });

  if (prefsQuery.isLoading) return <PageSkeleton />;

  const items: Array<{ key: keyof Prefs; label: string }> = [
    { key: "examSchedule", label: "Examination schedule alerts" },
    { key: "resultPublished", label: "Published result alerts" },
    { key: "feeDue", label: "Fee invoice & due reminders" },
    { key: "announcements", label: "Institutional announcements" },
    { key: "timetableUpdate", label: "Timetable updates" },
    { key: "lowAttendance", label: "Attendance & absence alerts" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={title} description="Manage your password and in-app notification preferences." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-[var(--primary)]" /> Change Password</CardTitle>
            <CardDescription>Other active sessions are revoked when you change your password.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1"><Label>Current Password</Label><Input type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} /></div>
            <div className="space-y-1"><Label>New Password</Label><Input type="password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} /></div>
            <Button loading={changePw.isPending} onClick={() => changePw.mutate()}>Update Password</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Bell className="h-4 w-4 text-[var(--primary)]" /> Notification Preferences</CardTitle>
            <CardDescription>Choose which persistent in-app alerts you receive.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((it) => (
              <label key={it.key} className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs cursor-pointer">
                <span className="font-medium">{it.label}</span>
                <input
                  type="checkbox"
                  checked={prefs[it.key]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [it.key]: e.target.checked }))}
                  className="h-4 w-4 accent-[#4F46E5]"
                />
              </label>
            ))}
            <Button loading={savePrefs.isPending} onClick={() => savePrefs.mutate()}>
              <Save className="h-3.5 w-3.5" /> Save Preferences
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

