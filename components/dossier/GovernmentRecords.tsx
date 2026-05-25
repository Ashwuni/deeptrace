"use client";

import { motion, AnimatePresence } from "framer-motion";
import { DollarSign, FileText, Award, Stethoscope, ExternalLink, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import type { GovernmentRecords as GovRecords } from "@/lib/types/dossier";
import { cn } from "@/lib/utils";

interface GovernmentRecordsProps {
  records: GovRecords;
  isScanning: boolean;
}

export function GovernmentRecords({ records, isScanning }: GovernmentRecordsProps) {
  const [expandedSec, setExpandedSec] = useState(false);
  const [expandedFec, setExpandedFec] = useState(false);

  const hasAny = records.secFilings.length > 0 ||
    records.politicalDonations.length > 0 ||
    records.federalContracts.length > 0 ||
    records.professionalLicenses.length > 0;

  if (!hasAny && !isScanning) return null;

  return (
    <div className="glass rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
        <Award className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-xs font-mono font-medium text-text-secondary tracking-wider uppercase">
          GOVERNMENT & PUBLIC RECORDS
        </span>
      </div>

      <div className="divide-y divide-white/5">
        {/* SEC EDGAR */}
        {(isScanning || records.secFilings.length > 0) && (
          <SubSection
            icon={FileText}
            color="#818cf8"
            label="SEC Financial Filings"
            count={records.secFilings.length}
            isScanning={isScanning && records.secFilings.length === 0}
            scanning="Searching SEC EDGAR..."
          >
            {records.secFilings.length > 0 && (
              <div className="space-y-2">
                {(expandedSec ? records.secFilings : records.secFilings.slice(0, 3)).map((f, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-start gap-3 p-2.5 rounded-lg bg-indigo-500/5 border border-indigo-500/10"
                  >
                    <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded shrink-0">
                      {f.filingType}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-white font-medium truncate">{f.companyName}</div>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-text-muted">
                        {f.filingDate && <span>{f.filingDate.slice(0, 10)}</span>}
                        {f.role && <span className="text-indigo-400/70">{f.role}</span>}
                      </div>
                    </div>
                    {f.url && (
                      <a href={f.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-indigo-400/50 hover:text-indigo-400">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </motion.div>
                ))}
                {records.secFilings.length > 3 && (
                  <button
                    onClick={() => setExpandedSec(!expandedSec)}
                    className="flex items-center gap-1 text-xs text-indigo-400/60 hover:text-indigo-400 transition-colors"
                  >
                    {expandedSec ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {expandedSec ? "Show less" : `Show ${records.secFilings.length - 3} more`}
                  </button>
                )}
              </div>
            )}
          </SubSection>
        )}

        {/* FEC Donations */}
        {(isScanning || records.politicalDonations.length > 0) && (
          <SubSection
            icon={DollarSign}
            color="#34d399"
            label="Political Donations (FEC)"
            count={records.politicalDonations.length}
            badge={records.totalDonationAmount ? `$${records.totalDonationAmount.toLocaleString()}` : undefined}
            badgeColor="#34d399"
            isScanning={isScanning && records.politicalDonations.length === 0}
            scanning="Searching FEC donation records..."
          >
            {records.politicalDonations.length > 0 && (
              <div className="space-y-2">
                {(expandedFec ? records.politicalDonations : records.politicalDonations.slice(0, 4)).map((d, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-white truncate">{d.committee || d.candidate}</div>
                      <div className="flex flex-wrap gap-x-3 text-xs text-text-muted mt-0.5">
                        {d.date && <span>{d.date.slice(0, 10)}</span>}
                        {d.party && (
                          <span className={cn("font-medium",
                            d.party.toUpperCase().includes("DEM") ? "text-blue-400" :
                            d.party.toUpperCase().includes("REP") ? "text-red-400" : "text-text-muted"
                          )}>
                            {d.party}
                          </span>
                        )}
                        {d.occupation && <span>{d.occupation}</span>}
                      </div>
                    </div>
                    <span className="text-emerald-400 font-mono font-bold text-sm shrink-0">
                      ${(d.amount || 0).toLocaleString()}
                    </span>
                  </motion.div>
                ))}
                {records.politicalDonations.length > 4 && (
                  <button
                    onClick={() => setExpandedFec(!expandedFec)}
                    className="flex items-center gap-1 text-xs text-emerald-400/60 hover:text-emerald-400 transition-colors"
                  >
                    {expandedFec ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {expandedFec ? "Show less" : `Show ${records.politicalDonations.length - 4} more`}
                  </button>
                )}
              </div>
            )}
          </SubSection>
        )}

        {/* Federal Contracts */}
        {records.federalContracts.length > 0 && (
          <SubSection
            icon={Award}
            color="#fbbf24"
            label="Federal Contracts & Grants"
            count={records.federalContracts.length}
            badge={`$${records.federalContracts.reduce((s, c) => s + (c.amount || 0), 0).toLocaleString()}`}
            badgeColor="#fbbf24"
          >
            <div className="space-y-2">
              {records.federalContracts.slice(0, 4).map((c, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/10"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-white truncate">{c.awardingAgency}</div>
                    {c.awardDate && <div className="text-xs text-text-muted mt-0.5">{c.awardDate.slice(0, 10)}</div>}
                  </div>
                  <span className="text-amber-400 font-mono font-bold text-sm shrink-0">
                    ${(c.amount || 0).toLocaleString()}
                  </span>
                </motion.div>
              ))}
            </div>
          </SubSection>
        )}

        {/* Professional Licenses / NPI */}
        {records.professionalLicenses.length > 0 && (
          <SubSection
            icon={Stethoscope}
            color="#22d3ee"
            label="Professional Licenses"
            count={records.professionalLicenses.length}
          >
            <div className="space-y-2">
              {records.professionalLicenses.map((lic, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-2.5 rounded-lg bg-cyan-500/5 border border-cyan-500/10"
                >
                  <div className="text-sm font-medium text-cyan-300">{lic.licenseType}</div>
                  <div className="flex flex-wrap gap-x-3 text-xs text-text-muted mt-0.5">
                    {lic.licenseNumber && <span className="font-mono">#{lic.licenseNumber}</span>}
                    {lic.state && <span>{lic.state}</span>}
                    {lic.status && <span className={cn("font-medium", lic.status === "Active" ? "text-emerald-400" : "text-amber-400")}>{lic.status}</span>}
                    {lic.board && <span className="text-text-dim">{lic.board}</span>}
                  </div>
                </motion.div>
              ))}
            </div>
          </SubSection>
        )}
      </div>
    </div>
  );
}

function SubSection({
  icon: Icon, color, label, count, badge, badgeColor, isScanning, scanning, children
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  label: string;
  count?: number;
  badge?: string;
  badgeColor?: string;
  isScanning?: boolean;
  scanning?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} />
          <span className="text-xs font-mono text-text-muted">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          {badge && <span className="text-xs font-mono font-bold" style={{ color: badgeColor || color }}>{badge}</span>}
          {count !== undefined && count > 0 && (
            <span className="text-xs font-mono font-bold" style={{ color }}>{count} found</span>
          )}
          {count === 0 && !isScanning && (
            <span className="text-xs font-mono text-emerald-400">✓ None found</span>
          )}
        </div>
      </div>
      {isScanning ? (
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <div className="w-3 h-3 border border-cyan-400/40 border-t-cyan-400 rounded-full animate-spin" />
          {scanning}
        </div>
      ) : children}
    </div>
  );
}
