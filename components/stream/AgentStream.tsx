"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal, CheckCircle2, XCircle, Loader2, Brain, Zap, FileCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentStep {
  id: string;
  type: "thought" | "tool_call" | "tool_result" | "error" | "complete";
  displayName?: string;
  message: string;
  status: "pending" | "running" | "done" | "error";
  timestamp: string;
}

interface AgentStreamProps {
  steps: AgentStep[];
  isRunning: boolean;
  claudeThought?: string;
  activeToolCount: number;
}

export function AgentStream({ steps, isRunning, claudeThought, activeToolCount }: AgentStreamProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [steps.length]);

  return (
    <div className="glass rounded-xl overflow-hidden flex flex-col h-full min-h-[300px] max-h-[500px]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 shrink-0">
        <div className="flex items-center gap-2">
          <Brain className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-xs font-mono font-medium text-text-secondary tracking-wider uppercase">
            INVESTIGATION STREAM
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isRunning && (
            <>
              {activeToolCount > 0 && (
                <span className="text-xs font-mono text-cyan-400/70">
                  {activeToolCount} active
                </span>
              )}
              <motion.div
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="flex items-center gap-1.5 text-xs font-mono text-cyan-400"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                LIVE
              </motion.div>
            </>
          )}
          {!isRunning && steps.length > 0 && (
            <span className="text-xs font-mono text-emerald-400">COMPLETE</span>
          )}
        </div>
      </div>

      {/* Steps */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 font-mono text-xs">
        <AnimatePresence initial={false}>
          {steps.map((step) => (
            <motion.div
              key={step.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.15 }}
              className={cn(
                "flex items-start gap-2 py-0.5",
                step.status === "error" && "text-rose-400/80"
              )}
            >
              <StepIcon step={step} />
              <span className={cn(
                "flex-1 leading-relaxed break-words",
                step.type === "thought" ? "text-text-muted" :
                step.type === "tool_call" && step.status === "running" ? "text-cyan-300" :
                step.type === "tool_result" && step.status === "done" ? "text-emerald-400/80" :
                step.status === "error" ? "text-rose-400" :
                "text-text-secondary"
              )}>
                {step.displayName && step.type === "tool_call" && (
                  <span className="text-cyan-400/60 mr-1">[{step.displayName}]</span>
                )}
                {step.message}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>

        {isRunning && (
          <motion.div
            animate={{ opacity: [0.3, 0.8, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="flex items-center gap-2 text-cyan-400/60 pt-1"
          >
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Investigating...</span>
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Claude's current thought */}
      <AnimatePresence>
        {claudeThought && isRunning && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-cyan-500/10 overflow-hidden shrink-0"
          >
            <div className="px-4 py-3 bg-cyan-500/3">
              <div className="flex items-start gap-2">
                <Zap className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
                <p className="text-xs text-text-secondary leading-relaxed line-clamp-3">
                  {claudeThought}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StepIcon({ step }: { step: AgentStep }) {
  if (step.status === "running") return <Loader2 className="w-3 h-3 text-cyan-400 animate-spin mt-0.5 shrink-0" />;
  if (step.status === "error") return <XCircle className="w-3 h-3 text-rose-400 mt-0.5 shrink-0" />;
  if (step.type === "complete") return <FileCheck className="w-3 h-3 text-emerald-400 mt-0.5 shrink-0" />;
  if (step.type === "tool_result" && step.status === "done") return <CheckCircle2 className="w-3 h-3 text-emerald-400/70 mt-0.5 shrink-0" />;
  if (step.type === "thought") return <span className="text-cyan-400/40 mt-0.5 shrink-0">›</span>;
  return <span className="text-text-dim mt-0.5 shrink-0">·</span>;
}
