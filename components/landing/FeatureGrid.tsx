"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import {
  Shield, GitBranch, Clock, Search, Brain, Map, FileText, AlertTriangle, Network, Zap
} from "lucide-react";

const FEATURES = [
  {
    icon: Brain,
    color: "#22d3ee",
    title: "AI Research Agent",
    description: "Autonomous agents search sources in parallel, correlate identities, and build evidence trees — all while narrating their reasoning in real time.",
  },
  {
    icon: Network,
    color: "#818cf8",
    title: "Relationship Graph",
    description: "Interactive graph visualization connecting people, companies, domains, and social accounts with animated relationship discovery.",
  },
  {
    icon: Clock,
    color: "#a78bfa",
    title: "Timeline Reconstruction",
    description: "Chronological intelligence timeline built from addresses, court filings, domain registrations, breach events, and archived content.",
  },
  {
    icon: Shield,
    color: "#ef4444",
    title: "Breach Exposure Module",
    description: "Cross-reference against known data breach databases. See exactly which credentials and personal data are at risk.",
  },
  {
    icon: Search,
    color: "#34d399",
    title: "Universal Search",
    description: "Single input supports emails, phones, usernames, full names, domains, companies, IP addresses, and physical addresses.",
  },
  {
    icon: FileText,
    color: "#fbbf24",
    title: "Intelligence Reports",
    description: "Generate professional dossiers, compliance reports, and executive summaries. Export to PDF, Markdown, or JSON.",
  },
  {
    icon: GitBranch,
    color: "#fb923c",
    title: "Source Attribution",
    description: "Every claim is traceable. Expand any finding to see the original source, capture date, extraction method, and confidence score.",
  },
  {
    icon: Map,
    color: "#f472b6",
    title: "Geo Intelligence",
    description: "Map addresses, track historical locations, identify business proximity clusters, and visualize geospatial patterns.",
  },
  {
    icon: Zap,
    color: "#22d3ee",
    title: "Real-Time Streaming",
    description: "Watch the investigation unfold live. Sources populate as they're found, graphs build dynamically, AI narrates discoveries.",
  },
];

export function FeatureGrid() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section ref={ref} className="py-32 px-4 relative">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass text-xs font-mono text-cyan-400 border border-cyan-500/20 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            PLATFORM CAPABILITIES
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Intelligence-Grade
            <br />
            <span className="text-gradient-cyan">Investigation Tools</span>
          </h2>
          <p className="text-text-secondary max-w-2xl mx-auto">
            Built for investigators, security researchers, compliance teams, and journalists who need
            fast, accurate, evidence-based intelligence.
          </p>
        </motion.div>

        {/* Feature grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 30 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: i * 0.07 }}
                className="glass rounded-xl p-6 group hover:border-white/10 transition-all duration-300 cursor-default"
                style={{
                  background: "rgba(19, 19, 31, 0.6)",
                }}
                whileHover={{ y: -2 }}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center mb-4"
                  style={{
                    background: `${feature.color}15`,
                    border: `1px solid ${feature.color}30`,
                  }}
                >
                  <Icon className="w-5 h-5" style={{ color: feature.color }} />
                </div>
                <h3 className="text-text-primary font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{feature.description}</p>

                {/* Subtle glow on hover */}
                <div
                  className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{
                    background: `radial-gradient(ellipse at top left, ${feature.color}08 0%, transparent 60%)`,
                  }}
                />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
