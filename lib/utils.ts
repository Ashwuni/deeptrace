import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { EntityType, ConfidenceLevel } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Detect entity type from raw input
export function detectEntityType(input: string): EntityType {
  const trimmed = input.trim();

  // Email
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "email";

  // Phone (various formats)
  if (/^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/.test(trimmed.replace(/\s/g, ""))) return "phone";

  // IP address
  if (/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(trimmed)) return "ip";

  // Domain (no spaces, has TLD)
  if (/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.[a-zA-Z]{2,}$/.test(trimmed) && !trimmed.includes(" ")) return "domain";

  // Username (starts with @, or no spaces short string)
  if (trimmed.startsWith("@") || (/^[a-zA-Z0-9._-]{3,30}$/.test(trimmed) && !trimmed.includes(" "))) return "username";

  // Address (contains number + street keywords)
  if (/^\d+\s+\w+/.test(trimmed) && /(st|ave|blvd|dr|rd|ln|way|ct|pl|street|avenue|road|drive|lane)\b/i.test(trimmed)) return "address";

  // Company (has LLC, Inc, Corp, etc.)
  if (/(llc|inc|corp|ltd|company|co\.|enterprises|group|holdings)\b/i.test(trimmed)) return "company";

  // Default: full name (has space, 2+ words)
  if (trimmed.includes(" ") && trimmed.split(" ").length >= 2) return "name";

  return "username";
}

export function getEntityTypeLabel(type: EntityType): string {
  const labels: Record<EntityType, string> = {
    email: "Email Address",
    phone: "Phone Number",
    username: "Username",
    name: "Full Name",
    address: "Physical Address",
    domain: "Domain Name",
    company: "Company",
    ip: "IP Address",
  };
  return labels[type];
}

export function getEntityTypeIcon(type: EntityType): string {
  const icons: Record<EntityType, string> = {
    email: "mail",
    phone: "phone",
    username: "at-sign",
    name: "user",
    address: "map-pin",
    domain: "globe",
    company: "building-2",
    ip: "network",
  };
  return icons[type];
}

export function getEntityTypeColor(type: EntityType): string {
  const colors: Record<EntityType, string> = {
    email: "#22d3ee",
    phone: "#34d399",
    username: "#818cf8",
    name: "#a78bfa",
    address: "#fbbf24",
    domain: "#fb923c",
    company: "#f472b6",
    ip: "#94a3b8",
  };
  return colors[type];
}

export function confidenceToLevel(score: number): ConfidenceLevel {
  if (score >= 0.8) return "high";
  if (score >= 0.5) return "medium";
  if (score >= 0.2) return "low";
  return "unknown";
}

export function confidenceToColor(score: number): string {
  if (score >= 0.8) return "#34d399"; // emerald
  if (score >= 0.5) return "#fbbf24"; // amber
  if (score >= 0.2) return "#fb923c"; // orange
  return "#94a3b8"; // gray
}

export function confidenceToLabel(score: number): string {
  if (score >= 0.8) return "High";
  if (score >= 0.5) return "Medium";
  if (score >= 0.2) return "Low";
  return "Unknown";
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "Unknown";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

export function formatRelativeDate(dateStr: string): string {
  if (!dateStr) return "Unknown";
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
    if (days < 365) return `${Math.floor(days / 30)} months ago`;
    return `${Math.floor(days / 365)} years ago`;
  } catch {
    return dateStr;
  }
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

export function sanitizeInput(input: string): string {
  return input.trim().replace(/[<>]/g, "").substring(0, 500);
}

// Risk score categorization
export function getRiskLevel(score: number): { label: string; color: string; bg: string } {
  if (score >= 80) return { label: "Critical", color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)" };
  if (score >= 60) return { label: "High", color: "#fb923c", bg: "rgba(251, 146, 60, 0.1)" };
  if (score >= 40) return { label: "Medium", color: "#fbbf24", bg: "rgba(251, 191, 36, 0.1)" };
  if (score >= 20) return { label: "Low", color: "#34d399", bg: "rgba(52, 211, 153, 0.1)" };
  return { label: "Minimal", color: "#64748b", bg: "rgba(100, 116, 139, 0.1)" };
}

export function abbreviateNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

// Extract domain from email
export function emailToDomain(email: string): string {
  return email.split("@")[1] || "";
}

// Normalize phone number
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

// Mask sensitive data for display
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;
  const maskedUser = user.length > 2 ? user[0] + "*".repeat(user.length - 2) + user[user.length - 1] : user;
  return `${maskedUser}@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return phone;
  return digits.replace(/(\d{3})(\d+)(\d{4})/, "$1-****-$3");
}

// Delay utility for animations/rate limiting
export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
