"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Network, Clock, Sparkles, FileText, Search, AlertTriangle,
  CheckCircle2, Activity, ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { detectEntityType } from "@/lib/utils";
import { useInvestigationStore } from "@/stores/investigationStore";
import { InvestigationHeader } from "@/components/investigation/InvestigationHeader";
import { AgentTerminal } from "@/components/investigation/AgentTerminal";
import { BreachPanel } from "@/components/investigation/BreachPanel";
import { AIInsightsPanel } from "@/components/investigation/AIInsightsPanel";
import { ConfidenceMeter } from "@/components/investigation/ConfidenceMeter";
import { InvestigationTimeline } from "@/components/timeline/InvestigationTimeline";
import { ReportPanel } from "@/components/report/ReportPanel";
import dynamic from "next/dynamic";
import type { StreamEvent } from "@/lib/types";

// Lazy-load graph to avoid SSR issues
const RelationshipGraph = dynamic(
  () => import("@/components/graph/RelationshipGraph").then((m) => ({ default: m.RelationshipGraph })),
  { ssr: false, loading: () => <div className="flex items-center justify-center h-full text-text-muted text-sm">Loading graph...</div> }
);

type TabId = "overview" | "graph" | "timeline" | "breaches" | "insights" | "report";

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "graph", label: "Graph", icon: Network },
  { id: "timeline", label: "Timeline", icon: Clock },
  { id: "breaches", label: "Breaches", icon: Shield },
  { id: "insights", label: "AI Insights", icon: Sparkles },
  { id: "report", label: "Report", icon: FileText },
];

