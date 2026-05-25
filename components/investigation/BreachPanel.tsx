"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Shield, AlertTriangle, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import type { BreachRecord } from "@/lib/types";
import { formatDate, abbreviateNumber, cn } from "@/lib/utils";

interface BreachPanelProps {
  breaches: BreachRecord[];
  email?: string;
}

export function BreachPanel({ breaches, email }: BreachPanelProps) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (breaches.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <CheckCircle className="w-12 h-12 text-emerald-400 mb-4" />
        <p className="text-text-primary font-medium">No Breaches Found</p>
        <p className="text-sm text-text-muted mt-1">
          {email ? `${email} was not found in known data breaches.` : "No breach exposure detected."}
        </p>
        <p className="text-xs text-text-dim mt-3">
          Powered by HaveIBeenPwned database
        </p>
      </div>
    );
  }

  const totalPwned = breaches.reduce((acc, b) => acc + (b.pwnCount ?? 0), 0);
  const verifiedCount = breaches.filter((b) => b.isVerified).length;
  const sensitiveCount = breaches.filter((b) => b.isSensitive).length;

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass rounded-lg p-3 text-center">
          <div className="text-xl font-bold text-rose-400 font-mono">{breaches.length}</div>
          <div className="text-xs text-text-muted">Breaches</div>
        </div>
        <div className="glass rounded-lg p-3 text-center">
          <div className="text-xl font-bold text-amber-400 font-mono">{verifiedCount}</div>
          <div className="text-xs text-text-muted">Verified</div>
        </div>
        <div className="glass rounded-lg p-3 text-center">
          <div className="text-xl font-bold text-rose-400 font-mono">{sensitiveCount}</div>
          <div className="text-xs text-text-muted">Sensitive</div>
        </div>
      </div>

      {/* Risk banner */}
      <div className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-lg border",
        breaches.length > 3
          ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
          : "bg-amber-500/10 border-amber-500/20 text-amber-400"
      )}>
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <div className="text-sm">
          <span className="font-semibold">
            {breaches.length > 3 ? "Critical" : "High"} Exposure Risk
          </span>
          <span className="text-text-muted ml-2 text-xs">
            Found across {abbreviateNumber(totalPwned)} compromised accounts
          </span>
        </div>
      </div>

      {/* Breach list */}
      <div className="space-y-2">
        <AnimatePresence>
          {breaches.map((breach, i) => (
            <motion.div
              key={breach.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-lg overflow-hidden"
            >
              <button
                onClick={() => setExpanded(expanded === breach.name ? null : breach.name)}
                className="w-full flex items-center justify-between p-4 hover:bg-white/3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text-primary">{breach.name}</span>
                      {breach.isVerified && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Verified
                        </span>
                      )}
                      {breach.isSensitive && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          Sensitive
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-text-muted">{formatDate(breach.breachDate)}</span>
                      <span className="text-xs text-text-muted">
                        {abbreviateNumber(breach.pwnCount ?? 0)} pwned
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="hidden sm:flex flex-wrap gap-1 max-w-[200px]">
                    {breach.dataClasses.slice(0, 3).map((dc) => (
                      <span key={dc} className="text-xs px-1.5 py-0.5 rounded bg-white/5 text-text-muted">
                        {dc}
                      </span>
                    ))}
                    {breach.dataClasses.length > 3 && (
                      <span className="text-xs text-text-muted">+{breach.dataClasses.length - 3}</span>
                    )}
                  </div>
                  {expanded === breach.name ? (
                    <ChevronUp className="w-4 h-4 text-text-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-text-muted" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {expanded === breach.name && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                      {breach.description && (
                        <p
                          className="text-sm text-text-secondary leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: breach.description }}
                        />
                      )}
                      <div>
                        <div className="text-xs font-mono text-text-muted mb-2 uppercase tracking-wider">
                          Exposed Data
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {breach.dataClasses.map((dc) => (
                            <span
                              key={dc}
                              className="text-xs px-2 py-1 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/15"
                            >
                              {dc}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-text-muted">Domain:</span>
                          <span className="ml-2 text-text-primary font-mono">{breach.domain || "—"}</span>
                        </div>
                        <div>
                          <span className="text-text-muted">Added to HIBP:</span>
                          <span className="ml-2 text-text-primary">{formatDate(breach.addedDate)}</span>
                        </div>
                        <div>
                          <span className="text-text-muted">Fabricated:</span>
                          <span className={cn("ml-2 font-medium", breach.isFabricated ? "text-amber-400" : "text-emerald-400")}>
                            {breach.isFabricated ? "Yes" : "No"}
                          </span>
                        </div>
                        <div>
                          <span className="text-text-muted">Spam List:</span>
                          <span className={cn("ml-2 font-medium", breach.isSpamList ? "text-amber-400" : "text-emerald-400")}>
                            {breach.isSpamList ? "Yes" : "No"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <p className="text-xs text-text-dim text-center">
        Data sourced from HaveIBeenPwned. Passwords are never displayed.
      </p>
    </div>
  );
}
