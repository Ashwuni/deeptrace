import { generateId } from "@/lib/utils";
import type { PoliticalDonation, EvidenceSource } from "@/lib/types/dossier";

export interface FecResult {
  donations: PoliticalDonation[];
  totalAmount: number;
  candidates: string[];
  parties: string[];
  source: EvidenceSource;
}

// FEC API — free, DEMO_KEY works for low-volume
export async function searchFecDonations(name: string): Promise<FecResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "FEC (Federal Election Commission)",
    providerType: "free",
    url: `https://www.fec.gov/data/receipts/?contributor_name=${encodeURIComponent(name)}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.97,
  };

  const apiKey = process.env.FEC_API_KEY || "DEMO_KEY";

  try {
    const params = new URLSearchParams({
      contributor_name: name,
      api_key: apiKey,
      per_page: "20",
      sort: "-contribution_receipt_date",
    });

    const res = await fetch(
      `https://api.open.fec.gov/v1/schedules/schedule_a/?${params}`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) return { donations: [], totalAmount: 0, candidates: [], parties: [], source };

    const data = await res.json();
    const results = data.results || [];

    const donations: PoliticalDonation[] = results.map((r: Record<string, unknown>) => ({
      candidate: (r.committee as Record<string, string>)?.name || (r.recipient_committee as Record<string, string>)?.name,
      committee: (r.committee as Record<string, string>)?.name,
      party: (r.committee as Record<string, string>)?.party,
      amount: r.contribution_receipt_amount as number,
      date: r.contribution_receipt_date as string,
      cycle: String(r.cycle),
      employer: r.contributor_employer as string,
      occupation: r.contributor_occupation as string,
      city: r.contributor_city as string,
      state: r.contributor_state as string,
      source,
    }));

    const totalAmount = donations.reduce((sum, d) => sum + (d.amount || 0), 0);
    const candidatesSet = new Set(donations.map(d => d.candidate).filter(Boolean) as string[]);
    const partiesSet = new Set(donations.map(d => d.party).filter(Boolean) as string[]);

    return {
      donations,
      totalAmount,
      candidates: Array.from(candidatesSet),
      parties: Array.from(partiesSet),
      source,
    };
  } catch (err) {
    console.error("FEC API error:", err);
    return { donations: [], totalAmount: 0, candidates: [], parties: [], source: { ...source, confidence: 0.1 } };
  }
}
