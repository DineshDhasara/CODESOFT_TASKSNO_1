"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { ClipboardCheck, Award, Wallet, CalendarClock, Megaphone } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState, KpiCard, PageHeader, PageSkeleton } from "@/components/ui/states";

interface StudentDashboardData {
  currency: string;
  student: { id: string; fullName: string; admissionNumber: string; department: string; className: string };
  overallAttendance: { percentage: number | null; present: number; absent: number; late: number; excused: number; isLowAttendance: boolean };
  subjectAttendance: Array<{ code: string; name: string; percentage: number | null; isLowAttendance: boolean }>;
  latestResults: Array<{ id: string; grade: string | null; percentage: string | null; isAbsent: boolean; passed: boolean; examSubject: { subject: { code: string; name: string }; exam: { name: string } } }>;
  performanceTrend: Array<{ exam: string; percentage: number }>;
  todayTimetable: Array<{ id: string; startTime: string; endTime: string; subject: { code: string; name: string }; teacher: { fullName: string }; classroom: { name: string } }>;
  upcomingExams: Array<{ id: string; examDate: string; startTime: string; exam: { name: string }; subject: { code: string; name: string } }>;
  outstandingBalance: string;
  nextDueDate: string | null;
  announcements: Array<{ id: string; title: string; content: string; publishedAt: string }>;
}

export default function StudentDashboardPage() {
  const q = useQuery({
    queryKey: ["dashboard", "student"],
    queryFn: async () => (await api.get<StudentDashboardData>("/dashboard/student")).data,
  });

  if (q.isLoading) return <PageSkeleton />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;

  const d = q.data;
  const currency = d.currency || "INR";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${d.student.fullName}`}
        description={`${d.student.admissionNumber} • ${d.student.className} • ${d.student.department}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Overall Attendance"
          value={d.overallAttendance.percentage !== null ? `${d.overallAttendance.percentage.toFixed(1)}%` : "N/A"}
          hint={`${d.overallAttendance.present} present • ${d.overallAttendance.absent} absent`}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone={d.overallAttendance.isLowAttendance ? "error" : "success"}
        />
        <KpiCard
          label="Published Results"
          value={d.latestResults.length}
          hint="Verified official records"
          icon={<Award className="h-5 w-5" />}
          tone="primary"
        />
        <KpiCard
          label="Outstanding Fees"
          value={formatMoney(d.outstandingBalance, currency)}
          hint={d.nextDueDate ? `Next due: ${formatDate(d.nextDueDate)}` : "No dues pending"}
          icon={<Wallet className="h-5 w-5" />}
          tone={Number(d.outstandingBalance) > 0 ? "warning" : "success"}
        />
        <KpiCard
          label="Upcoming Exams"
          value={d.upcomingExams.length}
          hint="Scheduled papers"
          icon={<CalendarClock className="h-5 w-5" />}
          tone="secondary"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Academic Performance Trend</CardTitle>
            <CardDescription>Average score across published examinations</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {d.performanceTrend.length === 0 ? (
              <p className="py-12 text-center text-xs text-[var(--text-muted)]">No published exam scores yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={d.performanceTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="exam" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} unit="%" />
                  <Tooltip contentStyle={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", borderRadius: "12px", fontSize: "12px" }} />
                  <Line type="monotone" dataKey="percentage" name="Avg %" stroke="#4F46E5" strokeWidth={2.5} dot={{ r: 5 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div><CardTitle>Subject-wise Attendance</CardTitle><CardDescription>Current academic term</CardDescription></div>
            <Link href="/student/attendance" className="text-xs font-medium text-[var(--primary)] hover:underline">Details</Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.subjectAttendance.map((s) => (
              <div key={s.code} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{s.code} — {s.name}</span>
                  <span className={s.isLowAttendance ? "font-semibold text-rose-600" : "font-semibold text-emerald-600"}>
                    {s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "N/A"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className={`h-full rounded-full ${s.isLowAttendance ? "bg-rose-500" : "bg-emerald-500"}`}
                    style={{ width: `${Math.min(100, s.percentage ?? 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarClock className="h-4.5 w-4.5 text-[var(--primary)]" /> Today&apos;s Timetable</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {d.todayTimetable.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">No classes scheduled today.</p>
            ) : (
              d.todayTimetable.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs">
                  <div>
                    <p className="font-semibold">{t.subject.code} — {t.subject.name}</p>
                    <p className="text-[var(--text-muted)]">{t.teacher.fullName} • {t.classroom.name}</p>
                  </div>
                  <Badge variant="primary">{t.startTime}–{t.endTime}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Megaphone className="h-4.5 w-4.5 text-[var(--primary)]" /> Latest Announcements</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {d.announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-[var(--border)] p-3 text-xs">
                <p className="font-semibold">{a.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[var(--text-muted)]">{a.content}</p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">{formatDate(a.publishedAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

