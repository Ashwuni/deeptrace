"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal, CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react";
import type { AgentLogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AgentTerminalProps {
  logs: AgentLogEntry[];
  isRunning: boolean;
  activeProviders: string[];
}

const LOG_ICONS = {
  thought: Sparkles,
  action: Loader2,
  result: CheckCircle2,
  error: AlertCircle,
  complete: CheckCircle2,
};

const LOG_COLORS = {
  thought: "text-cyan-400",
  action: "text-indigo-400",
  result: "text-emerald-400",
  error: "text-rose-400",
  complete: "text-emerald-400",
};

const LOG_PREFIXES = {
  thought: "»",
  action: "→",
  result: "✓",
  error: "✗",
  complete: "●",
};

export function AgentTerminal({ logs, isRunning, activeProviders }: AgentTerminalProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs.length]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-mono font-medium text-text-secondary tracking-wide">
            AGENT TERMINAL
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isRunning && (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-xs font-mono text-cyan-400">ACTIVE</span>
            </>
          )}
          {!isRunning && logs.length > 0 && (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-xs font-mono text-emerald-400">COMPLETE</span>
            </>
          )}
        </div>
      </div>

      {/* Active providers banner */}
      <AnimatePresence>
        {activeProviders.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-2 bg-cyan-500/5 border-b border-cyan-500/10">
              <div className="flex flex-wrap gap-1.5">
                {activeProviders.map((p) => (
                  <span
                    key={p}
                    className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded"
                  >
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Log entries */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1.5 font-mono text-xs">
        {logs.length === 0 && !isRunning && (
          <div className="text-text-muted text-center py-8">
            <Terminal className="w-8 h-8 mx-auto mb-3 opacity-20" />
            <p>Agent log will appear here during investigation</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {logs.map((log) => {
            const Icon = LOG_ICONS[log.type];
            const color = LOG_COLORS[log.type];
            const prefix = LOG_PREFIXES[log.type];

            return (
              <motion.div
                key={log.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="flex items-start gap-2 group"
              >
                <span className={cn("mt-0.5 shrink-0", color, log.type === "action" && "animate-spin")}>
                  {log.type === "action" ? (
                    <Loader2 className="w-3 h-3" />
                  ) : (
                    <span className="text-xs">{prefix}</span>
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <span className={cn("break-all", log.type === "thought" ? "text-text-secondary" : color)}>
                    {log.message}
                  </span>
                  {log.provider && (
                    <span className="ml-2 text-text-muted">[{log.provider}]</span>
                  )}
                  {log.confidence !== undefined && (
                    <span className="ml-2 text-text-muted">
                      conf:{(log.confidence * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                <span className="text-text-dim shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  {new Date(log.timestamp).toLocaleTimeString("en-US", { hour12: false, timeStyle: "medium" })}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {isRunning && (
          <motion.div
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="flex items-center gap-2 text-cyan-400"
          >
            <span>»</span>
            <span className="agent-cursor">Processing</span>
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
