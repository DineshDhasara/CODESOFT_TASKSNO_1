"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

export default function TeacherClassesPage() {
  const q = useQuery({
    queryKey: ["teacher-assignments"],
    queryFn: async () =>
      (await api.get<Array<{ id: string; isClassTeacher: boolean; subject: { code: string; name: string; credits: string }; academicTerm: { name: string }; section: { name: string; class: { code: string; name: string }; _count: { students: number } } }>>("/teachers/me/assignments")).data,
  });
  if (q.isLoading) return <PageSkeleton />;
  return (
    <div className="space-y-5">
      <PageHeader title="My Classes & Subjects" description="Only subjects and sections assigned to your faculty profile." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(q.data ?? []).map((a) => (
          <Card key={a.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <Badge variant="primary">{a.subject.code}</Badge>
                {a.isClassTeacher && <Badge variant="success">Class Teacher</Badge>}
              </div>
              <p className="text-sm font-semibold">{a.subject.name}</p>
              <p className="text-[var(--text-muted)]">{a.section.class.name} • Section {a.section.name}</p>
              <p className="text-[var(--text-muted)]">{a.academicTerm.name} • {a.subject.credits} credits</p>
              <p className="font-semibold text-[var(--text)]">{a.section._count.students} enrolled students</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

