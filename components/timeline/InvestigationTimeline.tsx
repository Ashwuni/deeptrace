"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  Clock, Shield, Globe, Building2, MapPin, Briefcase, AlertCircle, ExternalLink
} from "lucide-react";
import type { TimelineEvent } from "@/lib/types";
import { formatDate, confidenceToColor, cn } from "@/lib/utils";

interface InvestigationTimelineProps {
  events: TimelineEvent[];
}

const CATEGORY_CONFIG: Record<TimelineEvent["category"], { icon: React.ComponentType<React.SVGProps<SVGSVGElement>>, color: string, label: string }> = {
  breach: { icon: Shield, color: "#ef4444", label: "Breach" },
  domain: { icon: Globe, color: "#22d3ee", label: "Domain" },
  company: { icon: Building2, color: "#34d399", label: "Company" },
  address: { icon: MapPin, color: "#fbbf24", label: "Address" },
  employment: { icon: Briefcase, color: "#818cf8", label: "Employment" },
  legal: { icon: AlertCircle, color: "#fb923c", label: "Legal" },
  social: { icon: Clock, color: "#a78bfa", label: "Social" },
  other: { icon: Clock, color: "#64748b", label: "Event" },
};

export function InvestigationTimeline({ events }: InvestigationTimelineProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-text-muted">
        <Clock className="w-10 h-10 mb-4 opacity-20" />
        <p className="text-sm">Timeline events will appear as data is gathered</p>
      </div>
    );
  }

  // Group by year
  const grouped = events.reduce<Record<string, TimelineEvent[]>>((acc, event) => {
    const year = event.date ? new Date(event.date).getFullYear().toString() : "Unknown";
    if (!acc[year]) acc[year] = [];
    acc[year].push(event);
    return acc;
  }, {});

  const years = Object.keys(grouped).sort((a, b) => parseInt(b) - parseInt(a));

  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-7 top-0 bottom-0 w-px bg-gradient-to-b from-cyan-500/30 via-cyan-500/10 to-transparent" />

      <div className="space-y-8">
        {years.map((year) => (
          <div key={year}>
            {/* Year label */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-14 h-6 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center z-10 relative">
                <span className="text-xs font-mono font-bold text-cyan-400">{year}</span>
              </div>
            </div>

            {/* Events in year */}
            <div className="space-y-3 ml-4">
              <AnimatePresence>
                {grouped[year].map((event, i) => {
                  const config = CATEGORY_CONFIG[event.category];
                  const Icon = config.icon;
                  const confColor = confidenceToColor(event.confidence);

                  return (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.08 }}
                      className="flex items-start gap-4"
                    >
                      {/* Node dot */}
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-1 z-10 relative"
                        style={{
                          background: `${config.color}15`,
                          border: `1px solid ${config.color}40`,
                          boxShadow: `0 0 8px ${config.color}20`,
                        }}
                      >
                        <Icon className="w-3 h-3" style={{ color: config.color }} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 glass rounded-xl p-4 hover:border-white/10 transition-all cursor-default group">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="text-xs px-1.5 py-0.5 rounded font-mono"
                                style={{
                                  background: `${config.color}12`,
                                  color: config.color,
                                  border: `1px solid ${config.color}25`,
                                }}
                              >
                                {config.label}
                              </span>
                              <h4 className="text-sm font-medium text-text-primary truncate">{event.title}</h4>
                            </div>
                            <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">
                              {event.description}
                            </p>
                            {/* Source */}
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-xs text-text-muted">Source:</span>
                              <span className="text-xs font-mono text-text-muted">{event.source.provider}</span>
                              {event.source.url && (
                                <a
                                  href={event.source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-cyan-400/50 hover:text-cyan-400 transition-colors"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Date + confidence */}
                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono text-text-muted">{formatDate(event.date)}</div>
                            <div
                              className="text-xs font-mono mt-1"
                              style={{ color: confColor }}
                            >
                              {(event.confidence * 100).toFixed(0)}%
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
