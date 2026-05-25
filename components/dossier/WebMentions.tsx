"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Globe, ExternalLink, ChevronDown, ChevronUp, Search } from "lucide-react";
import { useState } from "react";
import type { WebMention } from "@/lib/types/dossier";
import { cn } from "@/lib/utils";

interface WebMentionsProps {
  mentions: WebMention[];
  isScanning: boolean;
}

const DIRECTORY_COLORS: Record<string, string> = {
  "yelp.com": "#ef4444",
  "yellowpages": "#fbbf24",
  "whitepages": "#818cf8",
  "google.com/maps": "#34d399",
  "bbb.org": "#22d3ee",
  "linkedin.com": "#0a66c2",
  "facebook.com": "#1877f2",
  "twitter.com": "#1da1f2",
  "duckduckgo": "#ff5900",
  "default": "#94a3b8",
};

function getDomainColor(url: string): string {
  for (const [domain, color] of Object.entries(DIRECTORY_COLORS)) {
    if (url.toLowerCase().includes(domain)) return color;
  }
  return DIRECTORY_COLORS.default;
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url.substring(0, 30);
  }
}

function getFavicon(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=16`;
  } catch {
    return "";
  }
}

export function WebMentions({ mentions, isScanning }: WebMentionsProps) {
  const [expanded, setExpanded] = useState(false);
  const PREVIEW_COUNT = 4;

  if (!isScanning && mentions.length === 0) return null;

  const shown = expanded ? mentions : mentions.slice(0, PREVIEW_COUNT);

  return (
    <div className="glass rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-xs font-mono font-medium text-text-secondary tracking-wider uppercase">
            WEB SEARCH RESULTS
          </span>
        </div>
        {!isScanning && mentions.length > 0 && (
          <span className="text-xs font-mono text-emerald-400">{mentions.length} found</span>
        )}
        {isScanning && mentions.length === 0 && (
          <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-400/60">
            <div className="w-2.5 h-2.5 border border-cyan-400/40 border-t-cyan-400 rounded-full animate-spin" />
            Searching...
          </div>
        )}
      </div>

      <div className="p-4 space-y-2">
        <AnimatePresence>
          {shown.map((mention, i) => {
            const domain = getDomain(mention.url);
            const color = getDomainColor(mention.url);
            const favicon = getFavicon(mention.url);

            return (
              <motion.a
                key={i}
                href={mention.url}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="block p-3 rounded-lg bg-white/3 border border-white/5 hover:border-white/12 hover:bg-white/5 transition-all group"
              >
                <div className="flex items-start gap-2.5">
                  {/* Source indicator */}
                  <div
                    className="w-1 h-full min-h-[40px] rounded-full shrink-0 mt-0.5"
                    style={{ background: color }}
                  />

                  <div className="flex-1 min-w-0">
                    {/* Title + domain */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          {favicon && (
                            <img src={favicon} alt="" className="w-3.5 h-3.5 shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          )}
                          <span
                            className="text-xs font-mono px-1.5 py-0.5 rounded"
                            style={{ color, background: `${color}15`, border: `1px solid ${color}25` }}
                          >
                            {domain}
                          </span>
                          {mention.date && (
                            <span className="text-xs text-text-dim">{mention.date.slice(0, 10)}</span>
                          )}
                        </div>
                        <div className="text-sm font-medium text-white leading-snug line-clamp-1">
                          {mention.title}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-text-dim group-hover:text-text-muted shrink-0 mt-0.5 transition-colors" />
                    </div>

                    {/* Snippet */}
                    {mention.snippet && (
                      <p className="text-xs text-text-muted leading-relaxed line-clamp-2 mt-1">
                        {mention.snippet}
                      </p>
                    )}
                  </div>
                </div>
              </motion.a>
            );
          })}
        </AnimatePresence>

        {mentions.length === 0 && isScanning && (
          <div className="flex items-center gap-2 text-xs text-text-muted py-2">
            <div className="w-3 h-3 border border-cyan-400/40 border-t-cyan-400 rounded-full animate-spin" />
            Searching web for mentions...
          </div>
        )}

        {mentions.length === 0 && !isScanning && (
          <div className="text-xs text-text-muted py-2 text-center">
            No web mentions found.{" "}
            <span className="text-text-dim">
              Add <code className="bg-white/5 px-1 rounded">TAVILY_API_KEY</code>,{" "}
              <code className="bg-white/5 px-1 rounded">BRAVE_SEARCH_API_KEY</code>, or{" "}
              <code className="bg-white/5 px-1 rounded">SERPER_API_KEY</code> for web search results.
            </span>
          </div>
        )}

        {/* Show more / less */}
        {mentions.length > PREVIEW_COUNT && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-secondary transition-colors w-full justify-center py-1"
          >
            {expanded ? (
              <><ChevronUp className="w-3 h-3" /> Show fewer results</>
            ) : (
              <><ChevronDown className="w-3 h-3" /> Show {mentions.length - PREVIEW_COUNT} more results</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
