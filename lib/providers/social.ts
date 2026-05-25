import { generateId } from "@/lib/utils";
import type { PlatformPresence, EvidenceSource } from "@/lib/types/dossier";
import crypto from "crypto";

// ── Platform definitions ───────────────────────────────────────────
interface Platform {
  name: string;
  url: (u: string) => string;
  category: PlatformPresence["category"];
  checkMethod: "head" | "json" | "text";
  notFoundIndicator?: string; // text in response that means 404
}

const PLATFORMS: Platform[] = [
  // Social
  { name: "Twitter/X", url: u => `https://twitter.com/${u}`, category: "social", checkMethod: "head" },
  { name: "Instagram", url: u => `https://www.instagram.com/${u}/`, category: "social", checkMethod: "head" },
  { name: "Facebook", url: u => `https://www.facebook.com/${u}`, category: "social", checkMethod: "head" },
  { name: "TikTok", url: u => `https://www.tiktok.com/@${u}`, category: "social", checkMethod: "head" },
  { name: "Snapchat", url: u => `https://www.snapchat.com/add/${u}`, category: "social", checkMethod: "head" },
  { name: "Pinterest", url: u => `https://www.pinterest.com/${u}/`, category: "social", checkMethod: "head" },
  { name: "Tumblr", url: u => `https://${u}.tumblr.com`, category: "social", checkMethod: "head" },
  { name: "Reddit", url: u => `https://www.reddit.com/user/${u}`, category: "social", checkMethod: "head" },
  // Professional
  { name: "LinkedIn", url: u => `https://www.linkedin.com/in/${u}`, category: "professional", checkMethod: "head" },
  { name: "Medium", url: u => `https://medium.com/@${u}`, category: "professional", checkMethod: "head" },
  { name: "Substack", url: u => `https://${u}.substack.com`, category: "professional", checkMethod: "head" },
  { name: "About.me", url: u => `https://about.me/${u}`, category: "professional", checkMethod: "head" },
  { name: "Linktree", url: u => `https://linktr.ee/${u}`, category: "professional", checkMethod: "head" },
  // Tech
  { name: "GitHub", url: u => `https://github.com/${u}`, category: "tech", checkMethod: "head" },
  { name: "GitLab", url: u => `https://gitlab.com/${u}`, category: "tech", checkMethod: "head" },
  { name: "Stack Overflow", url: u => `https://stackoverflow.com/users/${u}`, category: "tech", checkMethod: "head" },
  { name: "Hacker News", url: u => `https://news.ycombinator.com/user?id=${u}`, category: "tech", checkMethod: "head" },
  { name: "Dev.to", url: u => `https://dev.to/${u}`, category: "tech", checkMethod: "head" },
  // Creative
  { name: "YouTube", url: u => `https://www.youtube.com/@${u}`, category: "creative", checkMethod: "head" },
  { name: "Twitch", url: u => `https://www.twitch.tv/${u}`, category: "creative", checkMethod: "head" },
  { name: "SoundCloud", url: u => `https://soundcloud.com/${u}`, category: "creative", checkMethod: "head" },
  { name: "Behance", url: u => `https://www.behance.net/${u}`, category: "creative", checkMethod: "head" },
  { name: "Dribbble", url: u => `https://dribbble.com/${u}`, category: "creative", checkMethod: "head" },
  { name: "Flickr", url: u => `https://www.flickr.com/people/${u}`, category: "creative", checkMethod: "head" },
  // Gaming
  { name: "Steam", url: u => `https://steamcommunity.com/id/${u}`, category: "gaming", checkMethod: "head" },
  // Financial
  { name: "Venmo", url: u => `https://venmo.com/${u}`, category: "financial", checkMethod: "head" },
  { name: "Cash App", url: u => `https://cash.app/$${u}`, category: "financial", checkMethod: "head" },
];

