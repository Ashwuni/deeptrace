"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Globe, Search, Download, Share2, RefreshCw, Sparkles, ChevronDown } from "lucide-react";
import { useDossierStore } from "@/stores/dossierStore";
import { RiskBanner } from "@/components/dossier/RiskBanner";
import { IdentityCard, LocationHistory, CourtRecords, BusinessSection } from "@/components/dossier/IdentityCard";
import { GovernmentRecords } from "@/components/dossier/GovernmentRecords";
import { SocialMediaMap } from "@/components/dossier/SocialMediaMap";
import { WebMentions } from "@/components/dossier/WebMentions";
import { AgentStream } from "@/components/stream/AgentStream";
import type { QueryType, StreamEvent } from "@/lib/types/dossier";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

function detectQueryType(q: string): QueryType {
  if (/^[\+]?[\d\s\-\(\)\.]{7,15}$/.test(q.replace(/\s/g, ""))) return "phone";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) return "email";
  if (/^\d+\s+\w/.test(q)) return "address";
  return "name";
}

function SearchContent() {
  const params = useSearchParams();
  const router = useRouter();
  const abortRef = useRef<AbortController | null>(null);
  const [showStream, setShowStream] = useState(false);
  const [newQuery, setNewQuery] = useState("");

  const store = useDossierStore();

  const runSearch = async (q: string) => {
    if (!q.trim()) return;
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    const qt = detectQueryType(q);
    store.startScan(q, qt);

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, queryType: qt }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) throw new Error("Stream failed");

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const ev: StreamEvent = JSON.parse(line.slice(6));
            store.handleEvent(ev.type, ev.data);
          } catch { /* ignore */ }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        store.handleEvent("error", { message: (err as Error).message });
      }
    }
  };

  useEffect(() => {
    const q = params.get("q");
    if (q && q !== store.query) runSearch(q);
  }, [params]);

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const handleNewSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuery.trim()) return;
    router.push(`/search?q=${encodeURIComponent(newQuery.trim())}`);
    setNewQuery("");
  };

  const isScanning = store.status === "scanning";
  const dossier = store.dossier;

  if (!dossier && store.status === "idle") {
    return (
      <div className="min-h-screen bg-abyss flex items-center justify-center">
        <div className="text-center">
          <p className="text-text-muted mb-4">No investigation in progress.</p>
          <button onClick={() => router.push("/")} className="text-cyan-400 hover:text-cyan-300 transition-colors">
            ← Start an investigation
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-abyss flex flex-col">
      {/* ── Header ── */}
      <header className="glass-heavy border-b border-white/5 px-4 py-3 sticky top-0 z-50 flex items-center gap-3">
        <button onClick={() => router.push("/")} className="flex items-center gap-2 group shrink-0">
          <div className="w-6 h-6 rounded-full border border-cyan-500/40 flex items-center justify-center">
            <Globe className="w-3 h-3 text-cyan-400" />
          </div>
          <span className="hidden sm:block text-xs font-mono text-text-muted group-hover:text-cyan-400 tracking-widest">DEEPTRACE</span>
        </button>

        <div className="w-px h-5 bg-white/10" />

        {/* New search */}
        <form onSubmit={handleNewSearch} className="flex-1 flex items-center gap-2 max-w-lg">
          <div className="flex-1 flex items-center gap-2 glass rounded-lg px-3 py-1.5 focus-within:border-cyan-500/30 transition-colors">
            <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <input
              value={newQuery}
              onChange={(e) => setNewQuery(e.target.value)}
              placeholder="New search: phone, name, address, email..."
              className="flex-1 bg-transparent text-sm font-mono text-text-primary placeholder:text-text-muted focus:outline-none min-w-0"
            />
          </div>
          {newQuery && (
            <button type="submit" className="px-3 py-1.5 text-xs bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-lg transition-colors shrink-0">
              Trace
            </button>
          )}
        </form>

        <div className="ml-auto flex items-center gap-2">
          {isScanning && (
            <motion.div
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="text-xs font-mono text-cyan-400 flex items-center gap-1.5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              SCANNING
            </motion.div>
          )}
          <button
            onClick={() => { toast.success("Link copied"); navigator.clipboard.writeText(window.location.href); }}
            className="p-1.5 rounded glass text-text-muted hover:text-text-secondary transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 space-y-5">
        {/* ── Query label ── */}
        <div className="flex items-center gap-3">
          <div className="text-xs font-mono text-text-muted uppercase tracking-wider">Investigation:</div>
          <div className="text-sm font-mono text-white bg-white/5 border border-white/8 rounded-lg px-3 py-1.5">
            {store.query}
          </div>
          <div className="text-xs font-mono text-text-dim uppercase">
            {store.queryType}
          </div>
          {!isScanning && (
            <button
              onClick={() => { if (store.query) runSearch(store.query); }}
              className="ml-auto flex items-center gap-1.5 text-xs text-text-muted hover:text-text-secondary glass rounded-lg px-3 py-1.5 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Re-run
            </button>
          )}
        </div>

        {/* ── Risk Banner ── */}
        {dossier && (
          <RiskBanner risk={dossier.risk} isScanning={isScanning} />
        )}

        {/* ── Main layout ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Profile data */}
          <div className="lg:col-span-2 space-y-5">
            {dossier && (
              <>
                <IdentityCard dossier={dossier} isScanning={isScanning} />
                <LocationHistory dossier={dossier} isScanning={isScanning} />
                <CourtRecords dossier={dossier} isScanning={isScanning} />
                <BusinessSection dossier={dossier} isScanning={isScanning} />
                <WebMentions mentions={dossier.digital.webMentions} isScanning={isScanning} />
                <GovernmentRecords records={dossier.government} isScanning={isScanning} />
                <SocialMediaMap dossier={dossier} isScanning={isScanning} />
              </>
            )}
          </div>

          {/* Right: Stream + AI synthesis */}
          <div className="space-y-5">
            {/* Agent stream */}
            <AgentStream
              steps={store.agentSteps}
              isRunning={isScanning}
              claudeThought={isScanning ? store.claudeThought : undefined}
              activeToolCount={store.activeTools.size}
            />

            {/* Sources checked */}
            {dossier && dossier.sourcesChecked.length > 0 && (
              <div className="glass rounded-xl p-4">
                <div className="text-xs font-mono text-text-muted uppercase tracking-wider mb-3">Sources Checked</div>
                <div className="flex flex-wrap gap-1.5">
                  {dossier.sourcesChecked.map((src) => (
                    <span key={src} className="text-xs px-2 py-1 rounded-full bg-white/5 text-text-secondary border border-white/5">
                      {src}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* AI synthesis */}
            {(store.synthesis || (dossier?.aiAnalysis?.narrativeSummary)) && (
              <div className="glass rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-xs font-mono text-text-muted uppercase tracking-wider">AI INTELLIGENCE BRIEF</span>
                  {isScanning && store.synthesis && (
                    <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.2, repeat: Infinity }} className="ml-auto text-xs font-mono text-cyan-400">
                      GENERATING
                    </motion.span>
                  )}
                </div>
                <div className="p-4 prose prose-sm prose-invert max-w-none [&>h2]:text-text-primary [&>h2]:text-xs [&>h2]:font-bold [&>h2]:mt-3 [&>h2]:mb-1 [&>p]:text-xs [&>p]:text-text-secondary [&>p]:leading-relaxed [&>ul]:text-xs [&>ul>li]:text-text-secondary [&>strong]:text-text-primary">
                  <ReactMarkdown>{store.synthesis || dossier?.aiAnalysis?.narrativeSummary || ""}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Disclaimer ── */}
        <div className="glass rounded-xl p-4 mt-8">
          <p className="text-xs text-text-dim leading-relaxed text-center">
            <span className="font-semibold text-text-muted">Legal Notice:</span> DeepTrace aggregates publicly available information only.
            All data sourced from public records, federal databases, and licensed aggregators.
            This platform <strong>cannot</strong> be used for employment screening (FCRA), housing, credit, or insurance decisions.
            Criminal records show <em>filings only</em> — not convictions. Arrests ≠ guilt.
            Users are solely responsible for compliance with applicable law.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-abyss flex items-center justify-center">
        <div className="w-6 h-6 border-t border-cyan-400 rounded-full animate-spin" />
      </div>
    }>
      <SearchContent />
    </Suspense>
  );
}
