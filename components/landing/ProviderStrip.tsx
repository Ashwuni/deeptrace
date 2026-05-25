"use client";

import { motion } from "framer-motion";
import { useInView } from "framer-motion";
import { useRef } from "react";

const PROVIDERS = [
  { name: "HaveIBeenPwned", color: "#ef4444", desc: "Breach Data" },
  { name: "WHOIS / RDAP", color: "#22d3ee", desc: "Domain Records" },
  { name: "Wayback Machine", color: "#818cf8", desc: "Web Archive" },
  { name: "OpenCorporates", color: "#34d399", desc: "Company Registry" },
  { name: "Wikidata", color: "#fbbf24", desc: "Knowledge Graph" },
  { name: "DNS Lookup", color: "#a78bfa", desc: "Network Intel" },
  { name: "SEC EDGAR", color: "#fb923c", desc: "Financial Records" },
  { name: "Claude AI", color: "#22d3ee", desc: "AI Synthesis" },
];

export function ProviderStrip() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <section ref={ref} className="py-16 px-4 relative">
      {/* Gradient dividers */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>

      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          className="text-center mb-10"
        >
          <p className="text-xs font-mono text-text-muted uppercase tracking-[0.2em]">
            Integrated Data Sources
          </p>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {PROVIDERS.map((provider, i) => (
            <motion.div
              key={provider.name}
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.07 }}
              className="glass rounded-xl px-4 py-3 flex items-center gap-3"
            >
              <div
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: provider.color, boxShadow: `0 0 6px ${provider.color}60` }}
              />
              <div className="min-w-0">
                <div className="text-xs font-medium text-text-primary truncate">{provider.name}</div>
                <div className="text-xs text-text-muted">{provider.desc}</div>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ delay: 0.8 }}
          className="text-center text-xs text-text-dim mt-8"
        >
          Modular provider architecture — new sources can be added in minutes
        </motion.p>
      </div>
    </section>
  );
}
