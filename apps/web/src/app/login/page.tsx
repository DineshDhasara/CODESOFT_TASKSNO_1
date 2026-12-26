"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  BookOpenCheck,
  BarChart3,
  Lock,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { loginSchema, forgotPasswordSchema, getDashboardPathForRole } from "@dhasara/shared";
import type { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { useUiStore, type SessionUser } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type LoginForm = { identifier: string; password: string; rememberMe?: boolean };
type ForgotForm = z.infer<typeof forgotPasswordSchema>;

interface AuthConfig {
  demoAccountsEnabled: boolean;
  demoAccounts: Array<{ role: string; label: string; email: string; hint: string }>;
}

const DEMO_PASSWORDS: Record<string, string> = {
  ADMIN: "Admin@Demo2027!",
  TEACHER: "Teacher@Demo2027!",
  STUDENT: "Student@Demo2027!",
};

export default function LoginPage() {
  const router = useRouter();
  const { setAuthSession } = useUiStore();
  const [showPassword, setShowPassword] = React.useState(false);
  const [mode, setMode] = React.useState<"login" | "forgot">("login");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const authConfig = useQuery({
    queryKey: ["auth", "config"],
    queryFn: async () => (await api.get<AuthConfig>("/auth/config")).data,
    staleTime: 5 * 60 * 1000,
  });

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", rememberMe: true },
  });

  const forgotForm = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onLogin = async (values: LoginForm) => {
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await api.post<{ user: SessionUser; csrfToken: string }>("/auth/login", values);
      setAuthSession(res.data.user, res.data.csrfToken);
      toast.success(`Welcome back, ${res.data.user.fullName}`);
      router.replace(getDashboardPathForRole(res.data.user.role));
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Unable to sign in. Please try again.";
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const onForgot = async (values: ForgotForm) => {
    setFormError(null);
    setForgotSuccess(null);
    setSubmitting(true);
    try {
      const res = await api.post<{ message: string; devPreviewToken?: string }>(
        "/auth/forgot-password",
        values,
      );
      setForgotSuccess(res.data.message);
      toast.success("Reset request processed");
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to process request.");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role: string, email: string) => {
    form.setValue("identifier", email, { shouldValidate: true });
    form.setValue("password", DEMO_PASSWORDS[role] ?? "", { shouldValidate: true });
    setFormError(null);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-[var(--bg)]">
      {/* Left Brand Illustration Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#312E81] via-[#4F46E5] to-[#6D28D9] p-12 text-white lg:flex">
        {/* Subtle geometric mesh */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.35) 0, transparent 40%), radial-gradient(circle at 80% 80%, rgba(167,139,250,0.45) 0, transparent 45%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md ring-1 ring-white/25">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">DHASARA</p>
            <p className="text-xs text-indigo-100">Education. Simplified.</p>
          </div>
        </div>

        {/* Original Education ERP SVG Illustration */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative my-8"
        >
          <svg
            viewBox="0 0 480 280"
            className="w-full max-w-md drop-shadow-2xl"
            role="img"
            aria-label="Illustration of DHASARA academic analytics dashboard"
          >
            <rect x="20" y="20" width="440" height="240" rx="20" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <rect x="40" y="42" width="110" height="196" rx="12" fill="rgba(15,23,42,0.28)" />
            <rect x="54" y="60" width="82" height="12" rx="6" fill="rgba(255,255,255,0.55)" />
            <rect x="54" y="88" width="72" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            <rect x="54" y="108" width="66" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            <rect x="54" y="128" width="78" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            <rect x="54" y="148" width="60" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            {/* Top KPI cards */}
            <rect x="168" y="42" width="84" height="58" rx="12" fill="rgba(255,255,255,0.18)" />
            <rect x="264" y="42" width="84" height="58" rx="12" fill="rgba(255,255,255,0.18)" />
            <rect x="360" y="42" width="80" height="58" rx="12" fill="rgba(16,185,129,0.35)" />
            <rect x="180" y="56" width="38" height="6" rx="3" fill="rgba(255,255,255,0.6)" />
            <rect x="180" y="72" width="52" height="14" rx="5" fill="#FFFFFF" />
            <rect x="276" y="56" width="44" height="6" rx="3" fill="rgba(255,255,255,0.6)" />
            <rect x="276" y="72" width="48" height="14" rx="5" fill="#FFFFFF" />
            <rect x="372" y="56" width="40" height="6" rx="3" fill="rgba(255,255,255,0.8)" />
            <rect x="372" y="72" width="46" height="14" rx="5" fill="#FFFFFF" />
            {/* Chart card */}
            <rect x="168" y="114" width="272" height="124" rx="12" fill="rgba(255,255,255,0.14)" />
            <path d="M 190 210 Q 230 165 268 182 T 346 150 T 420 135" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M 190 210 Q 230 165 268 182 T 346 150 T 420 135 L 420 220 L 190 220 Z" fill="rgba(255,255,255,0.16)" />
            <circle cx="268" cy="182" r="4.5" fill="#FDE68A" />
            <circle cx="346" cy="150" r="4.5" fill="#6EE7B7" />
            <circle cx="420" cy="135" r="5" fill="#FFFFFF" />
          </svg>

          <h2 className="mt-8 text-3xl font-bold leading-tight tracking-tight">
            One intelligent platform for your entire institution.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-indigo-100">
            Digitize admissions, attendance, examinations, published results, fee ledgers, and
            conflict-free timetables with strict role-based security.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm ring-1 ring-white/15">
              <BookOpenCheck className="mb-1.5 h-4 w-4 text-emerald-300" />
              <p className="font-semibold">Live Academics</p>
              <p className="text-indigo-200">Attendance & exams</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm ring-1 ring-white/15">
              <BarChart3 className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="font-semibold">Real Analytics</p>
              <p className="text-indigo-200">PostgreSQL-backed</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm ring-1 ring-white/15">
              <ShieldCheck className="mb-1.5 h-4 w-4 text-sky-300" />
              <p className="font-semibold">Zero-Trust RBAC</p>
              <p className="text-indigo-200">Argon2id + CSRF</p>
            </div>
          </div>
        </motion.div>

        <p className="relative text-xs text-indigo-200">
          © {new Date().getFullYear()} DHASARA Academy • Enterprise Student Management Platform
        </p>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-[var(--text)]">DHASARA</p>
              <p className="text-xs text-[var(--text-muted)]">Education. Simplified.</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-sm">
            {mode === "login" ? (
              <>
                <div className="mb-6">
                  <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Welcome back</h1>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    Sign in to access your authorized DHASARA portal.
                  </p>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    {formError}
                  </div>
                )}

                <form onSubmit={form.handleSubmit(onLogin)} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="identifier">Email or Username</Label>
                    <Input
                      id="identifier"
                      autoComplete="username"
                      placeholder="admin@dhasara.example"
                      {...form.register("identifier")}
                    />
                    {form.formState.errors.identifier && (
                      <p className="text-xs text-rose-600">{form.formState.errors.identifier.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setFormError(null);
                          setForgotSuccess(null);
                        }}
                        className="text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        className="pr-10"
                        {...form.register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {form.formState.errors.password && (
                      <p className="text-xs text-rose-600">{form.formState.errors.password.message}</p>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-[var(--border)] accent-[#4F46E5]"
                      {...form.register("rememberMe")}
                    />
                    Keep me signed in on this device
                  </label>

                  <Button type="submit" size="lg" className="w-full" loading={submitting}>
                    <Lock className="h-4 w-4" /> Sign in
                  </Button>
                </form>

                {/* Local-development demo selector (automatically disabled in production) */}
                {authConfig.data?.demoAccountsEnabled && authConfig.data.demoAccounts.length > 0 && (
                  <div className="mt-6 border-t border-[var(--border)] pt-5">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" /> Local Demo Accounts
                      </span>
                      <Badge variant="warning" className="text-[10px]">Dev Only</Badge>
                    </div>
                    <div className="grid gap-2">
                      {authConfig.data.demoAccounts.map((acc) => (
                        <button
                          key={acc.role}
                          type="button"
                          onClick={() => fillDemo(acc.role, acc.email)}
                          className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left transition-colors hover:border-[var(--primary)]/50 hover:bg-[var(--primary-soft)]/50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text)]">{acc.label}</p>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">{acc.email}</p>
                          </div>
                          <Badge variant={acc.role === "ADMIN" ? "primary" : acc.role === "TEACHER" ? "info" : "success"}>
                            Fill
                          </Badge>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setFormError(null);
                  }}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
                </button>
                <h1 className="text-xl font-bold text-[var(--text)]">Reset your password</h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Enter your institutional email address to request a secure reset link.
                </p>
                {formError && (
                  <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {formError}
                  </div>
                )}
                {forgotSuccess && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                    {forgotSuccess}
                  </div>
                )}
                <form onSubmit={forgotForm.handleSubmit(onForgot)} className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reset-email">Institutional Email</Label>
                    <Input id="reset-email" type="email" placeholder="you@dhasara.example" {...forgotForm.register("email")} />
                  </div>
                  <Button type="submit" className="w-full" loading={submitting}>
                    Send Reset Request
                  </Button>
                </form>
              </>
            )}
          </div>

          <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
            Protected by HTTP-only sessions, CSRF tokens &amp; role-based access control.
          </p>
        </div>
      </div>
    </div>
  );
}
