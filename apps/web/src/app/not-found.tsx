import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
        <GraduationCap className="h-7 w-7" />
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-[var(--primary)]">404 Error</p>
      <h1 className="mt-1 text-2xl font-bold text-[var(--text)]">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
        The page you are looking for does not exist or may have been moved.
      </p>
      <Button asChild className="mt-6">
        <Link href="/login">Return to DHASARA</Link>
      </Button>
    </div>
  );
}

