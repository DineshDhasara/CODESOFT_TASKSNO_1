"use client";
import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CreditCard, Save } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, triggerDownload } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageHeader, PageSkeleton } from "@/components/ui/states";

export default function StudentProfilePage() {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ["student", "me"],
    queryFn: async () =>
      (await api.get<{ id: string; admissionNumber: string; fullName: string; email: string; phone?: string; address?: string; emergencyContact?: string; bloodGroup?: string; admissionDate: string; rollNumber?: string; department: { name: string }; class: { name: string }; section: { name: string } }>("/students/me")).data,
  });

  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [emergencyContact, setEmergencyContact] = React.useState("");

  React.useEffect(() => {
    if (q.data) {
      setPhone(q.data.phone ?? "");
      setAddress(q.data.address ?? "");
      setEmergencyContact(q.data.emergencyContact ?? "");
    }
  }, [q.data]);

  const updateMutation = useMutation({
    mutationFn: () => api.patch("/students/me", { phone: phone || null, address: address || null, emergencyContact: emergencyContact || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student", "me"] });
      toast.success("Contact information updated");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Failed to update"),
  });

  if (q.isLoading || !q.data) return <PageSkeleton />;
  const st = q.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Profile"
        description="Official academic details are read-only. You may update your personal contact fields below."
        actions={
          <Button variant="outline" size="sm" onClick={() => triggerDownload(`/students/${st.id}/id-card`, `id-${st.admissionNumber}.pdf`)}>
            <CreditCard className="h-3.5 w-3.5" /> Download ID Card
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Official Enrollment Record</CardTitle><CardDescription>Managed by the Institution Registrar</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-[var(--text-muted)]">Full Name:</span> <strong>{st.fullName}</strong></p>
            <p><span className="text-[var(--text-muted)]">Admission No:</span> <strong className="font-mono">{st.admissionNumber}</strong></p>
            <p><span className="text-[var(--text-muted)]">Roll No:</span> {st.rollNumber || "—"}</p>
            <p><span className="text-[var(--text-muted)]">Email:</span> {st.email}</p>
            <p><span className="text-[var(--text-muted)]">Department:</span> {st.department.name}</p>
            <p><span className="text-[var(--text-muted)]">Class / Section:</span> {st.class.name} - {st.section.name}</p>
            <p><span className="text-[var(--text-muted)]">Blood Group:</span> {st.bloodGroup || "—"}</p>
            <p><span className="text-[var(--text-muted)]">Admission Date:</span> {formatDate(st.admissionDate)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Editable Contact Details</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            <div className="space-y-1"><Label>Emergency Contact</Label><Input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} /></div>
            <div className="space-y-1"><Label>Address</Label><Input value={address} onChange={(e) => setAddress(e.target.value)} /></div>
            <Button loading={updateMutation.isPending} onClick={() => updateMutation.mutate()}><Save className="h-3.5 w-3.5" /> Save Contact Info</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

