import { generateId } from "@/lib/utils";
import type { FederalContract, EvidenceSource } from "@/lib/types/dossier";

export interface USASpendingResult {
  contracts: FederalContract[];
  grants: FederalContract[];
  totalObligated: number;
  source: EvidenceSource;
}

// USASpending.gov — public federal spending data, completely free
export async function searchFederalSpending(name: string): Promise<USASpendingResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "USASpending.gov",
    providerType: "free",
    url: `https://www.usaspending.gov/search/?query=${encodeURIComponent(name)}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.92,
  };

  try {
    const body = {
      filters: {
        keywords: [name],
        award_type_codes: ["A", "B", "C", "D", "02", "03", "04", "05"],
      },
      fields: ["Award ID", "Recipient Name", "Award Amount", "Awarding Agency", "Award Type", "Start Date", "Description"],
      page: 1,
      limit: 10,
      sort: "Award Amount",
      order: "desc",
    };

    const res = await fetch("https://api.usaspending.gov/api/v2/search/spending_by_award/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return { contracts: [], grants: [], totalObligated: 0, source };

    const data = await res.json();
    const results = data.results || [];

    const contracts: FederalContract[] = results
      .filter((r: Record<string, unknown>) => ["A", "B", "C", "D"].includes(r["Award Type"] as string))
      .map((r: Record<string, unknown>) => ({
        awardingAgency: r["Awarding Agency"] as string || "Federal Agency",
        recipient: r["Recipient Name"] as string || name,
        amount: r["Award Amount"] as number || 0,
        awardDate: r["Start Date"] as string,
        description: r["Description"] as string,
        source,
      }));

    const grants: FederalContract[] = results
      .filter((r: Record<string, unknown>) => ["02", "03", "04", "05"].includes(r["Award Type"] as string))
      .map((r: Record<string, unknown>) => ({
        awardingAgency: r["Awarding Agency"] as string || "Federal Agency",
        recipient: r["Recipient Name"] as string || name,
        amount: r["Award Amount"] as number || 0,
        awardDate: r["Start Date"] as string,
        description: r["Description"] as string,
        source,
      }));

    const totalObligated = [...contracts, ...grants].reduce((sum, c) => sum + (c.amount || 0), 0);

    return { contracts, grants, totalObligated, source };
  } catch (err) {
    console.error("USASpending error:", err);
    return { contracts: [], grants: [], totalObligated: 0, source: { ...source, confidence: 0.1 } };
  }
}
