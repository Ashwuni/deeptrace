"use client";

import { motion } from "framer-motion";
import { confidenceToColor, confidenceToLabel, getRiskLevel } from "@/lib/utils";

interface ConfidenceMeterProps {
  confidence: number;
  riskScore: number;
  totalFindings: number;
  sourcesChecked: number;
}

export function ConfidenceMeter({ confidence, riskScore, totalFindings, sourcesChecked }: ConfidenceMeterProps) {
  const confColor = confidenceToColor(confidence);
  const confLabel = confidenceToLabel(confidence);
  const risk = getRiskLevel(riskScore);

  return (
    <div className="space-y-4">
      {/* Overall confidence arc */}
      <div className="glass rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-mono text-text-muted uppercase tracking-wider">
            Overall Confidence
          </span>
          <span className="text-xs font-mono" style={{ color: confColor }}>
            {confLabel}
          </span>
        </div>
        <div className="relative">
          <div className="flex justify-between text-xs text-text-muted mb-1.5">
            <span>0%</span>
            <span className="font-mono text-base font-bold" style={{ color: confColor }}>
              {(confidence * 100).toFixed(0)}%
            </span>
            <span>100%</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${confidence * 100}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="h-full rounded-full"
              style={{
                background: `linear-gradient(90deg, ${confColor}80, ${confColor})`,
                boxShadow: `0 0 8px ${confColor}40`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Risk score */}
      <div className="glass rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-mono text-text-muted uppercase tracking-wider">
            Risk Score
          </span>
          <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ color: risk.color, background: risk.bg }}>
            {risk.label}
          </span>
        </div>
        <div>
          <div className="flex justify-between text-xs text-text-muted mb-1.5">
            <span>Low Risk</span>
            <span className="font-mono text-base font-bold" style={{ color: risk.color }}>
              {riskScore}/100
            </span>
            <span>Critical</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${riskScore}%` }}
              transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
              className="h-full rounded-full"
              style={{
                background: `linear-gradient(90deg, #34d399, ${risk.color})`,
                boxShadow: `0 0 8px ${risk.color}40`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass rounded-xl p-4 text-center">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, delay: 0.3 }}
            className="text-2xl font-bold font-mono text-cyan-400"
          >
            {totalFindings}
          </motion.div>
          <div className="text-xs text-text-muted mt-1">Findings</div>
        </div>
        <div className="glass rounded-xl p-4 text-center">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, delay: 0.4 }}
            className="text-2xl font-bold font-mono text-indigo-400"
          >
            {sourcesChecked}
          </motion.div>
          <div className="text-xs text-text-muted mt-1">Sources</div>
        </div>
      </div>
    </div>
  );
}