// Generate username variants from a name or email
export function generateUsernameVariants(input: string): string[] {
  // Clean input
  const clean = input.replace(/[^a-zA-Z0-9\s@.]/g, "").trim();

  let variants: string[] = [];

  // If email, use the handle part
  if (clean.includes("@")) {
    const handle = clean.split("@")[0];
    variants.push(handle);
    variants.push(handle.replace(/[._]/g, ""));
    variants.push(handle.replace(/[._]/g, "_"));
  }

  // If name (has space)
  if (clean.includes(" ")) {
    const parts = clean.toLowerCase().split(/\s+/).filter(Boolean);
    const [first, ...rest] = parts;
    const last = rest[rest.length - 1] || "";
    const middle = rest.length > 1 ? rest[0] : "";

    variants = [
      ...variants,
      `${first}${last}`,
      `${first}.${last}`,
      `${first}_${last}`,
      `${first}${last[0] || ""}`,
      `${first[0] || ""}${last}`,
      `${first[0] || ""}.${last}`,
      `${first[0] || ""}${middle ? middle[0] : ""}${last}`,
      first,
      last,
    ].filter(v => v.length >= 3);
  } else {
    // Single word / username already
    variants.push(clean.toLowerCase());
    variants.push(clean.toLowerCase().replace(/\s/g, ""));
  }

  // Dedupe, lowercase, min length 3
  return [...new Set(variants.map(v => v.toLowerCase()).filter(v => v.length >= 3 && v.length <= 30))].slice(0, 6);
}

// Check GitHub API (free, 60 req/hour unauthenticated)
export async function checkGitHub(username: string): Promise<{
  found: boolean;
  profile?: Record<string, unknown>;
  repos?: number;
  source: EvidenceSource;
}> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "GitHub API",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.99,
  };

  const token = process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    ...(token ? { Authorization: `token ${token}` } : {}),
  };

  try {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
      headers,
      signal: AbortSignal.timeout(6000),
    });

    if (res.status === 404) return { found: false, source };
    if (!res.ok) return { found: false, source };

    const profile = await res.json();
    return {
      found: true,
      profile: {
        login: profile.login,
        name: profile.name,
        bio: profile.bio,
        company: profile.company,
        location: profile.location,
        email: profile.email,
        blog: profile.blog,
        twitter_username: profile.twitter_username,
        followers: profile.followers,
        following: profile.following,
        public_repos: profile.public_repos,
        created_at: profile.created_at,
        avatar_url: profile.avatar_url,
        html_url: profile.html_url,
      },
      repos: profile.public_repos,
      source,
    };
  } catch (err) {
    return { found: false, source };
  }
}

// Search GitHub by email
export async function searchGitHubByEmail(email: string): Promise<{
  found: boolean;
  username?: string;
  profile?: Record<string, unknown>;
  source: EvidenceSource;
}> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "GitHub API",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.95,
  };

  const token = process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    ...(token ? { Authorization: `token ${token}` } : {}),
  };

  try {
    const res = await fetch(
      `https://api.github.com/search/users?q=${encodeURIComponent(email)}+in:email&per_page=3`,
      { headers, signal: AbortSignal.timeout(6000) }
    );

    if (!res.ok) return { found: false, source };
    const data = await res.json();
    if (!data.items?.length) return { found: false, source };

    const user = data.items[0];
    return { found: true, username: user.login, profile: user, source };
  } catch {
    return { found: false, source };
  }
}

// Gravatar — email to profile/avatar
export async function checkGravatar(email: string): Promise<{
  found: boolean;
  avatarUrl?: string;
  displayName?: string;
  accounts?: Record<string, unknown>[];
  source: EvidenceSource;
}> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "Gravatar",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.9,
  };

  const hash = crypto.createHash("md5").update(email.trim().toLowerCase()).digest("hex");

  try {
    const res = await fetch(`https://www.gravatar.com/${hash}.json`, {
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      // Still return avatar URL even if no profile
      return {
        found: false,
        avatarUrl: `https://www.gravatar.com/avatar/${hash}?d=404`,
        source,
      };
    }

    const data = await res.json();
    const entry = data.entry?.[0];
    if (!entry) return { found: false, source };

    return {
      found: true,
      avatarUrl: `https://www.gravatar.com/avatar/${hash}?s=200`,
      displayName: entry.displayName || entry.preferredUsername,
      accounts: entry.accounts || [],
      source,
    };
  } catch {
    return { found: false, source };
  }
}

