"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-rose-600">500 Error</p>
      <h1 className="mt-1 text-2xl font-bold text-[var(--text)]">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
        An unexpected error occurred while rendering this view. Please try again.
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={reset}>
          <RefreshCw className="h-4 w-4" /> Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/login">Go home</Link>
        </Button>
      </div>
    </div>
  );
}

