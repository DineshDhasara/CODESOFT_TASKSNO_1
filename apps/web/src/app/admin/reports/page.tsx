"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Download, FileText, Info } from "lucide-react";
import { api, triggerDownload } from "@/lib/api";
import { statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState, PageHeader, PageSkeleton } from "@/components/ui/states";

export default function AdminReportsPage() {
  const overview = useQuery({
    queryKey: ["reports", "overview"],
    queryFn: async () =>
      (
        await api.get<{
          subjectPerformance: Array<{ code: string; name: string; avgPercent: number | null; passRate: number | null; entries: number }>;
          sectionAttendance: Array<{ section: string; rate: number | null; sessions: number }>;
          teacherWorkload: Array<{ employeeId: string; fullName: string; department: string; assignments: number; weeklyPeriods: number }>;
        }>("/reports/overview")
      ).data,
  });

  const support = useQuery({
    queryKey: ["reports", "support"],
    queryFn: async () =>
      (
        await api.get<{
          disclaimer: string;
          items: Array<{ studentId: string; admissionNumber: string; fullName: string; sectionLabel: string; attendancePercent: number | null; averageMarksPercent: number | null; severity: string; reasons: string[] }>;
        }>("/reports/support-indicators")
      ).data,
  });

  if (overview.isLoading || support.isLoading) return <PageSkeleton />;
  if (overview.isError) return <ErrorState onRetry={() => overview.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Advisory Reports"
        description="Real-time academic, attendance, workload, and threshold-based student support insights."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => triggerDownload("/reports/support-indicators?format=csv", "support-indicators.csv")}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => triggerDownload("/reports/support-indicators?format=pdf", "support-report.pdf")}>
              <FileText className="h-3.5 w-3.5" /> Export PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Subject-wise Examination Performance</CardTitle>
            <CardDescription>Average published score percentage per subject</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(overview.data?.subjectPerformance ?? []).filter((s) => s.avgPercent !== null)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", borderRadius: "12px", fontSize: "12px" }} />
                <Bar dataKey="avgPercent" name="Avg %" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Section Attendance Comparison</CardTitle>
            <CardDescription>Cumulative attendance percentage across active sections</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.data?.sectionAttendance ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="section" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: "var(--surface)", borderColor: "var(--border)", borderRadius: "12px", fontSize: "12px" }} />
                <Bar dataKey="rate" name="Attendance %" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Transparent Rule-Based Academic Support Indicators */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Support Indicators (Advisory)</CardTitle>
          <CardDescription className="flex items-start gap-1.5 mt-1">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--primary)]" />
            <span>{support.data?.disclaimer}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-y border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Section</th>
                <th className="px-4 py-2.5">Attendance</th>
                <th className="px-4 py-2.5">Avg Score</th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-4 py-2.5">Advisory Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(support.data?.items ?? []).map((item) => (
                <tr key={item.studentId}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/students/${item.studentId}`} className="font-semibold text-[var(--primary)] hover:underline">
                      {item.fullName}
                    </Link>
                    <p className="text-[11px] text-[var(--text-muted)]">{item.admissionNumber}</p>
                  </td>
                  <td className="px-4 py-3">{item.sectionLabel}</td>
                  <td className="px-4 py-3">{item.attendancePercent !== null ? `${item.attendancePercent.toFixed(1)}%` : "N/A"}</td>
                  <td className="px-4 py-3">{item.averageMarksPercent !== null ? `${item.averageMarksPercent.toFixed(1)}%` : "N/A"}</td>
                  <td className="px-4 py-3"><Badge variant={statusBadgeVariant(item.severity)}>{item.severity}</Badge></td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">{item.reasons.join(" • ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