// Bulk platform presence check — parallel HEAD requests
export async function checkPlatformPresence(
  usernames: string[],
  maxPlatforms = 20
): Promise<PlatformPresence[]> {
  const results: PlatformPresence[] = [];
  const platforms = PLATFORMS.slice(0, maxPlatforms);

  // For each username variant, check each platform
  const checks: Array<{ platform: Platform; username: string }> = [];
  for (const username of usernames.slice(0, 3)) { // max 3 username variants
    for (const platform of platforms) {
      checks.push({ platform, username });
    }
  }

  const settled = await Promise.allSettled(
    checks.map(async ({ platform, username }) => {
      const url = platform.url(username);
      const source: EvidenceSource = {
        id: generateId(),
        provider: platform.name,
        providerType: "free",
        url,
        capturedAt: new Date().toISOString(),
        confidence: 0.75,
      };

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);

        const res = await fetch(url, {
          method: "HEAD",
          redirect: "follow",
          signal: controller.signal,
          headers: { "User-Agent": "Mozilla/5.0 (compatible; research-bot/1.0)" },
        });
        clearTimeout(timeout);

        const status = res.status === 200 ? "found" : res.status === 404 ? "not_found" : "unknown";

        return {
          platform: platform.name,
          url,
          username,
          status,
          category: platform.category,
          source: { ...source, confidence: status === "found" ? 0.8 : 0.9 },
        } as PlatformPresence;
      } catch {
        return null;
      }
    })
  );

  // Collect results, prefer "found" over "not_found" for same platform
  const byPlatform = new Map<string, PlatformPresence>();
  for (const r of settled) {
    if (r.status !== "fulfilled" || !r.value) continue;
    const existing = byPlatform.get(r.value.platform);
    if (!existing || r.value.status === "found") {
      byPlatform.set(r.value.platform, r.value);
    }
  }

  return Array.from(byPlatform.values());
}

// NPI Registry — healthcare providers (free, no key)
export async function searchNPIRegistry(firstName: string, lastName: string, state?: string): Promise<{
  found: boolean;
  providers: Array<{
    npi: string;
    firstName: string;
    lastName: string;
    credential?: string;
    specialty?: string;
    address?: string;
    phone?: string;
    state?: string;
    entityType: string;
  }>;
  source: EvidenceSource;
}> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "NPI Registry (CMS / HHS)",
    providerType: "free",
    url: "https://npiregistry.cms.hhs.gov",
    capturedAt: new Date().toISOString(),
    confidence: 0.98,
  };

  try {
    const params = new URLSearchParams({
      version: "2.1",
      first_name: firstName,
      last_name: lastName,
      limit: "10",
      ...(state ? { state } : {}),
    });

    const res = await fetch(
      `https://npiregistry.cms.hhs.gov/api/?${params}`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) return { found: false, providers: [], source };

    const data = await res.json();
    const results = data.results || [];

    const providers = results.map((r: Record<string, unknown>) => {
      const basic = r.basic as Record<string, string> || {};
      const addresses = (r.addresses as Record<string, string>[]) || [];
      const taxonomies = (r.taxonomies as Record<string, string>[]) || [];
      const primaryAddress = addresses.find(a => a.address_purpose === "LOCATION") || addresses[0] || {};
      const primaryTaxonomy = taxonomies.find(t => t.primary === "true") || taxonomies[0] || {};

      return {
        npi: r.number as string,
        firstName: basic.first_name || firstName,
        lastName: basic.last_name || lastName,
        credential: basic.credential,
        specialty: primaryTaxonomy.desc,
        address: [primaryAddress.address_1, primaryAddress.city, primaryAddress.state].filter(Boolean).join(", "),
        phone: primaryAddress.telephone_number,
        state: primaryAddress.state,
        entityType: basic.enumeration_type === "NPI-1" ? "Individual Provider" : "Organization",
      };
    });

    return { found: providers.length > 0, providers, source };
  } catch (err) {
    console.error("NPI Registry error:", err);
    return { found: false, providers: [], source: { ...source, confidence: 0.1 } };
  }
}
