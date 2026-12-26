"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Megaphone, Archive } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, statusBadgeVariant } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui/states";

interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  audience: string;
  status: string;
  priority: string;
  publishedAt?: string | null;
  createdAt: string;
  author: { fullName: string; role: string };
}

export function AnnouncementsBoard({ canManage = false }: { canManage?: boolean }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    content: "",
    audience: "ALL",
    priority: "NORMAL",
    status: "PUBLISHED",
  });

  React.useEffect(() => {
    if (canManage && typeof window !== "undefined" && window.location.search.includes("new=1")) {
      setCreateOpen(true);
    }
  }, [canManage]);

  const query = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => (await api.get<AnnouncementItem[]>("/announcements")).data,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post("/announcements", form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setCreateOpen(false);
      setForm({ title: "", content: "", audience: "ALL", priority: "NORMAL", status: "PUBLISHED" });
      toast.success("Announcement saved & notifications dispatched");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed"),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/announcements/${id}/archive`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement archived");
    },
  });

  if (query.isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Announcements"
        description={canManage ? "Broadcast targeted updates and automatically trigger in-app notifications." : "Latest institutional notices and academic updates."}
        actions={
          canManage && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New Announcement
            </Button>
          )
        }
      />

      {(query.data ?? []).length === 0 ? (
        <EmptyState title="No announcements yet" description="Published institutional announcements will appear here." />
      ) : (
        <div className="space-y-3">
          {(query.data ?? []).map((a) => (
            <Card key={a.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Megaphone className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <CardTitle>{a.title}</CardTitle>
                    <CardDescription>
                      By {a.author.fullName} • {formatDateTime(a.publishedAt || a.createdAt)}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={statusBadgeVariant(a.priority)}>{a.priority}</Badge>
                  <Badge variant="primary">{a.audience.replace(/_/g, " ")}</Badge>
                  <Badge variant={statusBadgeVariant(a.status)}>{a.status}</Badge>
                  {canManage && a.status !== "ARCHIVED" && (
                    <Button variant="ghost" size="icon" onClick={() => archiveMutation.mutate(a.id)} aria-label="Archive announcement">
                      <Archive className="h-3.5 w-3.5 text-amber-600" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">{a.content}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {canManage && (
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent title="Create Announcement" description="Publishing sends persistent in-app notifications to the selected audience.">
            <div className="space-y-3">
              <div className="space-y-1"><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Important notice..." /></div>
              <div className="space-y-1"><Label>Message *</Label><Textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Write announcement details..." /></div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Audience</Label>
                  <NativeSelect value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                    <option value="ALL">All Users</option>
                    <option value="TEACHERS">Teachers</option>
                    <option value="STUDENTS">Students</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Priority</Label>
                  <NativeSelect value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <Label>Status</Label>
                  <NativeSelect value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="PUBLISHED">Publish Now</option>
                    <option value="DRAFT">Save Draft</option>
                  </NativeSelect>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button loading={createMutation.isPending} disabled={form.title.length < 3 || form.content.length < 5} onClick={() => createMutation.mutate()}>
                  Submit
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export default function AdminAnnouncementsPage() {
  return <AnnouncementsBoard canManage={true} />;
}
