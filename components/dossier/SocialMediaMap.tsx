"use client";

import { motion } from "framer-motion";
import { Globe, CheckCircle2, Code2, ExternalLink } from "lucide-react";
const s = (v: unknown) => String(v ?? "");
import type { PlatformPresence, Dossier } from "@/lib/types/dossier";
import { cn } from "@/lib/utils";

interface SocialMediaMapProps {
  dossier: Dossier;
  isScanning: boolean;
}

const CATEGORY_COLORS: Record<PlatformPresence["category"], string> = {
  social: "#818cf8",
  professional: "#22d3ee",
  creative: "#f472b6",
  tech: "#34d399",
  gaming: "#a78bfa",
  financial: "#fbbf24",
};

export function SocialMediaMap({ dossier, isScanning }: SocialMediaMapProps) {
  const { digital } = dossier;
  const platforms = digital.platformPresence;
  const found = platforms.filter(p => p.status === "found");
  const notFound = platforms.filter(p => p.status === "not_found");
  const githubProfile = digital.githubProfile as Record<string, unknown> | null;

  if (!isScanning && platforms.length === 0 && !githubProfile && !digital.avatarUrl) return null;

  return (
    <div className="glass rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Globe className="w-3.5 h-3.5 text-violet-400" />
          <span className="text-xs font-mono font-medium text-text-secondary tracking-wider uppercase">
            SOCIAL & DIGITAL IDENTITY
          </span>
        </div>
        {!isScanning && platforms.length > 0 && (
          <span className="text-xs font-mono text-violet-400">
            {found.length}/{platforms.length} platforms active
          </span>
        )}
        {isScanning && platforms.length === 0 && (
          <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-400/60">
            <div className="w-2.5 h-2.5 border border-cyan-400/40 border-t-cyan-400 rounded-full animate-spin" />
            Scanning...
          </div>
        )}
      </div>

      <div className="p-4 space-y-5">
        {/* GitHub deep profile */}
        {githubProfile && <GitHubCard profile={githubProfile} avatarUrl={digital.avatarUrl} />}

        {/* Avatar from Gravatar (if no GitHub) */}
        {digital.avatarUrl && !githubProfile && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-white/3 border border-white/5">
            <img src={digital.avatarUrl} alt="Profile" className="w-10 h-10 rounded-full border border-white/10" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
            <div>
              <div className="text-sm font-medium text-white">Gravatar Profile</div>
              <div className="text-xs text-text-muted">Avatar found for this email address</div>
            </div>
          </div>
        )}

        {/* Found platforms */}
        {found.length > 0 && (
          <div>
            <div className="text-xs font-mono text-text-muted uppercase tracking-wider mb-3">Active Profiles Found</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {found.map((p, i) => (
                <motion.a
                  key={i}
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center gap-2 p-2.5 rounded-lg bg-white/4 border border-white/8 hover:border-white/15 transition-all group"
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" style={{ color: CATEGORY_COLORS[p.category] }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-white truncate">{p.platform}</div>
                    <div className="text-xs text-text-dim truncate">@{p.username}</div>
                  </div>
                  <ExternalLink className="w-3 h-3 text-text-dim group-hover:text-text-muted transition-colors shrink-0" />
                </motion.a>
              ))}
            </div>
          </div>
        )}

        {/* Category breakdown */}
        {platforms.length > 0 && (
          <div>
            <div className="text-xs font-mono text-text-muted uppercase tracking-wider mb-2">Platform Coverage</div>
            <div className="grid grid-cols-3 gap-2">
              {(["social", "professional", "tech", "creative", "gaming", "financial"] as PlatformPresence["category"][]).map(cat => {
                const catPlatforms = platforms.filter(p => p.category === cat);
                const catFound = catPlatforms.filter(p => p.status === "found").length;
                if (catPlatforms.length === 0) return null;
                const color = CATEGORY_COLORS[cat];
                return (
                  <div key={cat} className="p-2 rounded-lg bg-white/3 border border-white/5 text-center">
                    <div className="text-lg font-bold font-mono" style={{ color }}>
                      {catFound}/{catPlatforms.length}
                    </div>
                    <div className="text-xs text-text-muted capitalize">{cat}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Not found (collapsed) */}
        {notFound.length > 0 && (
          <div>
            <div className="text-xs font-mono text-text-dim uppercase tracking-wider mb-2">
              Not Found ({notFound.length} platforms checked)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {notFound.map((p, i) => (
                <span key={i} className="text-xs px-2 py-0.5 rounded bg-white/3 text-text-dim border border-white/4">
                  {p.platform}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Data breach section moved here when relevant */}
        {digital.breachExposures.length > 0 && (
          <div>
            <div className="text-xs font-mono text-rose-400 uppercase tracking-wider mb-2">
              Data Breach Exposure ({digital.breachExposures.length})
            </div>
            <div className="space-y-1.5">
              {digital.breachExposures.map((b, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-rose-500/5 border border-rose-500/12">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                    <span className="text-sm text-rose-300">{b.breachName}</span>
                    {b.isVerified && <span className="text-xs text-rose-400/60">Verified</span>}
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-text-muted">{b.breachDate?.slice(0, 10)}</div>
                    <div className="text-xs text-rose-400/60">{b.dataTypes.slice(0, 2).join(", ")}</div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-text-dim mt-2 italic">Passwords are never stored or displayed.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function GitHubCard({ profile, avatarUrl }: { profile: Record<string, unknown>; avatarUrl?: string }) {
  const login = String(profile.login ?? "");
  const name = String(profile.name ?? "");
  const bio = String(profile.bio ?? "");
  const company = String(profile.company ?? "");
  const location = String(profile.location ?? "");
  const email = String(profile.email ?? "");
  const twitter = String(profile.twitter_username ?? "");
  const followers = profile.followers ? Number(profile.followers) : 0;
  const repos = profile.public_repos ? Number(profile.public_repos) : 0;
  const joined = String(profile.created_at ?? "").slice(0, 4);
  const avatar = String(profile.avatar_url ?? "");
  const url = String(profile.html_url ?? "");

  return (
    <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/15">
      <div className="flex items-start gap-3">
        {avatar && <img src={avatar} alt="GitHub" className="w-12 h-12 rounded-full border border-emerald-500/20 shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />}
        {avatarUrl && !avatar && <img src={avatarUrl} alt="Avatar" className="w-12 h-12 rounded-full border border-white/10 shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Code2 className="w-3.5 h-3.5 text-emerald-400" />
            {login && <span className="text-sm font-bold text-white">@{login}</span>}
            {name && <span className="text-sm text-text-secondary">{name}</span>}
          </div>
          {bio && <p className="text-xs text-text-muted mt-1 leading-relaxed">{bio}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-text-muted">
            {company && <span>🏢 {company}</span>}
            {location && <span>📍 {location}</span>}
            {email && <span>✉️ {email}</span>}
            {twitter && <span>🐦 @{twitter}</span>}
            {followers > 0 && <span>👥 {followers.toLocaleString()} followers</span>}
            {repos > 0 && <span>📁 {repos} repos</span>}
            {joined && <span>Joined {joined}</span>}
          </div>
        </div>
        {url && <a href={url} target="_blank" rel="noopener noreferrer" className="text-emerald-400/50 hover:text-emerald-400 shrink-0"><ExternalLink className="w-3.5 h-3.5" /></a>}
      </div>
    </div>
  );
}
