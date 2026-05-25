"use client";

import { Globe, Shield, Code2 } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="relative py-16 px-4 border-t border-white/5">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-full border border-cyan-500/40 flex items-center justify-center">
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <span className="text-sm font-mono font-medium text-text-primary">OpenTrace</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              AI-powered OSINT investigation platform for researchers, journalists,
              compliance teams, and security professionals.
            </p>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-xs font-mono text-text-secondary uppercase tracking-widest mb-4">Legal</h4>
            <ul className="space-y-2 text-xs text-text-muted">
              <li><a href="#" className="hover:text-text-secondary transition-colors">Acceptable Use Policy</a></li>
              <li><a href="#" className="hover:text-text-secondary transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="hover:text-text-secondary transition-colors">Terms of Service</a></li>
              <li><a href="#" className="hover:text-text-secondary transition-colors">Anti-Harassment Policy</a></li>
            </ul>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-xs font-mono text-text-secondary uppercase tracking-widest mb-4">Platform</h4>
            <ul className="space-y-2 text-xs text-text-muted">
              <li><Link href="/investigate" className="hover:text-text-secondary transition-colors">Start Investigation</Link></li>
              <li><a href="#" className="hover:text-text-secondary transition-colors">API Documentation</a></li>
              <li><a href="#" className="hover:text-text-secondary transition-colors">Data Sources</a></li>
              <li><a href="https://github.com" target="_blank" className="hover:text-text-secondary transition-colors flex items-center gap-1">
                <Code2 className="w-3 h-3" /> Open Source
              </a></li>
            </ul>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="glass rounded-xl p-5 mb-8">
          <div className="flex items-start gap-3">
            <Shield className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
            <p className="text-xs text-text-muted leading-relaxed">
              <span className="font-semibold text-text-secondary">Legal Disclaimer:</span>{" "}
              OpenTrace aggregates publicly available information and licensed datasets for lawful research, compliance,
              investigative journalism, and cybersecurity purposes only. This platform does not facilitate unauthorized
              access, surveillance, stalking, harassment, or any illegal activity. Users are solely responsible for
              ensuring their use complies with all applicable local, state, federal, and international laws, including
              the GDPR, CCPA, FCRA, and DPPA. Data is provided for informational purposes only and does not constitute
              legal advice. All investigation results should be independently verified before any consequential action is taken.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-dim">
          <p>© {new Date().getFullYear()} OpenTrace Intelligence Platform. For authorized use only.</p>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-emerald-400/70">All systems operational</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