function InvestigateContent() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const abortRef = useRef<AbortController | null>(null);

  const {
    query, status, agentLog, graph, timeline, insights, breaches, summary,
    sourcesChecked, activeProviders, overallConfidence, riskScore, totalFindings, result,
    startInvestigation, handleStreamEvent, reset,
  } = useInvestigationStore();

  const runInvestigation = async (q: string) => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    const entityType = detectEntityType(q);
    startInvestigation(q);

    try {
      const res = await fetch("/api/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, entityType }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) throw new Error("Stream failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const event: StreamEvent = JSON.parse(line.slice(6));
              handleStreamEvent(event);
            } catch {
              // ignore parse errors
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        handleStreamEvent({
          type: "error",
          data: { message: (err as Error).message },
          timestamp: new Date().toISOString(),
        });
      }
    }
  };

  // Auto-run from URL param
  useEffect(() => {
    const q = searchParams.get("q");
    if (q && q !== query) {
      runInvestigation(q);
    }
  }, [searchParams]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleNewSearch = (q: string) => {
    reset();
    runInvestigation(q);
    window.history.pushState({}, "", `/investigate?q=${encodeURIComponent(q)}`);
  };

  const handleExport = async () => {
    if (!result) return;
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result, format: "markdown" }),
    });
    const data = await res.json();
    const blob = new Blob([data.report], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `opentrace-${query}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const breachCount = breaches?.length ?? 0;

  return (
    <div className="min-h-screen bg-abyss flex flex-col">
      <InvestigationHeader
        query={query}
        onNewSearch={handleNewSearch}
        isRunning={status === "running"}
        onExport={result ? handleExport : undefined}
      />

      {/* No query state */}
      {!query && status === "idle" && (
        <div className="flex-1 flex flex-col items-center justify-center px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center max-w-md"
          >
            <div className="w-16 h-16 rounded-full border border-cyan-500/30 flex items-center justify-center mx-auto mb-6">
              <Search className="w-7 h-7 text-cyan-400" />
            </div>
            <h2 className="text-xl font-semibold text-text-primary mb-3">Start an Investigation</h2>
            <p className="text-text-secondary mb-8 text-sm">Enter an email, phone, username, name, domain, or company to begin deep intelligence gathering.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const q = fd.get("query") as string;
                if (q) handleNewSearch(q);
              }}
              className="flex gap-2"
            >
              <input
                name="query"
                placeholder="email, domain, @username..."
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cyan-500/40"
              />
              <button
                type="submit"
                className="px-6 py-3 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-sm rounded-lg transition-all"
              >
                Trace
              </button>
            </form>
          </motion.div>
        </div>
      )}

      {/* Main investigation layout */}
      {(query || status !== "idle") && (
        <div className="flex-1 flex overflow-hidden">
          {/* Left sidebar: agent terminal */}
          <div
            className="hidden lg:flex flex-col w-72 xl:w-80 border-r border-white/5 bg-surface/50"
            style={{ minHeight: 0 }}
          >
            <div className="flex-1 overflow-hidden">
              <AgentTerminal
                logs={agentLog}
                isRunning={status === "running"}
                activeProviders={Array.from(activeProviders)}
              />
            </div>

            {/* Bottom: quick stats */}
            {status !== "idle" && (
              <div className="p-4 border-t border-white/5 space-y-3">
                <ConfidenceMeter
                  confidence={overallConfidence}
                  riskScore={riskScore}
                  totalFindings={totalFindings}
                  sourcesChecked={sourcesChecked.length}
                />
              </div>
            )}
          </div>

          {/* Main content area */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Tab bar */}
            <div className="flex items-center gap-1 px-4 py-2 border-b border-white/5 bg-surface/30 overflow-x-auto">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const hasBadge = tab.id === "breaches" && breachCount > 0;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono transition-all whitespace-nowrap relative",
                      activeTab === tab.id
                        ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                        : "text-text-muted hover:text-text-secondary hover:bg-white/3"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                    {hasBadge && (
                      <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-xs flex items-center justify-center font-bold">
                        {breachCount}
                      </span>
                    )}
                  </button>
                );
              })}

              {status === "running" && (
                <div className="ml-auto flex items-center gap-2 text-xs font-mono text-cyan-400">
                  <motion.span
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="flex items-center gap-1.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    INVESTIGATING
                  </motion.span>
                </div>
              )}
              {status === "complete" && (
                <div className="ml-auto flex items-center gap-1.5 text-xs font-mono text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  COMPLETE
                </div>
              )}
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto p-4 lg:p-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="h-full"
                >
                  {/* Overview tab */}
                  {activeTab === "overview" && (
                    <div className="space-y-6">
                      {/* Mobile: stats here */}
                      <div className="lg:hidden">
                        <ConfidenceMeter
                          confidence={overallConfidence}
                          riskScore={riskScore}
                          totalFindings={totalFindings}
                          sourcesChecked={sourcesChecked.length}
                        />
                      </div>

                      {/* Mobile: terminal */}
                      <div className="lg:hidden glass rounded-xl max-h-60 overflow-hidden">
                        <AgentTerminal
                          logs={agentLog}
                          isRunning={status === "running"}
                          activeProviders={Array.from(activeProviders)}
                        />
                      </div>

                      {/* Sources checked */}
                      {sourcesChecked.length > 0 && (
                        <div className="glass rounded-xl p-5">
                          <div className="flex items-center gap-2 mb-4">
                            <span className="text-xs font-mono text-text-muted uppercase tracking-wider">
                              Sources Analyzed
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {sourcesChecked.map((src) => (
                              <motion.div
                                key={src}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex items-center gap-2 px-3 py-2 glass rounded-lg"
                              >
                                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                <span className="text-xs font-mono text-text-secondary truncate">{src}</span>
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Breach summary if found */}
                      {breachCount > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="glass rounded-xl p-5 border border-rose-500/15"
                          style={{ background: "rgba(239, 68, 68, 0.04)" }}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 text-rose-400" />
                              <span className="text-sm font-semibold text-rose-400">Breach Exposure Detected</span>
                            </div>
                            <button
                              onClick={() => setActiveTab("breaches")}
                              className="text-xs text-rose-400/70 hover:text-rose-400 flex items-center gap-1"
                            >
                              View details <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                          <p className="text-sm text-text-secondary">
                            Found in <span className="font-semibold text-rose-400">{breachCount} data breach{breachCount > 1 ? "es" : ""}</span>.
                            Personal data may be compromised.
                          </p>
                        </motion.div>
                      )}

                      {/* AI Summary preview */}
                      {summary && (
                        <div className="glass rounded-xl p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <Sparkles className="w-4 h-4 text-cyan-400" />
                            <span className="text-xs font-mono text-text-muted uppercase tracking-wider">
                              AI Summary Preview
                            </span>
                            <button
                              onClick={() => setActiveTab("insights")}
                              className="ml-auto text-xs text-cyan-400/70 hover:text-cyan-400 flex items-center gap-1"
                            >
                              Full analysis <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                          <p className="text-sm text-text-secondary leading-relaxed line-clamp-4">
                            {summary.split("\n").find((l) => l.trim() && !l.startsWith("#")) ?? summary.substring(0, 300)}
                          </p>
                        </div>
                      )}

                      {/* Graph preview */}
                      {graph.nodes.length > 0 && (
                        <div className="glass rounded-xl overflow-hidden">
                          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                            <div className="flex items-center gap-2">
                              <Network className="w-4 h-4 text-indigo-400" />
                              <span className="text-xs font-mono text-text-muted uppercase tracking-wider">
                                Entity Graph — {graph.nodes.length} nodes
                              </span>
                            </div>
                            <button
                              onClick={() => setActiveTab("graph")}
                              className="text-xs text-indigo-400/70 hover:text-indigo-400 flex items-center gap-1"
                            >
                              Full graph <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="h-64">
                            <RelationshipGraph data={graph} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Graph tab */}
                  {activeTab === "graph" && (
                    <div className="h-[calc(100vh-160px)] glass rounded-xl overflow-hidden">
                      <RelationshipGraph
                        data={graph}
                        isLoading={status === "running"}
                      />
                    </div>
                  )}

                  {/* Timeline tab */}
                  {activeTab === "timeline" && (
                    <InvestigationTimeline events={timeline} />
                  )}

                  {/* Breaches tab */}
                  {activeTab === "breaches" && (
                    <BreachPanel breaches={breaches ?? []} email={query} />
                  )}

                  {/* Insights tab */}
                  {activeTab === "insights" && (
                    <AIInsightsPanel
                      insights={insights}
                      summary={summary}
                      isStreaming={status === "running"}
                    />
                  )}

                  {/* Report tab */}
                  {activeTab === "report" && (
                    <ReportPanel result={result} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InvestigatePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-abyss flex items-center justify-center">
        <div className="text-text-muted text-sm font-mono">Loading...</div>
      </div>
    }>
      <InvestigateContent />
    </Suspense>
  );
}
