"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, AlertTriangle, Info, Link2, TrendingUp } from "lucide-react";
import ReactMarkdown from "react-markdown";
import type { AIInsight } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AIInsightsPanelProps {
  insights: AIInsight[];
  summary: string;
  isStreaming: boolean;
}

const INSIGHT_CONFIG = {
  warning: { icon: AlertTriangle, color: "#fb923c", bg: "rgba(251, 146, 60, 0.08)", border: "rgba(251, 146, 60, 0.2)" },
  correlation: { icon: Link2, color: "#818cf8", bg: "rgba(129, 140, 248, 0.08)", border: "rgba(129, 140, 248, 0.2)" },
  anomaly: { icon: TrendingUp, color: "#f472b6", bg: "rgba(244, 114, 182, 0.08)", border: "rgba(244, 114, 182, 0.2)" },
  info: { icon: Info, color: "#22d3ee", bg: "rgba(34, 211, 238, 0.08)", border: "rgba(34, 211, 238, 0.2)" },
  summary: { icon: Sparkles, color: "#a78bfa", bg: "rgba(167, 139, 250, 0.08)", border: "rgba(167, 139, 250, 0.2)" },
};

const SEVERITY_COLORS = {
  critical: "text-rose-400",
  high: "text-orange-400",
  medium: "text-amber-400",
  low: "text-emerald-400",
};

export function AIInsightsPanel({ insights, summary, isStreaming }: AIInsightsPanelProps) {
  return (
    <div className="space-y-4">
      {/* AI Insights */}
      <AnimatePresence>
        {insights.map((insight, i) => {
          const config = INSIGHT_CONFIG[insight.type];
          const Icon = config.icon;
          return (
            <motion.div
              key={insight.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="rounded-xl p-4 border"
              style={{ background: config.bg, borderColor: config.border }}
            >
              <div className="flex items-start gap-3">
                <Icon className="w-4 h-4 mt-0.5 shrink-0" style={{ color: config.color }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-text-primary">{insight.title}</span>
                    {insight.severity && (
                      <span className={cn("text-xs font-mono uppercase", SEVERITY_COLORS[insight.severity])}>
                        {insight.severity}
                      </span>
                    )}
                    <span className="text-xs text-text-muted ml-auto">
                      {(insight.confidence * 100).toFixed(0)}% conf
                    </span>
                  </div>
                  <p className="text-sm text-text-secondary leading-relaxed">{insight.content}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* AI Summary */}
      {(summary || isStreaming) && (
        <div className="glass rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-mono font-medium text-text-secondary tracking-wide">
              AI INTELLIGENCE SUMMARY
            </span>
            {isStreaming && (
              <motion.span
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="text-xs text-cyan-400 font-mono ml-auto"
              >
                GENERATING...
              </motion.span>
            )}
          </div>
          <div className="prose prose-sm prose-invert max-w-none text-text-secondary [&>h2]:text-text-primary [&>h2]:text-sm [&>h2]:font-semibold [&>h2]:mt-3 [&>h2]:mb-1 [&>p]:text-xs [&>p]:leading-relaxed [&>ul]:text-xs [&>ul]:space-y-1 [&>ul>li]:text-text-secondary">
            <ReactMarkdown>{summary}</ReactMarkdown>
          </div>
          {isStreaming && (
            <span className="inline-block w-2 h-3 bg-cyan-400 animate-pulse rounded-sm ml-1" />
          )}
        </div>
      )}

      {!summary && !isStreaming && insights.length === 0 && (
        <div className="text-center py-10 text-text-muted">
          <Sparkles className="w-8 h-8 mx-auto mb-3 opacity-20" />
          <p className="text-sm">AI insights will appear after investigation completes</p>
        </div>
      )}
    </div>
  );
}
