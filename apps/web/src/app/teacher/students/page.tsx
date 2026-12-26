"use client";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { statusBadgeVariant } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Skeleton } from "@/components/ui/states";

export default function TeacherStudentsPage() {
  const [search, setSearch] = React.useState("");
  const q = useQuery({
    queryKey: ["teacher-students", search],
    queryFn: async () =>
      (await api.get<Array<{ id: string; admissionNumber: string; rollNumber?: string; fullName: string; email: string; status: string; class: { code: string }; section: { name: string } }>>(`/students?pageSize=60${search ? `&search=${encodeURIComponent(search)}` : ""}`)).data,
  });

  return (
    <div className="space-y-5">
      <PageHeader title="My Students" description="Students enrolled in your assigned class sections (record-level authorized)." />
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input className="pl-9 h-9 text-xs" placeholder="Search assigned students..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </CardContent>
      </Card>
      <Card className="overflow-x-auto">
        {q.isLoading ? (
          <div className="space-y-2 p-5">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-[11px] uppercase text-[var(--text-muted)]">
              <tr><th className="px-4 py-3">Roll No</th><th className="px-4 py-3">Admission No</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Section</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(q.data ?? []).map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono">{s.rollNumber || "—"}</td>
                  <td className="px-4 py-3 font-mono">{s.admissionNumber}</td>
                  <td className="px-4 py-3"><p className="font-semibold">{s.fullName}</p><p className="text-[11px] text-[var(--text-muted)]">{s.email}</p></td>
                  <td className="px-4 py-3">{s.class.code}-{s.section.name}</td>
                  <td className="px-4 py-3"><Badge variant={statusBadgeVariant(s.status)}>{s.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

