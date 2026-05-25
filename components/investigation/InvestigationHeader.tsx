"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Globe, Search, ArrowLeft, Download, Share2, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { detectEntityType, getEntityTypeLabel, getEntityTypeIcon, cn } from "@/lib/utils";
import { toast } from "sonner";

interface InvestigationHeaderProps {
  query: string;
  onNewSearch: (q: string) => void;
  isRunning: boolean;
  onExport?: () => void;
}

export function InvestigationHeader({ query, onNewSearch, isRunning, onExport }: InvestigationHeaderProps) {
  const router = useRouter();
  const [inputValue, setInputValue] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const entityType = query ? detectEntityType(query) : null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onNewSearch(inputValue.trim());
      setInputValue("");
      setShowSearch(false);
    }
  };

  return (
    <header className="glass-heavy border-b border-white/5 px-4 py-3 flex items-center gap-4 z-50 sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-3 shrink-0">
        <button onClick={() => router.push("/")} className="flex items-center gap-2 group">
          <div className="w-7 h-7 rounded-full border border-cyan-500/40 flex items-center justify-center group-hover:border-cyan-400 transition-colors">
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <span className="hidden sm:block text-xs font-mono text-text-muted group-hover:text-text-secondary tracking-widest uppercase">
            OpenTrace
          </span>
        </button>

        <div className="w-px h-5 bg-white/10" />
      </div>

      {/* Current investigation badge */}
      {query && !showSearch && (
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex-1 flex items-center gap-3 min-w-0"
        >
          <div className="flex items-center gap-2 glass px-3 py-1.5 rounded-lg min-w-0 max-w-sm">
            <span className="text-xs font-mono text-text-muted shrink-0">
              {entityType ? getEntityTypeLabel(entityType) : "Query"}:
            </span>
            <span className="text-sm font-mono text-text-primary truncate">{query}</span>
            {isRunning && (
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse shrink-0" />
            )}
          </div>

          <button
            onClick={() => setShowSearch(true)}
            className="text-xs text-text-muted hover:text-cyan-400 transition-colors flex items-center gap-1 shrink-0"
          >
            <Search className="w-3 h-3" />
            <span className="hidden sm:inline">New investigation</span>
          </button>
        </motion.div>
      )}

      {/* Search input (when shown) */}
      {showSearch && (
        <motion.form
          initial={{ opacity: 0, scaleX: 0.9 }}
          animate={{ opacity: 1, scaleX: 1 }}
          onSubmit={handleSearch}
          className="flex-1 flex items-center gap-2"
        >
          <div className="flex-1 flex items-center glass rounded-lg border-glow-cyan px-3 py-1.5 gap-2">
            <Search className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="email, phone, domain, name..."
              className="flex-1 bg-transparent text-sm font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
              autoFocus
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 text-xs bg-cyan-500 hover:bg-cyan-400 text-black font-semibold rounded-lg transition-colors"
          >
            Trace
          </button>
          <button
            type="button"
            onClick={() => setShowSearch(false)}
            className="px-3 py-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
        </motion.form>
      )}

      {/* Right actions */}
      <div className="ml-auto flex items-center gap-2 shrink-0">
        {onExport && (
          <button
            onClick={onExport}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-muted hover:text-text-primary glass rounded-lg transition-all hover:border-white/10"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>
        )}
        <button
          onClick={() => {
            navigator.clipboard.writeText(window.location.href);
            toast.success("Link copied to clipboard");
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-muted hover:text-text-primary glass rounded-lg transition-all hover:border-white/10"
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
