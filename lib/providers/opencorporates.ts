import type { CompanyRecord, Source } from "@/lib/types";
import { generateId } from "@/lib/utils";

export interface OpenCorporatesResult {
  companies: CompanyRecord[];
  total: number;
  source: Source;
}

export async function searchCompanies(query: string): Promise<OpenCorporatesResult> {
  const source: Source = {
    id: generateId(),
    provider: "OpenCorporates",
    url: `https://opencorporates.com/companies?q=${encodeURIComponent(query)}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.88,
    method: "api",
  };

  try {
    const apiToken = process.env.OPENCORPORATES_API_KEY;
    const url = new URL("https://api.opencorporates.com/v0.4/companies/search");
    url.searchParams.set("q", query);
    url.searchParams.set("per_page", "10");
    if (apiToken) url.searchParams.set("api_token", apiToken);

    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return { companies: [], total: 0, source: { ...source, confidence: 0.1 } };

    const data = await res.json();
    const results = data.results?.companies || [];

    const companies: CompanyRecord[] = results.map((item: { company: Record<string, unknown> }) => {
      const c = item.company;
      return {
        name: c.name as string,
        jurisdiction: c.jurisdiction_code as string,
        status: c.current_status as string,
        incorporationDate: c.incorporation_date as string,
        address: (c.registered_address as { in_full?: string })?.in_full,
        registrationNumber: c.company_number as string,
        opencorporatesUrl: c.opencorporates_url as string,
        confidence: 0.88,
        source,
      };
    });

    return { companies, total: data.results?.total_count || companies.length, source };
  } catch (err) {
    console.error("OpenCorporates error:", err);
    return { companies: [], total: 0, source: { ...source, confidence: 0.3 } };
  }
}
