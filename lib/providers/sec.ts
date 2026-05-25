import { generateId } from "@/lib/utils";
import type { SecFiling, EvidenceSource } from "@/lib/types/dossier";

export interface SecResult {
  filings: SecFiling[];
  companies: string[];
  roles: string[];
  source: EvidenceSource;
}

// SEC EDGAR full-text search — completely free, no key needed
export async function searchSecEdgar(name: string): Promise<SecResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "SEC EDGAR",
    providerType: "free",
    url: `https://efts.sec.gov/LATEST/search-index?q="${encodeURIComponent(name)}"`,
    capturedAt: new Date().toISOString(),
    confidence: 0.85,
  };

  try {
    // EDGAR full-text search API
    const params = new URLSearchParams({
      q: `"${name}"`,
      dateRange: "custom",
      startdt: "2010-01-01",
      enddt: new Date().toISOString().split("T")[0],
    });

    const res = await fetch(
      `https://efts.sec.gov/LATEST/search-index?${params}`,
      {
        headers: { Accept: "application/json", "User-Agent": "DeepTrace Research Platform research@example.com" },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) return { filings: [], companies: [], roles: [], source };

    const data = await res.json();
    const hits = data.hits?.hits || [];

    const filings: SecFiling[] = [];
    const companiesSet = new Set<string>();

    for (const hit of hits.slice(0, 10)) {
      const s = hit._source || {};
      const entityName = s.entity_name || s.company_name || "";
      if (entityName) companiesSet.add(entityName);

      filings.push({
        filingType: s.form_type || "Unknown",
        companyName: entityName,
        companyCik: s.file_num || s.period_of_report,
        filingDate: s.period_of_report || s.file_date,
        description: s.display_names?.[0] || s.file_type,
        url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company=${encodeURIComponent(entityName)}&type=&dateb=&owner=include&count=40`,
        source,
      });
    }

    // Also search for person as an officer/director
    const officerRes = await fetch(
      `https://efts.sec.gov/LATEST/search-index?q="${encodeURIComponent(name)}"&forms=DEF+14A,DEF14A,10-K,8-K`,
      {
        headers: { Accept: "application/json", "User-Agent": "DeepTrace Research Platform research@example.com" },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (officerRes.ok) {
      const officerData = await officerRes.json();
      const officerHits = officerData.hits?.hits || [];
      for (const hit of officerHits.slice(0, 5)) {
        const s = hit._source || {};
        const entityName = s.entity_name || "";
        if (entityName && !companiesSet.has(entityName)) {
          companiesSet.add(entityName);
          filings.push({
            filingType: s.form_type || s.file_type || "Proxy/Annual",
            companyName: entityName,
            filingDate: s.period_of_report || s.file_date,
            description: "Mentioned in executive filing",
            url: `https://www.sec.gov${s.file_path || ""}`,
            role: "Officer/Director (mentioned)",
            source,
          });
        }
      }
    }

    return {
      filings: dedupeFilings(filings),
      companies: Array.from(companiesSet),
      roles: extractRoles(filings),
      source,
    };
  } catch (err) {
    console.error("SEC EDGAR error:", err);
    return { filings: [], companies: [], roles: [], source: { ...source, confidence: 0.1 } };
  }
}

function dedupeFilings(filings: SecFiling[]): SecFiling[] {
  const seen = new Set<string>();
  return filings.filter(f => {
    const key = `${f.companyName}-${f.filingType}-${f.filingDate}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractRoles(filings: SecFiling[]): string[] {
  const roles = new Set<string>();
  filings.forEach(f => { if (f.role) roles.add(f.role); });
  return Array.from(roles);
}
