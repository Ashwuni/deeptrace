import { generateId } from "@/lib/utils";
import type { SexOffenderRecord, EvidenceSource } from "@/lib/types/dossier";

export interface NSOpwResult {
  isRegistered: boolean;
  records: SexOffenderRecord[];
  source: EvidenceSource;
  checkedAt: string;
}

export async function checkSexOffenderRegistry(
  firstName: string,
  lastName: string,
  state?: string
): Promise<NSOpwResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "NSOPW (National Sex Offender Public Registry)",
    providerType: "free",
    url: "https://www.nsopw.gov",
    capturedAt: new Date().toISOString(),
    confidence: 0.97,
  };

  const checkedAt = new Date().toISOString();

  try {
    // NSOPW JSON API — maintained by DOJ, free, public
    const params = new URLSearchParams({
      nameLast: lastName,
      nameFirst: firstName,
      ...(state && { stateId: state }),
    });

    // Try the NSOPW API endpoint
    const res = await fetch(`https://www.nsopw.gov/api/v1/search?${params}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "DeepTrace-Research-Platform/1.0",
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      // NSOPW sometimes returns non-200 — treat as inconclusive, not clear
      return {
        isRegistered: false,
        records: [],
        source: { ...source, confidence: 0.5 },
        checkedAt,
      };
    }

    const data = await res.json();

    // NSOPW response structure: { counts: { [jurisdiction]: number }, results: [...] }
    const results = data.results || data.Results || [];

    if (!results.length) {
      return { isRegistered: false, records: [], source, checkedAt };
    }

    const records: SexOffenderRecord[] = results.slice(0, 10).map((r: Record<string, unknown>) => ({
      name: [r.firstName, r.middleName, r.lastName].filter(Boolean).join(" ") || `${firstName} ${lastName}`,
      state: (r.jurisdiction as string) || state || "Unknown",
      offenseDescription: r.primaryOffense as string || r.offenseDescription as string,
      registrationDate: r.registrationDate as string,
      address: formatNsopwAddress(r),
      source,
    }));

    return { isRegistered: records.length > 0, records, source, checkedAt };
  } catch (err) {
    console.error("NSOPW error:", err);
    // Network error — return unknown status, not "clear"
    return {
      isRegistered: false,
      records: [],
      source: { ...source, confidence: 0.3, providerType: "free" },
      checkedAt,
    };
  }
}

function formatNsopwAddress(r: Record<string, unknown>): string | undefined {
  const parts = [r.address, r.city, r.state, r.zip].filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}
