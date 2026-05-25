"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Shield, AlertTriangle, CheckCircle2, HelpCircle, Loader2, Activity } from "lucide-react";
import type { RiskAssessment } from "@/lib/types/dossier";
import { cn } from "@/lib/utils";

interface RiskBannerProps {
  risk: RiskAssessment;
  isScanning: boolean;
}

const OVERALL_CONFIG = {
  SCANNING: { label: "SCANNING", color: "#22d3ee", bg: "rgba(34, 211, 238, 0.06)", border: "rgba(34, 211, 238, 0.2)", pulse: true },
  CLEAR: { label: "ALL CLEAR", color: "#34d399", bg: "rgba(52, 211, 153, 0.06)", border: "rgba(52, 211, 153, 0.2)", pulse: false },
  LOW: { label: "LOW RISK", color: "#34d399", bg: "rgba(52, 211, 153, 0.06)", border: "rgba(52, 211, 153, 0.2)", pulse: false },
  MEDIUM: { label: "MEDIUM RISK", color: "#fbbf24", bg: "rgba(251, 191, 36, 0.07)", border: "rgba(251, 191, 36, 0.25)", pulse: false },
  HIGH: { label: "HIGH RISK", color: "#fb923c", bg: "rgba(251, 146, 60, 0.08)", border: "rgba(251, 146, 60, 0.3)", pulse: false },
  CRITICAL: { label: "CRITICAL RISK", color: "#ef4444", bg: "rgba(239, 68, 68, 0.08)", border: "rgba(239, 68, 68, 0.3)", pulse: true },
};

type RiskFlagStatus = "CLEAR" | "FLAGGED" | "UNKNOWN" | "SCANNING";

interface Flag {
  id: string;
  label: string;
  status: RiskFlagStatus;
  detail?: string;
}

export function RiskBanner({ risk, isScanning }: RiskBannerProps) {
  const overall = OVERALL_CONFIG[risk.overall] || OVERALL_CONFIG.SCANNING;

  const flags: Flag[] = [
    {
      id: "wanted",
      label: "FBI / USMS Wanted",
      status: risk.wantedStatus?.status ?? "SCANNING",
      detail: risk.wantedStatus?.count
        ? `${risk.wantedStatus.count} record(s) — ${(risk.wantedStatus.charges ?? []).slice(0, 2).join(", ")}`
        : risk.wantedStatus?.agencies?.length
          ? `Checked: ${risk.wantedStatus.agencies.join(", ")}`
          : undefined,
    },
    {
      id: "sex_offender",
      label: "Sex Offender Registry",
      status: risk.sexOffender.status,
      detail: risk.sexOffender.count ? `${risk.sexOffender.count} registration(s)` : undefined,
    },
    {
      id: "criminal",
      label: "Criminal Records",
      status: risk.criminalRecord.status,
      detail: risk.criminalRecord.count ? `${risk.criminalRecord.count} case(s)` : undefined,
    },
    {
      id: "federal",
      label: "Federal Court Records",
      status: risk.federalRecord.status,
      detail: risk.federalRecord.count ? `${risk.federalRecord.count} case(s)` : undefined,
    },
    {
      id: "bankruptcy",
      label: "Bankruptcy",
      status: risk.bankruptcy.status,
      detail: risk.bankruptcy.filingDate ? `Filed ${risk.bankruptcy.filingDate}` : undefined,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl overflow-hidden"
      style={{ background: overall.bg, border: `1px solid ${overall.border}` }}
    >
      {/* Header row */}
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: overall.border }}>
        <div className="flex items-center gap-3">
          {isScanning ? (
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: overall.color }} />
          ) : risk.overall === "CLEAR" || risk.overall === "LOW" ? (
            <CheckCircle2 className="w-5 h-5" style={{ color: overall.color }} />
          ) : (
            <AlertTriangle className="w-5 h-5" style={{ color: overall.color }} />
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-widest font-mono" style={{ color: overall.color }}>
                RISK ASSESSMENT
              </span>
              {overall.pulse && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: overall.color }} />
                  <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: overall.color }} />
                </span>
              )}
            </div>
            <div className="text-xs text-text-muted mt-0.5">
              {isScanning ? "Investigation in progress..." : `${flags.filter(f => f.status === "CLEAR").length} checks clear · ${flags.filter(f => f.status === "FLAGGED").length} flagged`}
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="text-lg font-black font-mono tracking-wider" style={{ color: overall.color }}>
            {overall.label}
          </div>
          {risk.overallScore > 0 && (
            <div className="text-xs font-mono text-text-muted">
              Risk Score: {risk.overallScore}/100
            </div>
          )}
        </div>
      </div>

      {/* Flag grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-white/5">
        {flags.map((flag) => (
          <FlagCell key={flag.id} flag={flag} isScanning={isScanning} />
        ))}
      </div>

      {/* Identity confidence */}
      {!isScanning && risk.identityConfidence !== "UNVERIFIED" && (
        <div className="px-5 py-3 border-t flex items-center justify-between" style={{ borderColor: overall.border }}>
          <span className="text-xs text-text-muted font-mono">IDENTITY CONFIDENCE</span>
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-32 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${risk.identityScore * 100}%` }}
                transition={{ duration: 1, ease: "easeOut" }}
                className="h-full rounded-full"
                style={{ background: risk.identityScore > 0.7 ? "#34d399" : risk.identityScore > 0.4 ? "#fbbf24" : "#fb923c" }}
              />
            </div>
            <span className="text-xs font-bold font-mono" style={{
              color: risk.identityScore > 0.7 ? "#34d399" : risk.identityScore > 0.4 ? "#fbbf24" : "#fb923c"
            }}>
              {risk.identityConfidence}
            </span>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function FlagCell({ flag, isScanning }: { flag: Flag; isScanning: boolean }) {
  const isScanningSelf = flag.status === "SCANNING" || (isScanning && flag.status === "UNKNOWN");

  const config = {
    CLEAR: { icon: CheckCircle2, color: "#34d399", text: "CLEAR", bg: "rgba(52, 211, 153, 0.05)" },
    FLAGGED: { icon: AlertTriangle, color: "#ef4444", text: "FLAGGED", bg: "rgba(239, 68, 68, 0.08)" },
    UNKNOWN: { icon: HelpCircle, color: "#64748b", text: "UNKNOWN", bg: "transparent" },
    SCANNING: { icon: Loader2, color: "#22d3ee", text: "SCANNING", bg: "transparent" },
  };

  const cfg = config[flag.status];
  const Icon = cfg.icon;

  return (
    <div className="flex flex-col gap-1.5 p-4" style={{ background: cfg.bg }}>
      <div className="flex items-center gap-1.5">
        <Icon
          className={cn("w-3.5 h-3.5 shrink-0", isScanningSelf && "animate-spin")}
          style={{ color: cfg.color }}
        />
        <span className="text-xs font-bold font-mono tracking-wide" style={{ color: cfg.color }}>
          {isScanningSelf ? "SCANNING..." : cfg.text}
        </span>
      </div>
      <span className="text-xs text-text-muted leading-tight">{flag.label}</span>
      {flag.detail && (
        <span className="text-xs font-medium" style={{ color: cfg.color }}>{flag.detail}</span>
      )}
    </div>
  );
}
