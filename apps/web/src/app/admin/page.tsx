"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  GraduationCap,
  Users,
  Building2,
  ClipboardCheck,
  Wallet,
  AlertTriangle,
  CalendarClock,
  UserPlus,
  FilePlus2,
  CreditCard,
  Megaphone,
  BarChart3,
  ArrowRight,
  Activity,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatCompactMoney, formatDate, formatDateTime, formatMoney, statusBadgeVariant } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard, PageHeader, PageSkeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";

const CHART_COLORS = ["#4F46E5", "#7C3AED", "#10B981", "#F59E0B", "#0EA5E9", "#EF4444", "#94A3B8"];

interface AdminDashboardData {
  currency: string;
  latestAttendanceDate: string | null;
  kpis: {
    totalStudents: number;
    activeStudents: number;
    totalTeachers: number;
    totalDepartments: number;
    todayAttendanceRate: number | null;
    totalFeesCollected: string;
    outstandingFees: string;
    upcomingExamsCount: number;
  };
  charts: {
    enrollmentTrend: Array<{ month: string; label: string; added: number; total: number }>;
    monthlyAttendanceTrend: Array<{ month: string; label: string; rate: number | null; sessions: number }>;
    departmentDistribution: Array<{ code: string; name: string; students: number; teachers: number; feesCollected: number; feesOutstanding: number }>;
    feeByMonth: Array<{ month: string; label: string; collected: number }>;
    gradeDistribution: Array<{ grade: string; count: number }>;
    classPerformance: Array<{ classCode: string; averagePercent: number; records: number }>;
  };
  upcomingExams: Array<{ id: string; name: string; type: string; status: string; startDate: string; endDate: string; academicTerm: { name: string }; _count: { subjects: number } }>;
  recentPayments: Array<{ id: string; receiptNumber: string; amount: string; method: string; paidAt: string; student: { id: string; fullName: string; admissionNumber: string } }>;
  recentActivity: Array<{ id: string; action: string; summary: string; createdAt: string; actor?: { fullName: string; role: string } | null }>;
  lowAttendanceAlerts: Array<{ studentId: string; admissionNumber: string; fullName: string; sectionLabel: string; percentage: number | null }>;
}

interface DepartmentOption {
  id: string;
  code: string;
  name: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [departmentId, setDepartmentId] = React.useState("ALL");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");

