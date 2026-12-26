"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, GraduationCap, ClipboardCheck, Award, CalendarClock, Megaphone } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, KpiCard, PageHeader, PageSkeleton } from "@/components/ui/states";

interface TeacherDashboardData {
  kpis: { assignedClasses: number; assignedSubjects: number; totalStudents: number; attendancePending: number; marksPending: number };
  assignments: Array<{ id: string; subject: { code: string; name: string }; section: { name: string; class: { code: string; name: string }; _count: { students: number } } }>;
  todaySchedule: Array<{ id: string; startTime: string; endTime: string; subject: { code: string; name: string }; section: { name: string; class: { code: string } }; classroom: { name: string } }>;
  announcements: Array<{ id: string; title: string; content: string; publishedAt: string }>;
}

export default function TeacherDashboardPage() {
  const q = useQuery({
    queryKey: ["dashboard", "teacher"],
    queryFn: async () => (await api.get<TeacherDashboardData>("/dashboard/teacher")).data,
  });

  if (q.isLoading) return <PageSkeleton />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;

  const d = q.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Workspace"
        description="Complete attendance marking, marks entry, and inspect your daily teaching schedule."
        actions={
          <>
            <Button size="sm" asChild><Link href="/teacher/attendance"><ClipboardCheck className="h-3.5 w-3.5" /> Mark Attendance</Link></Button>
            <Button size="sm" variant="outline" asChild><Link href="/teacher/marks"><Award className="h-3.5 w-3.5" /> Enter Marks</Link></Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Assigned Classes" value={d.kpis.assignedClasses} icon={<BookOpen className="h-5 w-5" />} tone="primary" />
        <KpiCard label="Assigned Subjects" value={d.kpis.assignedSubjects} icon={<Award className="h-5 w-5" />} tone="secondary" />
        <KpiCard label="Total Students" value={d.kpis.totalStudents} icon={<GraduationCap className="h-5 w-5" />} tone="success" />
        <KpiCard label="Pending Tasks" value={d.kpis.attendancePending + d.kpis.marksPending} hint={`${d.kpis.attendancePending} attendance • ${d.kpis.marksPending} marks`} icon={<ClipboardCheck className="h-5 w-5" />} tone="warning" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CalendarClock className="h-4.5 w-4.5 text-[var(--primary)]" /> Today&apos;s Teaching Schedule</CardTitle>
            <CardDescription>Periods scheduled for today</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {d.todaySchedule.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">No classes scheduled today.</p>
            ) : (
              d.todaySchedule.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs">
                  <div>
                    <p className="font-semibold text-[var(--text)]">{s.subject.code} — {s.subject.name}</p>
                    <p className="text-[var(--text-muted)]">{s.section.class.code}-{s.section.name} • {s.classroom.name}</p>
                  </div>
                  <Badge variant="primary">{s.startTime}–{s.endTime}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Megaphone className="h-4.5 w-4.5 text-[var(--primary)]" /> Faculty Announcements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-[var(--border)] p-3 text-xs">
                <p className="font-semibold text-[var(--text)]">{a.title}</p>
                <p className="mt-1 line-clamp-2 text-[var(--text-muted)]">{a.content}</p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">{formatDate(a.publishedAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>My Assigned Classes &amp; Subjects</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {d.assignments.map((a) => (
            <div key={a.id} className="rounded-xl border border-[var(--border)] p-4 text-xs">
              <Badge variant="primary">{a.subject.code}</Badge>
              <p className="mt-2 text-sm font-semibold">{a.subject.name}</p>
              <p className="text-[var(--text-muted)]">{a.section.class.name} • Section {a.section.name}</p>
              <p className="mt-1 font-medium">{a.section._count.students} enrolled students</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

