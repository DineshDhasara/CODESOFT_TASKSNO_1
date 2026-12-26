import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(amount: string | number | null | undefined, currency = "INR"): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatCompactMoney(amount: string | number, currency = "INR"): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(num);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00Z` : value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function getInitials(name?: string | null): string {
  if (!name) return "EM";
  return name
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function statusBadgeVariant(
  status?: string | null,
): "success" | "warning" | "error" | "info" | "neutral" | "primary" {
  switch ((status || "").toUpperCase()) {
    case "ACTIVE":
    case "PAID":
    case "PRESENT":
    case "PUBLISHED":
    case "PASS":
      return "success";
    case "PARTIALLY_PAID":
    case "LATE":
    case "SCHEDULED":
    case "ON_LEAVE":
    case "ADVISORY":
    case "HIGH":
      return "warning";
    case "ABSENT":
    case "OVERDUE":
    case "SUSPENDED":
    case "FAIL":
    case "URGENT":
    case "REVERSED":
      return "error";
    case "EXCUSED":
    case "COMPLETED":
    case "GRADUATED":
    case "NORMAL":
      return "info";
    case "DRAFT":
    case "ARCHIVED":
    case "UNPAID":
    case "CANCELLED":
    case "RESIGNED":
    default:
      return "neutral";
  }
}

