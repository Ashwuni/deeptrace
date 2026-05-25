"use client";

import { motion } from "framer-motion";
import { User, Phone, Mail, MapPin, Building2, Hash, ChevronRight, Globe, Clock, AlertCircle, KeyRound } from "lucide-react";
import type { Dossier } from "@/lib/types/dossier";
import { cn } from "@/lib/utils";

interface IdentityCardProps {
  dossier: Dossier;
  isScanning: boolean;
}

export function IdentityCard({ dossier, isScanning }: IdentityCardProps) {
  const { identity, contact, query, queryType } = dossier;
  const hasIdentity = !!identity.fullName;
  const phoneData = contact.phones[0];
  const meta = identity.metadata;

  return (
    <div className="space-y-4">
      {/* Phone Intelligence — shown for phone queries */}
      {queryType === "phone" && (
        <PhoneIntelligenceCard
          query={query}
          phone={phoneData}
          meta={meta}
          identity={identity}
          isScanning={isScanning}
        />
      )}

      {/* Identity — for name/email/address queries, or once phone resolves */}
      {queryType !== "phone" && (
        <SectionCard title="SUBJECT IDENTITY" icon={User} iconColor="#818cf8">
          {isScanning && !hasIdentity ? (
            <ScanningRow label="Identifying subject..." />
          ) : hasIdentity ? (
            <div className="space-y-3">
              <div>
                <div className="text-xl font-bold text-white tracking-wide">{identity.fullName}</div>
                <div className="flex flex-wrap gap-3 mt-1 text-sm text-text-secondary">
                  {identity.age && <span>Age {identity.age}</span>}
                  {identity.ageRange && !identity.age && <span>Age {identity.ageRange.min}–{identity.ageRange.max}</span>}
                  {identity.gender && <span>{identity.gender}</span>}
                </div>
              </div>
              {identity.aliases.length > 0 && (
                <div>
                  <div className="text-xs font-mono text-text-muted mb-1.5 uppercase tracking-wider">Also Known As</div>
                  <div className="flex flex-wrap gap-1.5">
                    {identity.aliases.map((a, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">{a}</span>
                    ))}
                  </div>
                </div>
              )}
              <ConfidenceBar label="Identity Match" score={identity.confidence} />
            </div>
          ) : (
            <div className="text-sm text-text-muted italic">Identity not determined</div>
          )}
        </SectionCard>
      )}


      {/* Contact */}
      <SectionCard title="CONTACT INFORMATION" icon={Phone} iconColor="#22d3ee">
        {isScanning && contact.phones.length === 0 && contact.emails.length === 0 ? (
          <ScanningRow label="Looking up contact info..." />
        ) : (
          <div className="space-y-2">
            {/* Primary phone */}
            {contact.primaryPhone && (
              <ContactRow
                icon={Phone}
                color="#22d3ee"
                label="Phone"
                value={contact.primaryPhone}
                subtext={contact.phones[0]?.carrier ? `${contact.phones[0].carrier} · ${contact.phones[0].type}` : undefined}
                isPrimary
              />
            )}

            {/* Additional phones */}
            {contact.phones.slice(1).map((p, i) => (
              <ContactRow
                key={i}
                icon={Phone}
                color="#94a3b8"
                label="Phone"
                value={p.formatted}
                subtext={p.carrier ? `${p.carrier} · ${p.type}` : undefined}
              />
            ))}

            {/* Emails */}
            {contact.emails.map((e, i) => (
              <ContactRow
                key={i}
                icon={Mail}
                color="#818cf8"
                label="Email"
                value={e.address}
                subtext={e.breaches ? `⚠️ ${e.breaches} breach(es)` : undefined}
                isPrimary={i === 0}
              />
            ))}

            {contact.phones.length === 0 && contact.emails.length === 0 && !isScanning && (
              <div className="text-sm text-text-muted italic">No contact information found</div>
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ── Address History ────────────────────────────────────────────────
export function LocationHistory({ dossier, isScanning }: { dossier: Dossier; isScanning: boolean }) {
  const { addresses } = dossier;
  const sorted = [...addresses].sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    return 0;
  });

  return (
    <SectionCard title="ADDRESSES & LOCATION HISTORY" icon={MapPin} iconColor="#fbbf24">
      {isScanning && addresses.length === 0 ? (
        <ScanningRow label="Searching address history..." />
      ) : sorted.length === 0 ? (
        <div className="text-sm text-text-muted italic">No address records found</div>
      ) : (
        <div className="space-y-3">
          {sorted.map((addr, i) => (
            <motion.div
              key={addr.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
              className={cn(
                "flex items-start gap-3 p-3 rounded-lg border transition-colors",
                addr.isCurrent
                  ? "bg-amber-500/5 border-amber-500/20"
                  : "bg-white/2 border-white/5"
              )}
            >
              <div className={cn("w-2 h-2 rounded-full mt-1.5 shrink-0", addr.isCurrent ? "bg-amber-400" : "bg-text-dim")} />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white font-medium">{addr.fullAddress}</div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs text-text-muted">
                  {addr.isCurrent && <span className="text-amber-400 font-semibold">CURRENT</span>}
                  {addr.dateFrom && <span>{addr.dateFrom}{addr.dateTo ? ` – ${addr.dateTo}` : " – Present"}</span>}
                  {addr.ownerOfRecord && <span>Owner: {addr.ownerOfRecord}</span>}
                  {addr.coResidents?.length && <span>Co-residents: {addr.coResidents.join(", ")}</span>}
                </div>
              </div>
              <div className="text-xs text-text-dim font-mono shrink-0">
                {(addr.confidence * 100).toFixed(0)}%
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

// ── Court Records ──────────────────────────────────────────────────
export function CourtRecords({ dossier, isScanning }: { dossier: Dossier; isScanning: boolean }) {
  const { courtCases } = dossier;
  const criminal = courtCases.filter(c => c.isCriminal);
  const civil = courtCases.filter(c => !c.isCriminal);

  return (
    <SectionCard
      title="COURT & CRIMINAL RECORDS"
      icon={Building2}
      iconColor={courtCases.length > 0 ? "#fb923c" : "#34d399"}
      badge={isScanning ? undefined : courtCases.length > 0 ? `${courtCases.length} found` : "None found"}
      badgeColor={courtCases.length > 0 ? "#fb923c" : "#34d399"}
    >
      {isScanning && courtCases.length === 0 ? (
        <ScanningRow label="Searching court records..." />
      ) : courtCases.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-emerald-400">
          <span>✓</span>
          <span>No court records found in federal database</span>
        </div>
      ) : (
        <div className="space-y-3">
          {criminal.length > 0 && (
            <div>
              <div className="text-xs font-mono text-rose-400 uppercase tracking-wider mb-2">Criminal Cases</div>
              {criminal.map((c, i) => <CaseCard key={c.id} case_={c} index={i} />)}
            </div>
          )}
          {civil.length > 0 && (
            <div>
              <div className="text-xs font-mono text-amber-400/70 uppercase tracking-wider mb-2">Civil Cases</div>
              {civil.map((c, i) => <CaseCard key={c.id} case_={c} index={i} />)}
            </div>
          )}
          <p className="text-xs text-text-dim italic">
            Court records show filings only. Arrests ≠ convictions. Cases may have been dismissed.
          </p>
        </div>
      )}
    </SectionCard>
  );
}

function CaseCard({ case_, index }: { case_: import("@/lib/types/dossier").CourtCase; index: number }) {
  const statusColor = {
    convicted: "#ef4444", open: "#fbbf24", dismissed: "#34d399",
    settled: "#22d3ee", closed: "#64748b", acquitted: "#34d399", unknown: "#64748b",
  }[case_.status] || "#64748b";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="p-3 rounded-lg bg-white/3 border border-white/6 space-y-2"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("text-xs font-mono font-bold", case_.isCriminal ? "text-rose-400" : "text-amber-400/70")}>
              {case_.isCriminal ? "CRIMINAL" : "CIVIL"}
            </span>
            <span className="text-xs text-text-muted font-mono">{case_.caseNumber}</span>
          </div>
          <div className="text-sm text-white mt-0.5 leading-tight">{case_.description || case_.caseType}</div>
        </div>
        <span className="text-xs font-bold font-mono shrink-0 px-1.5 py-0.5 rounded" style={{ color: statusColor, background: `${statusColor}15` }}>
          {case_.status.toUpperCase()}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-text-muted">
        <span>{case_.court}</span>
        {case_.filingDate && <span>Filed: {case_.filingDate.slice(0, 10)}</span>}
        {case_.nature && <span>{case_.nature}</span>}
      </div>

      {case_.url && (
        <a
          href={case_.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-cyan-400/60 hover:text-cyan-400 transition-colors w-fit"
        >
          View on CourtListener <ChevronRight className="w-3 h-3" />
        </a>
      )}
    </motion.div>
  );
}

// ── Business Records ───────────────────────────────────────────────
export function BusinessSection({ dossier, isScanning }: { dossier: Dossier; isScanning: boolean }) {
  const { businesses } = dossier;
  if (!isScanning && businesses.length === 0) return null;

  return (
    <SectionCard title="BUSINESS REGISTRATIONS" icon={Building2} iconColor="#34d399">
      {isScanning && businesses.length === 0 ? (
        <ScanningRow label="Searching business records..." />
      ) : (
        <div className="space-y-2">
          {businesses.map((b, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.06 }}
              className="p-3 rounded-lg bg-white/3 border border-white/5"
            >
              <div className="font-medium text-sm text-white">{b.name}</div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-xs text-text-muted">
                {b.role && <span className="text-emerald-400/80">{b.role}</span>}
                {b.jurisdiction && <span>{b.jurisdiction}</span>}
                {b.status && <span className={cn("font-medium", b.status.toLowerCase() === "active" ? "text-emerald-400" : "text-text-muted")}>{b.status}</span>}
                {b.incorporationDate && <span>Inc. {b.incorporationDate.slice(0, 10)}</span>}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

// ── Digital Footprint ──────────────────────────────────────────────
export function DigitalFootprint({ dossier, isScanning }: { dossier: Dossier; isScanning: boolean }) {
  const { digital } = dossier;
  const hasData = digital.breachExposures.length > 0 || digital.socialProfiles.length > 0 || digital.webMentions.length > 0;

  return (
    <SectionCard title="DIGITAL FOOTPRINT" icon={Hash} iconColor="#a78bfa">
      {isScanning && !hasData ? (
        <ScanningRow label="Scanning digital presence..." />
      ) : !hasData ? (
        <div className="text-sm text-text-muted italic">No significant digital footprint found</div>
      ) : (
        <div className="space-y-4">
          {/* Breach exposures */}
          {digital.breachExposures.length > 0 && (
            <div>
              <div className="text-xs font-mono text-rose-400 uppercase tracking-wider mb-2">
                Data Breach Exposure ({digital.breachExposures.length})
              </div>
              <div className="space-y-2">
                {digital.breachExposures.map((b, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.06 }}
                    className="flex items-center gap-3 p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/15"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium text-rose-300">{b.breachName}</span>
                      <div className="text-xs text-text-muted mt-0.5">
                        {b.breachDate?.slice(0, 10)} · {b.dataTypes.slice(0, 3).join(", ")}
                      </div>
                    </div>
                    {b.isVerified && <span className="text-xs text-rose-400/70">Verified</span>}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Social profiles */}
          {digital.socialProfiles.length > 0 && (
            <div>
              <div className="text-xs font-mono text-violet-400 uppercase tracking-wider mb-2">
                Social Media Profiles
              </div>
              <div className="grid grid-cols-2 gap-2">
                {digital.socialProfiles.map((s, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-white/3 border border-white/5">
                    <span className="text-sm">{s.platform}</span>
                    {s.username && <span className="text-xs text-text-muted">@{s.username}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {digital.archiveSnapshots !== undefined && digital.archiveSnapshots > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Web archive snapshots</span>
              <span className="font-mono text-cyan-400">{digital.archiveSnapshots}</span>
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}

// ── Shared Components ──────────────────────────────────────────────
function SectionCard({
  title, icon: Icon, iconColor, badge, badgeColor, children
}: {
  title: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  iconColor: string;
  badge?: string;
  badgeColor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: iconColor }} />
          <span className="text-xs font-mono font-medium text-text-secondary tracking-wider uppercase">{title}</span>
        </div>
        {badge && (
          <span className="text-xs font-mono font-bold" style={{ color: badgeColor || iconColor }}>
            {badge}
          </span>
        )}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function ScanningRow({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-text-muted">
      <div className="w-3 h-3 border border-cyan-400/40 border-t-cyan-400 rounded-full animate-spin" />
      <span className="shimmer-bg">{label}</span>
    </div>
  );
}

function ContactRow({ icon: Icon, color, label, value, subtext, isPrimary }: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  label: string;
  value: string;
  subtext?: string;
  isPrimary?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-3.5 h-3.5 mt-1 shrink-0" style={{ color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm text-white font-mono">{value}</span>
          {isPrimary && <span className="text-xs px-1.5 py-0.5 rounded bg-white/5 text-text-muted">Primary</span>}
        </div>
        {subtext && <div className="text-xs text-text-muted mt-0.5">{subtext}</div>}
      </div>
    </div>
  );
}

// ── Phone Intelligence Card ────────────────────────────────────────
function PhoneIntelligenceCard({
  query, phone, meta, identity, isScanning
}: {
  query: string;
  phone?: import("@/lib/types/dossier").PhoneRecord;
  meta?: Record<string, string>;
  identity: import("@/lib/types/dossier").PersonIdentity;
  isScanning: boolean;
}) {
  const hasOwner = !!identity.fullName;
  const hasApiKeys = !!(process.env.NEXT_PUBLIC_HAS_PHONE_KEY);

  return (
    <div className="glass rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
        <Phone className="w-3.5 h-3.5 text-cyan-400" />
        <span className="text-xs font-mono font-medium text-text-secondary tracking-wider uppercase">
          PHONE INTELLIGENCE
        </span>
      </div>

      <div className="p-4 space-y-4">
        {/* Big phone number display */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono text-white">
              {phone?.formatted || query}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                ✓ Valid US Number
              </span>
              {phone?.type && phone.type !== "unknown" && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-white/5 text-text-muted border border-white/5 font-mono capitalize">
                  {phone.type}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Area code data grid */}
        {meta?.region && (
          <div className="grid grid-cols-2 gap-2">
            <DataCell icon={MapPin} color="#fbbf24" label="Region" value={meta.region} />
            <DataCell icon={Globe} color="#22d3ee" label="State" value={meta.state || "—"} />
            <DataCell icon={Clock} color="#818cf8" label="Time Zone" value={meta.timezone ? `${meta.timezone} Time` : "—"} />
            <DataCell icon={Phone} color="#34d399" label="Area Code" value={meta.areaCode ? `+1 (${meta.areaCode})` : "—"} />
          </div>
        )}

        {/* Carrier info */}
        {phone?.carrier && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/3 border border-white/5">
            <span className="text-xs text-text-muted">Carrier:</span>
            <span className="text-sm font-medium text-text-primary">{phone.carrier}</span>
          </div>
        )}

        {/* Resolved identity — shown if reverse lookup succeeded */}
        {hasOwner && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 rounded-lg bg-indigo-500/8 border border-indigo-500/20"
          >
            <div className="text-xs font-mono text-indigo-400 uppercase tracking-wider mb-1.5">Owner Identified</div>
            <div className="text-lg font-bold text-white">{identity.fullName}</div>
            {identity.aliases.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {identity.aliases.slice(0, 4).map((a, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/15">{a}</span>
                ))}
              </div>
            )}
            <ConfidenceBar label="Match confidence" score={identity.confidence} />
          </motion.div>
        )}

        {/* No owner — show what checked + what to add */}
        {!hasOwner && !isScanning && (
          <div className="space-y-2">
            <div className="p-3 rounded-lg bg-white/3 border border-white/6">
              <div className="text-xs font-mono text-text-muted uppercase tracking-wider mb-2">Checks completed</div>
              <div className="space-y-1 text-xs text-text-secondary">
                <div className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Area code location identified</div>
                <div className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Spam reputation checked</div>
                <div className="flex items-center gap-2"><span className="text-emerald-400">✓</span> OpenStreetMap business search</div>
                <div className="flex items-center gap-2"><span className="text-emerald-400">✓</span> DuckDuckGo instant lookup</div>
                <div className="flex items-center gap-2"><span className="text-emerald-400">✓</span> Yelp directory search</div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-cyan-500/5 border border-cyan-500/15">
              <div className="text-xs font-semibold text-cyan-400 mb-2 flex items-center gap-1.5">
                <KeyRound className="w-3 h-3" />
                Add a free key to enable web search
              </div>
              <div className="space-y-1.5 text-xs text-text-muted">
                <p className="text-text-secondary">This is how the full owner lookup works — searching the web for who this number belongs to:</p>
                <div className="mt-2 space-y-1 font-mono">
                  <div><span className="text-cyan-400/70">TAVILY_API_KEY</span>=<span className="text-text-muted">tvly-... (free, 1000/mo • tavily.com)</span></div>
                  <div><span className="text-cyan-400/70">BRAVE_SEARCH_API_KEY</span>=<span className="text-text-muted">BSA... (free, 2000/mo • api.search.brave.com)</span></div>
                  <div><span className="text-cyan-400/70">SERPER_API_KEY</span>=<span className="text-text-muted">... (free, 2500 • serper.dev)</span></div>
                </div>
                <p className="text-text-dim mt-2">Add any one of these to <code className="bg-white/5 px-1 rounded">.env.local</code> and restart.</p>
              </div>
            </div>
          </div>
        )}

        {isScanning && !hasOwner && (
          <ScanningRow label="Searching for registered owner..." />
        )}
      </div>
    </div>
  );
}

function DataCell({ icon: Icon, color, label, value }: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-white/3 border border-white/5">
      <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} />
      <div className="min-w-0">
        <div className="text-xs text-text-muted leading-none mb-0.5">{label}</div>
        <div className="text-sm font-medium text-text-primary truncate">{value}</div>
      </div>
    </div>
  );
}

function ConfidenceBar({ label, score }: { label: string; score: number }) {
  const color = score > 0.7 ? "#34d399" : score > 0.4 ? "#fbbf24" : "#fb923c";
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-text-muted w-24 shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score * 100}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="h-full rounded-full"
          style={{ background: color }}
        />
      </div>
      <span className="text-xs font-mono shrink-0" style={{ color }}>
        {(score * 100).toFixed(0)}%
      </span>
    </div>
  );
}
