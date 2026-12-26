import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
        <ShieldOff className="h-7 w-7" />
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-amber-600">403 Forbidden</p>
      <h1 className="mt-1 text-2xl font-bold text-[var(--text)]">Access denied</h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
        You do not have permission to access this resource with your current account role.
      </p>
      <Button asChild className="mt-6">
        <Link href="/login">Back to login</Link>
      </Button>
    </div>
  );
}

