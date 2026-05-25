"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, ArrowRight, Shield, AlertTriangle, CheckCircle2,
  Phone, MapPin, User, Mail, Globe, Lock, Eye, Zap
} from "lucide-react";
import { ParticleField } from "@/components/landing/ParticleField";
import { cn } from "@/lib/utils";

const EXAMPLES = [
  { value: "(415) 555-0132", label: "Phone number", icon: Phone, color: "#22d3ee" },
  { value: "742 Evergreen Terrace, Springfield IL", label: "Address", icon: MapPin, color: "#fbbf24" },
  { value: "John Smith, New York", label: "Full name", icon: User, color: "#818cf8" },
  { value: "contact@example.com", label: "Email address", icon: Mail, color: "#34d399" },
];

const DATA_SOURCES = [
  "Federal Court Records (PACER/CourtListener)",
  "National Sex Offender Registry",
  "Bankruptcy & Civil Filings",
  "Address & Resident History",
  "Business Registrations",
  "Data Breach Exposure",
  "Domain & Web Records",
  "Web Archive Presence",
];

const FEATURES = [
  {
    icon: Shield,
    color: "#ef4444",
    title: "Criminal & Court Records",
    desc: "Federal courts, bankruptcy filings, civil cases — pulled from PACER, CourtListener, and public state records.",
  },
  {
    icon: Eye,
    color: "#22d3ee",
    title: "Full Identity Profile",
    desc: "Names, aliases, addresses, phone numbers, email addresses, and all associated identities.",
  },
  {
    icon: Zap,
    color: "#818cf8",
    title: "Claude-Powered Deep Research",
    desc: "AI agent recursively expands every lead — a found address becomes a property record, which becomes an associate search.",
  },
  {
    icon: Lock,
    color: "#34d399",
    title: "Source-Cited Evidence",
    desc: "Every fact links to its source. See the raw record, capture date, and confidence score for any claim.",
  },
];

function detectType(q: string): string {
  if (/^[\+]?[\d\s\-\(\)\.]{7,15}$/.test(q.replace(/\s/g, ""))) return "PHONE NUMBER";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) return "EMAIL ADDRESS";
  if (/^\d+\s+\w/.test(q)) return "ADDRESS";
  if (q.trim().includes(" ")) return "FULL NAME";
  return "IDENTIFIER";
}

