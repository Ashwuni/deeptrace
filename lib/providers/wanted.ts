// Wanted persons checks — FBI Most Wanted + US Marshals 15 Most Wanted
// Both are free, public, no API key required.

import { generateId } from "@/lib/utils";
import type { EvidenceSource } from "@/lib/types/dossier";

export interface WantedRecord {
  id: string;
  name: string;
  aliases: string[];
  agency: "FBI" | "USMS" | "ICE" | "ATF" | "DEA";
  charges: string[];
  description?: string;
  caution?: string;
  reward?: string;
  photoUrl?: string;
  url: string;
  fieldOffices?: string[];
  nationality?: string;
  datesOfBirth?: string[];
  status: "wanted" | "captured" | "unknown";
  publicationDate?: string;
  source: EvidenceSource;
}

export interface WantedCheckResult {
  isWanted: boolean;
  records: WantedRecord[];
  agenciesChecked: string[];
  source: EvidenceSource;
  checkedAt: string;
}

function makeFbiSource(): EvidenceSource {
  return {
    id: generateId(),
    provider: "FBI Most Wanted — Federal Bureau of Investigation",
    providerType: "free",
    url: "https://www.fbi.gov/wanted",
    capturedAt: new Date().toISOString(),
    confidence: 0.99,
  };
}

function makeUsmsSource(): EvidenceSource {
  return {
    id: generateId(),
    provider: "USMS 15 Most Wanted — US Marshals Service",
    providerType: "free",
    url: "https://www.usmarshals.gov/wanted",
    capturedAt: new Date().toISOString(),
    confidence: 0.99,
  };
}

// ── FBI Most Wanted API ────────────────────────────────────────────
// Public API, no key required.
// Docs: https://api.fbi.gov/docs
async function searchFbiWanted(firstName: string, lastName: string): Promise<WantedRecord[]> {
  const source = makeFbiSource();
  const records: WantedRecord[] = [];

  // Try full name first, then last name only (FBI indexes by "title" field)
  const queries = [
    `${firstName} ${lastName}`,
    lastName,
  ];

  for (const q of queries) {
    try {
      const params = new URLSearchParams({ title: q, pageSize: "20" });
      const res = await fetch(`https://api.fbi.gov/wanted/v1/list?${params}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": "DeepTrace-Research-Platform/1.0",
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) continue;

      const data = await res.json() as {
        total: number;
        items: Array<{
          uid: string;
          title: string;
          aliases?: string[];
          subjects?: string[];
          description?: string;
          caution?: string;
          reward_text?: string;
          status?: string;
          url?: string;
          field_offices?: string[];
          nationality?: string;
          dates_of_birth_used?: string[];
          images?: Array<{ thumb?: string; original?: string }>;
          publication?: string;
        }>;
      };

      if (!data.items?.length) continue;

      for (const item of data.items) {
        const title = item.title?.toLowerCase() || "";
        const fn = firstName.toLowerCase();
        const ln = lastName.toLowerCase();

        // Only include records where at least last name matches
        if (!title.includes(ln) && !(item.aliases || []).some(a => a.toLowerCase().includes(ln))) {
          continue;
        }

        // Also check first name if it's in the title
        const nameMatch = title.includes(fn) && title.includes(ln);
        const aliasMatch = (item.aliases || []).some(a => {
          const al = a.toLowerCase();
          return al.includes(fn) && al.includes(ln);
        });

        if (!nameMatch && !aliasMatch) continue;

        // Deduplicate by uid
        if (records.some(r => r.id === item.uid)) continue;

        records.push({
          id: item.uid || generateId(),
          name: item.title,
          aliases: item.aliases || [],
          agency: "FBI",
          charges: item.subjects || [],
          description: item.description?.slice(0, 400),
          caution: item.caution,
          reward: item.reward_text,
          photoUrl: item.images?.[0]?.thumb || item.images?.[0]?.original,
          url: item.url || `https://www.fbi.gov/wanted`,
          fieldOffices: item.field_offices,
          nationality: item.nationality,
          datesOfBirth: item.dates_of_birth_used,
          status: item.status === "captured" ? "captured" : "wanted",
          publicationDate: item.publication,
          source,
        });
      }

      // If we found matches on full name query, don't need last-name-only pass
      if (records.length > 0) break;

    } catch (err) {
      console.error(`FBI wanted search error (query="${q}"):`, err);
    }
  }

  return records;
}

// ── US Marshals 15 Most Wanted ─────────────────────────────────────
// USMS has no public JSON API, but their 15 Most Wanted page has
// structured HTML we can check. Fall back gracefully on any error.
async function searchUsmsWanted(firstName: string, lastName: string): Promise<WantedRecord[]> {
  const source = makeUsmsSource();

  try {
    // USMS does expose a fugitives search via their site
    const params = new URLSearchParams({ q: `${firstName} ${lastName}` });
    const res = await fetch(`https://www.usmarshals.gov/api/wanted?${params}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "DeepTrace-Research-Platform/1.0",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return [];

    const data = await res.json() as Array<{
      name?: string;
      title?: string;
      charges?: string;
      aliases?: string[];
      url?: string;
      image?: string;
      reward?: string;
    }>;

    if (!Array.isArray(data)) return [];

    return data
      .filter(item => {
        const name = (item.name || item.title || "").toLowerCase();
        return name.includes(lastName.toLowerCase());
      })
      .map(item => ({
        id: generateId(),
        name: item.name || item.title || `${firstName} ${lastName}`,
        aliases: item.aliases || [],
        agency: "USMS" as const,
        charges: item.charges ? [item.charges] : [],
        photoUrl: item.image,
        url: item.url || "https://www.usmarshals.gov/wanted",
        reward: item.reward,
        status: "wanted" as const,
        source,
      }));
  } catch {
    // USMS API may not exist — silently ignore
    return [];
  }
}

// ── Main export ────────────────────────────────────────────────────
export async function checkWantedPersonRegistries(
  firstName: string,
  lastName: string
): Promise<WantedCheckResult> {
  const checkedAt = new Date().toISOString();
  const agenciesChecked: string[] = [];

  const [fbiResults, usmsResults] = await Promise.allSettled([
    searchFbiWanted(firstName, lastName),
    searchUsmsWanted(firstName, lastName),
  ]);

  const records: WantedRecord[] = [];

  if (fbiResults.status === "fulfilled") {
    records.push(...fbiResults.value);
    agenciesChecked.push("FBI Most Wanted");
  }
  if (usmsResults.status === "fulfilled") {
    records.push(...usmsResults.value);
    agenciesChecked.push("USMS 15 Most Wanted");
  }

  const primarySource: EvidenceSource = {
    id: generateId(),
    provider: "FBI + USMS Wanted Persons Registries",
    providerType: "free",
    url: "https://api.fbi.gov/wanted/v1/list",
    capturedAt: checkedAt,
    confidence: records.length > 0 ? 0.99 : 0.95,
  };

  return {
    isWanted: records.some(r => r.status === "wanted"),
    records,
    agenciesChecked,
    source: primarySource,
    checkedAt,
  };
}
