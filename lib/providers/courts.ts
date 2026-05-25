import { generateId } from "@/lib/utils";
import type { CourtCase, EvidenceSource } from "@/lib/types/dossier";

interface CourtListenerResult {
  cases: CourtCase[];
  total: number;
  source: EvidenceSource;
}

export async function searchCourtListener(name: string): Promise<CourtListenerResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "CourtListener",
    providerType: "free",
    url: `https://www.courtlistener.com/?q=${encodeURIComponent(name)}&type=r`,
    capturedAt: new Date().toISOString(),
    confidence: 0.88,
  };

  try {
    // Search for dockets (civil and criminal cases) — no auth needed for basic search
    const params = new URLSearchParams({
      q: `"${name}"`,
      type: "r",
      order_by: "score desc",
      stat_Precedential: "on",
      stat_Unpublished: "on",
    });

    const res = await fetch(`https://www.courtlistener.com/api/rest/v3/search/?${params}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "DeepTrace-Research-Platform/1.0",
      },
      signal: AbortSignal.timeout(10000),
    });

    // Also search dockets
    const docketParams = new URLSearchParams({ q: name, type: "d" });
    const docketRes = await fetch(`https://www.courtlistener.com/api/rest/v3/search/?${docketParams}`, {
      headers: { Accept: "application/json", "User-Agent": "DeepTrace-Research-Platform/1.0" },
      signal: AbortSignal.timeout(10000),
    });

    const cases: CourtCase[] = [];

    if (docketRes.ok) {
      const docketData = await docketRes.json();
      const dockets = docketData.results || [];

      for (const d of dockets.slice(0, 10)) {
        cases.push({
          id: generateId(),
          caseNumber: d.docket_number || d.id,
          court: d.court || d.court_id || "Federal Court",
          courtType: "federal",
          caseType: d.nature_of_suit || d.cause,
          nature: d.nature_of_suit,
          filingDate: d.date_filed,
          closedDate: d.date_terminated,
          status: d.date_terminated ? "closed" : "open",
          parties: parseDocketParties(d, name),
          description: d.case_name,
          url: `https://www.courtlistener.com${d.absolute_url || ""}`,
          source,
          isCriminal: isCriminalCase(d.nature_of_suit),
          severity: getSeverity(d.nature_of_suit),
        });
      }
    }

    return { cases, total: cases.length, source };
  } catch (err) {
    console.error("CourtListener error:", err);
    return { cases: [], total: 0, source: { ...source, confidence: 0.1 } };
  }
}

function parseDocketParties(docket: Record<string, unknown>, searchName: string): Array<{ name: string; role: "plaintiff" | "defendant" | "petitioner" | "respondent" | "other" }> {
  const parties: Array<{ name: string; role: "plaintiff" | "defendant" | "petitioner" | "respondent" | "other" }> = [];
  const caseName = (docket.case_name as string) || "";
  if (caseName.includes(" v. ") || caseName.includes(" v ")) {
    const [plaintiff, defendant] = caseName.split(/ v\.? /);
    parties.push({ name: plaintiff?.trim() || "Unknown", role: "plaintiff" });
    parties.push({ name: defendant?.trim() || "Unknown", role: "defendant" });
  }
  return parties;
}

function isCriminalCase(natureOfSuit?: string): boolean {
  if (!natureOfSuit) return false;
  const criminal = ["criminal", "drug", "fraud", "theft", "assault", "robbery", "murder", "dui", "dwi"];
  return criminal.some(k => natureOfSuit.toLowerCase().includes(k));
}

function getSeverity(natureOfSuit?: string): CourtCase["severity"] {
  if (!natureOfSuit) return "unknown";
  const ns = natureOfSuit.toLowerCase();
  if (ns.includes("felony") || ns.includes("murder") || ns.includes("robbery") || ns.includes("rape")) return "felony";
  if (ns.includes("misdemeanor") || ns.includes("dui") || ns.includes("assault")) return "misdemeanor";
  if (ns.includes("civil") || ns.includes("contract") || ns.includes("tort")) return "civil";
  return "unknown";
}

// PACER bankruptcy check (federal, free via CourtListener)
export async function searchBankruptcyRecords(name: string): Promise<{ hasBankruptcy: boolean; cases: CourtCase[]; source: EvidenceSource }> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "PACER / CourtListener",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.85,
  };

  try {
    const params = new URLSearchParams({ q: `"${name}"`, type: "d", nature_of_suit: "Bankruptcy" });
    const res = await fetch(`https://www.courtlistener.com/api/rest/v3/search/?${params}`, {
      headers: { Accept: "application/json", "User-Agent": "DeepTrace-Research-Platform/1.0" },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return { hasBankruptcy: false, cases: [], source };

    const data = await res.json();
    const results = data.results || [];
    const cases: CourtCase[] = results.slice(0, 3).map((d: Record<string, unknown>) => ({
      id: generateId(),
      caseNumber: d.docket_number as string || "",
      court: d.court as string || "Bankruptcy Court",
      courtType: "bankruptcy" as const,
      caseType: "Bankruptcy",
      filingDate: d.date_filed as string,
      status: d.date_terminated ? "closed" : "open",
      description: d.case_name as string,
      url: `https://www.courtlistener.com${(d.absolute_url as string) || ""}`,
      source,
      isCriminal: false,
    }));

    return { hasBankruptcy: cases.length > 0, cases, source };
  } catch (err) {
    console.error("Bankruptcy search error:", err);
    return { hasBankruptcy: false, cases: [], source };
  }
}
