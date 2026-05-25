"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, ArrowRight, Shield, Zap, Globe, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { detectEntityType, getEntityTypeLabel, cn } from "@/lib/utils";

const DEMO_QUERIES = [
  "elon@x.com",
  "github.com/torvalds",
  "@jack",
  "OpenAI Inc",
  "45.33.32.156",
];

const STATS = [
  { value: "50+", label: "Data Sources" },
  { value: "1M+", label: "Records/Query" },
  { value: "< 30s", label: "Investigation Time" },
  { value: "99.2%", label: "Uptime" },
];

export function HeroSection() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [demoIndex, setDemoIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(true);
  const [displayText, setDisplayText] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Typewriter demo effect when input is empty and not focused
  useEffect(() => {
    if (isFocused || query) return;

    const target = DEMO_QUERIES[demoIndex];
    let charIndex = 0;
    setDisplayText("");
    setIsTyping(true);

    const typeInterval = setInterval(() => {
      if (charIndex <= target.length) {
        setDisplayText(target.substring(0, charIndex));
        charIndex++;
      } else {
        clearInterval(typeInterval);
        setIsTyping(false);
        setTimeout(() => {
          setDemoIndex((i) => (i + 1) % DEMO_QUERIES.length);
        }, 2000);
      }
    }, 80);

    return () => clearInterval(typeInterval);
  }, [demoIndex, isFocused, query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim() || displayText;
    if (!q) return;
    router.push(`/investigate?q=${encodeURIComponent(q)}`);
  };

  const activeQuery = query || displayText;
  const entityType = activeQuery ? detectEntityType(activeQuery) : null;

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4">
      {/* Radial glow behind hero */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 80% 50% at 50% 40%, rgba(34, 211, 238, 0.06) 0%, transparent 70%)",
        }}
      />

      {/* Logo / Brand */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="flex items-center gap-3 mb-12"
      >
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 bg-cyan-500/20 rounded-full animate-pulse" />
          <div className="relative w-10 h-10 rounded-full border border-cyan-500/40 flex items-center justify-center">
            <Globe className="w-5 h-5 text-cyan-400" />
          </div>
        </div>
        <span className="text-sm font-mono text-text-secondary tracking-[0.2em] uppercase">
          OpenTrace <span className="text-cyan-400">Intelligence</span>
        </span>
      </motion.div>

      {/* Main heading */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.1 }}
        className="text-center mb-8 max-w-5xl"
      >
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-none mb-6">
          <span className="text-gradient-hero">Deep Intelligence</span>
          <br />
          <span className="text-white/90">on Any Entity</span>
        </h1>
        <p className="text-lg md:text-xl text-text-secondary max-w-2xl mx-auto leading-relaxed">
          AI-powered OSINT investigation platform. Aggregate public records, correlate identities,
          visualize relationships, and generate intelligence reports — in under 30 seconds.
        </p>
      </motion.div>

      {/* Search bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="w-full max-w-2xl mb-4"
      >
        <form onSubmit={handleSubmit}>
          <div
            className={cn(
              "relative flex items-center glass rounded-xl transition-all duration-300",
              isFocused
                ? "border-glow-cyan ring-1 ring-cyan-500/30"
                : "hover:border-white/10"
            )}
          >
            <Search className="absolute left-5 w-5 h-5 text-text-muted" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder={isTyping ? "" : "email, phone, username, name, domain..."}
              className="w-full bg-transparent pl-14 pr-36 py-5 text-text-primary placeholder:text-text-muted focus:outline-none font-mono text-base"
            />
            {/* Demo text when not focused */}
            {!query && !isFocused && displayText && (
              <span className="absolute left-14 py-5 font-mono text-base text-text-secondary pointer-events-none">
                {displayText}
                {isTyping && <span className="animate-pulse text-cyan-400">▋</span>}
              </span>
            )}
            {/* Entity type badge */}
            {activeQuery && entityType && (
              <AnimatePresence>
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="absolute right-20 px-2 py-1 rounded text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                >
                  {getEntityTypeLabel(entityType)}
                </motion.span>
              </AnimatePresence>
            )}
            <button
              type="submit"
              className="absolute right-3 flex items-center gap-2 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-sm rounded-lg transition-all duration-200 hover:shadow-glow-cyan"
            >
              Trace <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </motion.div>

      {/* Quick links */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="flex flex-wrap gap-2 justify-center mb-16"
      >
        {DEMO_QUERIES.map((q) => (
          <button
            key={q}
            onClick={() => router.push(`/investigate?q=${encodeURIComponent(q)}`)}
            className="px-3 py-1.5 text-xs font-mono text-text-muted hover:text-cyan-400 bg-white/3 hover:bg-cyan-500/10 border border-white/5 hover:border-cyan-500/20 rounded-lg transition-all duration-200"
          >
            {q}
          </button>
        ))}
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.5 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl w-full"
      >
        {STATS.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 + i * 0.1 }}
            className="glass rounded-xl p-4 text-center"
          >
            <div className="text-2xl font-bold text-cyan-400 font-mono">{stat.value}</div>
            <div className="text-xs text-text-muted mt-1">{stat.label}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Disclaimer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="mt-12 flex items-start gap-3 max-w-2xl text-center"
      >
        <Shield className="w-4 h-4 text-text-muted mt-0.5 shrink-0" />
        <p className="text-xs text-text-muted leading-relaxed">
          This platform aggregates publicly available information and licensed datasets for research,
          compliance, investigative journalism, and security purposes. Users are responsible for
          complying with local laws and platform terms.{" "}
          <a href="/terms" className="text-cyan-400/70 hover:text-cyan-400 underline underline-offset-2">
            Acceptable Use Policy
          </a>
        </p>
      </motion.div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
      >
        <div className="w-px h-12 bg-gradient-to-b from-cyan-400/30 to-transparent mx-auto" />
      </motion.div>
    </div>
  );
}