  const deptQuery = useQuery({
    queryKey: ["departments"],
    queryFn: async () => (await api.get<DepartmentOption[]>("/departments")).data,
  });

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", "admin", departmentId, fromDate, toDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (departmentId !== "ALL") params.set("departmentId", departmentId);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const qs = params.toString();
      return (await api.get<AdminDashboardData>(`/dashboard/admin${qs ? `?${qs}` : ""}`)).data;
    },
  });

  if (dashboardQuery.isLoading) return <PageSkeleton />;
  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <ErrorState
        message="Could not load live institutional metrics. Verify backend and database connectivity."
        onRetry={() => dashboardQuery.refetch()}
      />
    );
  }

  const d = dashboardQuery.data;
  const currency = d.currency || "INR";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description="Real-time institutional KPIs, attendance analytics, academic trends, and financial health."
        actions={
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
            <NativeSelect
              aria-label="Filter by department"
              className="h-9 w-44 text-xs"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="ALL">All Departments</option>
              {(deptQuery.data ?? []).map((dep) => (
                <option key={dep.id} value={dep.id}>
                  {dep.code} — {dep.name}
                </option>
              ))}
            </NativeSelect>
            <Input
              type="date"
              aria-label="From date"
              className="h-9 w-36 text-xs"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <Input
              type="date"
              aria-label="To date"
              className="h-9 w-36 text-xs"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
            {(departmentId !== "ALL" || fromDate || toDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDepartmentId("ALL");
                  setFromDate("");
                  setToDate("");
                }}
              >
                Reset
              </Button>
            )}
          </div>
        }
      />

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link href="/admin/students?new=1"><UserPlus className="h-3.5 w-3.5" /> Add Student</Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/teachers?new=1"><Users className="h-3.5 w-3.5" /> Add Teacher</Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/exams?new=1"><FilePlus2 className="h-3.5 w-3.5" /> Create Exam</Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/fees"><CreditCard className="h-3.5 w-3.5" /> Record Payment</Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/announcements?new=1"><Megaphone className="h-3.5 w-3.5" /> Announcement</Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/reports"><BarChart3 className="h-3.5 w-3.5" /> Generate Report</Link>
        </Button>
      </div>

      {/* KPI Grid (8 real database KPIs) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Students"
          value={d.kpis.totalStudents}
          hint={`${d.kpis.activeStudents} active enrollments`}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="primary"
          onClick={() => router.push("/admin/students")}
        />
        <KpiCard
          label="Active Faculty"
          value={d.kpis.totalTeachers}
          hint={`Across ${d.kpis.totalDepartments} departments`}
          icon={<Users className="h-5 w-5" />}
          tone="secondary"
          onClick={() => router.push("/admin/teachers")}
        />
        <KpiCard
          label="Departments"
          value={d.kpis.totalDepartments}
          hint="Configured academic units"
          icon={<Building2 className="h-5 w-5" />}
          tone="primary"
          onClick={() => router.push("/admin/academics")}
        />
        <KpiCard
          label="Latest Attendance Rate"
          value={d.kpis.todayAttendanceRate !== null ? `${d.kpis.todayAttendanceRate.toFixed(1)}%` : "No data"}
          hint={d.latestAttendanceDate ? `Session date: ${formatDate(d.latestAttendanceDate)}` : "No sessions recorded"}
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone={d.kpis.todayAttendanceRate !== null && d.kpis.todayAttendanceRate < 75 ? "warning" : "success"}
          onClick={() => router.push("/admin/attendance")}
        />
        <KpiCard
          label="Total Fee Collection"
          value={formatCompactMoney(d.kpis.totalFeesCollected, currency)}
          hint={formatMoney(d.kpis.totalFeesCollected, currency)}
          icon={<Wallet className="h-5 w-5" />}
          tone="success"
          onClick={() => router.push("/admin/fees")}
        />
        <KpiCard
          label="Outstanding Fees"
          value={formatCompactMoney(d.kpis.outstandingFees, currency)}
          hint={formatMoney(d.kpis.outstandingFees, currency)}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={Number(d.kpis.outstandingFees) > 0 ? "warning" : "success"}
          onClick={() => router.push("/admin/fees?status=OVERDUE")}
        />
        <KpiCard
          label="Upcoming Examinations"
          value={d.kpis.upcomingExamsCount}
          hint="Scheduled & draft exams"
          icon={<CalendarClock className="h-5 w-5" />}
          tone="secondary"
          onClick={() => router.push("/admin/exams")}
        />
        <KpiCard
          label="Low Attendance Alerts"
          value={d.lowAttendanceAlerts.length}
          hint="Below configured threshold"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={d.lowAttendanceAlerts.length > 0 ? "error" : "success"}
          onClick={() => router.push("/admin/reports")}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Student Enrollment Growth</CardTitle>
            <CardDescription>Cumulative active student enrollments by admission month</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {d.charts.enrollmentTrend.length === 0 ? (
              <EmptyState title="No enrollment trend" description="Add students to populate enrollment history." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d.charts.enrollmentTrend}>
                  <defs>
                    <linearGradient id="enrollFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Area type="monotone" dataKey="total" name="Cumulative Students" stroke="#4F46E5" strokeWidth={2.5} fill="url(#enrollFill)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Attendance Trend</CardTitle>
            <CardDescription>Weighted attendance percentage derived from session records</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {d.charts.monthlyAttendanceTrend.length === 0 ? (
              <EmptyState title="No attendance records" description="Record sessions to view attendance trends." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={d.charts.monthlyAttendanceTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} unit="%" />
                  <Tooltip
                    formatter={(value) => [`${value ?? ""}%`, "Attendance Rate"]}
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Line type="monotone" dataKey="rate" name="Attendance %" stroke="#10B981" strokeWidth={2.5} dot={{ r: 4, fill: "#10B981" }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Fee Collection vs Outstanding by Department</CardTitle>
            <CardDescription>Stacked balance comparison ({currency}) from active student invoices</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.charts.departmentDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip
                  formatter={(v) => formatMoney(Number(v ?? 0), currency)}
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="feesCollected" name="Collected" stackId="fees" fill="#10B981" radius={[0, 0, 6, 6]} isAnimationActive={false} />
                <Bar dataKey="feesOutstanding" name="Outstanding" stackId="fees" fill="#F59E0B" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Published Grade Distribution</CardTitle>
            <CardDescription>Across all published examination results</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {d.charts.gradeDistribution.length === 0 ? (
              <EmptyState title="No published grades" description="Publish exam results to visualize grade distribution." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={d.charts.gradeDistribution}
                    dataKey="count"
                    nameKey="grade"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {d.charts.gradeDistribution.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Department Student Distribution</CardTitle>
            <CardDescription>Active students and faculty allocation per department</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.charts.departmentDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="students" name="Students" fill="#4F46E5" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="teachers" name="Teachers" fill="#7C3AED" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Class-wise Academic Performance</CardTitle>
            <CardDescription>Average published examination percentage per class</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {d.charts.classPerformance.length === 0 ? (
              <EmptyState title="No published scores" description="Publish exam results to compare class averages." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.charts.classPerformance} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--text-muted)" }} unit="%" />
                  <YAxis type="category" dataKey="classCode" width={72} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <Tooltip
                    formatter={(v) => [`${v ?? ""}%`, "Class Average"]}
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="averagePercent" name="Avg %" fill="#7C3AED" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Operational Lists Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Low Attendance Alerts */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Low Attendance Alerts</CardTitle>
              <CardDescription>Students below configured threshold</CardDescription>
            </div>
            <Link href="/admin/reports" className="text-xs font-medium text-[var(--primary)] hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {d.lowAttendanceAlerts.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">All students are above threshold.</p>
            ) : (
              d.lowAttendanceAlerts.slice(0, 6).map((a) => (
                <Link
                  key={a.studentId}
                  href={`/admin/students/${a.studentId}`}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 hover:bg-[var(--surface-muted)] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text)]">{a.fullName}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {a.admissionNumber} • {a.sectionLabel}
                    </p>
                  </div>
                  <Badge variant="error">{a.percentage !== null ? `${a.percentage.toFixed(1)}%` : "N/A"}</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Payments */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Payments</CardTitle>
              <CardDescription>Latest confirmed transactions</CardDescription>
            </div>
            <Link href="/admin/fees" className="text-xs font-medium text-[var(--primary)] hover:underline">
              Ledger
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {d.recentPayments.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">No payments recorded yet.</p>
            ) : (
              d.recentPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text)]">{p.student.fullName}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {p.receiptNumber} • {p.method.replace(/_/g, " ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(p.amount, currency)}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">{formatDate(p.paidAt)}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Upcoming Exams & Activity */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Upcoming Exams</CardTitle>
              <CardDescription>Scheduled assessments</CardDescription>
            </div>
            <Link href="/admin/exams" className="text-xs font-medium text-[var(--primary)] hover:underline">
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {d.upcomingExams.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">No upcoming exams.</p>
            ) : (
              d.upcomingExams.map((ex) => (
                <Link
                  key={ex.id}
                  href="/admin/exams"
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 hover:bg-[var(--surface-muted)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text)]">{ex.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatDate(ex.startDate)} • {ex._count.subjects} subjects
                    </p>
                  </div>
                  <Badge variant={statusBadgeVariant(ex.status)}>{ex.status}</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Audit Activity Feed */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--primary)]" />
            <div>
              <CardTitle>Recent Administrative Activity</CardTitle>
              <CardDescription>Audited mutations recorded in PostgreSQL</CardDescription>
            </div>
          </div>
          <Link href="/admin/settings?tab=audit" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline">
            Audit Log <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-[var(--border)]">
            {d.recentActivity.map((log) => (
              <div key={log.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text)]">{log.summary}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {log.actor?.fullName || "System"} • {log.action.replace(/_/g, " ")}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                  {formatDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