export default function LandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cycle examples
  useEffect(() => {
    const timer = setInterval(() => {
      setExampleIndex((i) => (i + 1) % EXAMPLES.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleExample = (val: string) => {
    setQuery(val);
    inputRef.current?.focus();
  };

  const currentExample = EXAMPLES[exampleIndex];
  const queryType = query ? detectType(query) : null;

  return (
    <main className="relative min-h-screen bg-void overflow-hidden flex flex-col">
      <ParticleField />
      <div className="fixed inset-0 grid-bg opacity-20 pointer-events-none" />

      {/* Centered radial glow */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse 70% 50% at 50% 35%, rgba(34, 211, 238, 0.05) 0%, transparent 65%)",
        }}
      />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full border border-cyan-500/40 flex items-center justify-center">
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <span className="font-mono font-bold text-sm text-white tracking-widest">DEEPTRACE</span>
        </div>
        <div className="flex items-center gap-4 text-xs text-text-muted">
          <a href="/investigate" className="hover:text-text-secondary transition-colors">OSINT Tools</a>
          <a href="#" className="hover:text-text-secondary transition-colors">Legal</a>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-16">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-2 glass px-4 py-2 rounded-full text-xs font-mono text-cyan-400 border border-cyan-500/20 mb-8"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
          AI-POWERED DEEP INVESTIGATION
        </motion.div>

        {/* Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-5xl md:text-7xl font-black text-center tracking-tight leading-none mb-6 max-w-4xl"
        >
          <span className="text-white">Who owns</span>
          <br />
          <span className="text-gradient-cyan">this number?</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="text-lg text-text-secondary text-center max-w-xl mb-10 leading-relaxed"
        >
          Enter a phone number, address, name, or email. Our AI agent searches every public record —
          court filings, criminal records, property data, breach exposure — and delivers a complete profile.
        </motion.p>

        {/* Search box */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="w-full max-w-2xl mb-5"
        >
          <form onSubmit={handleSubmit}>
            <div
              className={cn(
                "relative flex items-center glass rounded-xl transition-all duration-300",
                isFocused ? "border-glow-cyan ring-1 ring-cyan-500/25" : ""
              )}
            >
              <Search className="absolute left-5 w-5 h-5 text-text-muted pointer-events-none" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                className="w-full bg-transparent pl-14 pr-40 py-5 text-base font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
                placeholder={`Try: ${currentExample.value}`}
              />

              {/* Detected type badge */}
              <AnimatePresence>
                {query && queryType && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="absolute right-28 text-xs font-mono px-2 py-1 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                  >
                    {queryType}
                  </motion.span>
                )}
              </AnimatePresence>

              <button
                type="submit"
                disabled={!query.trim()}
                className="absolute right-3 flex items-center gap-2 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 disabled:bg-white/10 disabled:text-text-muted text-black font-bold text-sm rounded-lg transition-all hover:shadow-glow-cyan"
              >
                Investigate <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </motion.div>

        {/* Example chips */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="flex flex-wrap gap-2 justify-center mb-16"
        >
          {EXAMPLES.map((ex) => {
            const Icon = ex.icon;
            return (
              <button
                key={ex.value}
                onClick={() => handleExample(ex.value)}
                className="flex items-center gap-1.5 px-3 py-1.5 glass rounded-lg text-xs font-mono text-text-muted hover:text-text-secondary hover:border-white/10 transition-all"
              >
                <Icon className="w-3 h-3" style={{ color: ex.color }} />
                {ex.label}
              </button>
            );
          })}
        </motion.div>

        {/* What gets searched */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="w-full max-w-2xl mb-12"
        >
          <div className="glass rounded-xl p-5">
            <div className="text-xs font-mono text-text-muted uppercase tracking-wider mb-4 text-center">
              Every search checks all of these
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DATA_SOURCES.map((src, i) => (
                <motion.div
                  key={src}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.04 }}
                  className="flex items-center gap-2 text-xs text-text-secondary"
                >
                  <CheckCircle2 className="w-3 h-3 text-cyan-400/60 shrink-0" />
                  {src}
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Features */}
        <div className="w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 + i * 0.08 }}
                className="glass rounded-xl p-5"
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center mb-3"
                  style={{ background: `${f.color}15`, border: `1px solid ${f.color}30` }}
                >
                  <Icon className="w-4 h-4" style={{ color: f.color }} />
                </div>
                <h3 className="text-sm font-semibold text-text-primary mb-1">{f.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{f.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Disclaimer footer */}
      <footer className="relative z-10 border-t border-white/5 px-6 py-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-start gap-3 glass rounded-xl p-4 mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
            <p className="text-xs text-text-muted leading-relaxed">
              <span className="font-semibold text-text-secondary">Important Legal Notice:</span>{" "}
              DeepTrace aggregates <strong>publicly available</strong> information only — federal court records, public registries, licensed data aggregators, and open-source intelligence.
              This platform <span className="text-rose-400/80 font-medium">cannot be used</span> for employment screening, tenant screening, credit decisions, or insurance (FCRA violations).
              It <span className="text-rose-400/80 font-medium">cannot be used</span> to stalk, harass, or surveil individuals.
              Criminal records show <em>charges and filings only</em> — not convictions. Arrests do not imply guilt.
              By using DeepTrace, you confirm your use is lawful and you are solely responsible for compliance with FCRA, DPPA, CCPA, GDPR, and all applicable laws.
            </p>
          </div>
          <div className="flex items-center justify-center gap-6 text-xs text-text-dim">
            <span>© {new Date().getFullYear()} DeepTrace</span>
            <a href="#" className="hover:text-text-muted transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-text-muted transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-text-muted transition-colors">FCRA Compliance</a>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-emerald-400/60">All systems operational</span>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
