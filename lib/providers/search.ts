import { generateId } from "@/lib/utils";
import type { EvidenceSource } from "@/lib/types/dossier";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  score?: number;
  publishedDate?: string;
  source: EvidenceSource;
}

export interface PhoneSearchData {
  owner?: string;
  businessName?: string;
  address?: string;
  category?: string;
  spamReports?: number;
  isSpam?: boolean;
  spamType?: string;
  webResults: SearchResult[];
  directoryHits: DirectoryHit[];
  answer?: string;
}

export interface DirectoryHit {
  directory: string;
  name?: string;
  address?: string;
  category?: string;
  url: string;
  confidence: number;
}

// ── DuckDuckGo Instant Answer — completely free, no key ───────────
export async function ddgInstantAnswer(query: string): Promise<{
  heading?: string;
  abstract?: string;
  url?: string;
  answer?: string;
  entity?: string;
  relatedTopics: Array<{ text: string; url: string }>;
  source: EvidenceSource;
}> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "DuckDuckGo",
    providerType: "free",
    url: `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.75,
  };

  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      {
        headers: { "User-Agent": "DeepTrace Research Tool/1.0" },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return { relatedTopics: [], source };

    const d = await res.json();
    return {
      heading: d.Heading || undefined,
      abstract: d.AbstractText || undefined,
      url: d.AbstractURL || undefined,
      answer: d.Answer || undefined,
      entity: d.Entity || undefined,
      relatedTopics: (d.RelatedTopics || []).slice(0, 5).map((t: Record<string, string>) => ({
        text: t.Text,
        url: t.FirstURL,
      })).filter((t: { text: string }) => t.text),
      source,
    };
  } catch {
    return { relatedTopics: [], source };
  }
}

// ── Tavily Search — 1000 free/month, designed for AI agents ───────
// Sign up free: https://tavily.com
export async function tavilySearch(
  query: string,
  maxResults = 5,
  options: {
    depth?: "basic" | "advanced";
    includeDomains?: string[];
    excludeDomains?: string[];
  } = {}
): Promise<SearchResult[]> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return [];

  const src: EvidenceSource = {
    id: generateId(),
    provider: "Tavily Search",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.85,
  };

  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: options.depth ?? "advanced",
        max_results: maxResults,
        include_answer: true,
        ...(options.includeDomains?.length ? { include_domains: options.includeDomains } : {}),
        ...(options.excludeDomains?.length ? { exclude_domains: options.excludeDomains } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return [];
    const data = await res.json();

    return (data.results || []).map((r: Record<string, unknown>) => ({
      title: r.title as string,
      url: r.url as string,
      snippet: r.content as string,
      score: r.score as number,
      publishedDate: r.published_date as string,
      source: { ...src, url: r.url as string },
    }));
  } catch {
    return [];
  }
}

// Run multiple Tavily queries in parallel, deduplicate by URL
export async function tavilySearchMulti(
  queries: string[],
  maxResultsEach = 5
): Promise<SearchResult[]> {
  const results = await Promise.allSettled(
    queries.map(q => tavilySearch(q, maxResultsEach))
  );
  const seen = new Set<string>();
  const combined: SearchResult[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const item of r.value) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          combined.push(item);
        }
      }
    }
  }
  return combined;
}

// ── Brave Search — 2000 free/month ────────────────────────────────
// Sign up free: https://api.search.brave.com
export async function braveSearch(query: string, maxResults = 5): Promise<SearchResult[]> {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  if (!apiKey) return [];

  const src: EvidenceSource = {
    id: generateId(),
    provider: "Brave Search",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.82,
  };

  try {
    const res = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${maxResults}`,
      {
        headers: {
          "Accept": "application/json",
          "Accept-Encoding": "gzip",
          "X-Subscription-Token": apiKey,
        },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) return [];
    const data = await res.json();

    return (data.web?.results || []).map((r: Record<string, unknown>) => ({
      title: r.title as string,
      url: r.url as string,
      snippet: r.description as string,
      publishedDate: r.age as string,
      source: { ...src, url: r.url as string },
    }));
  } catch {
    return [];
  }
}

// ── Serper.dev — 2500 free queries ────────────────────────────────
// Sign up free: https://serper.dev
export async function serperSearch(query: string, maxResults = 5): Promise<SearchResult[]> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) return [];

  const src: EvidenceSource = {
    id: generateId(),
    provider: "Serper (Google)",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.9,
  };

  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q: query, num: maxResults }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return [];
    const data = await res.json();

    return (data.organic || []).map((r: Record<string, unknown>) => ({
      title: r.title as string,
      url: r.link as string,
      snippet: r.snippet as string,
      source: { ...src, url: r.link as string },
    }));
  } catch {
    return [];
  }
}

// ── Primary search function — tries all available APIs ───────────
export async function webSearch(query: string, maxResults = 5): Promise<SearchResult[]> {
  // Try APIs in priority order
  const results = await tavilySearch(query, maxResults);
  if (results.length > 0) return results;

  const braveResults = await braveSearch(query, maxResults);
  if (braveResults.length > 0) return braveResults;

  const serperResults = await serperSearch(query, maxResults);
  return serperResults;
}

// ── Deep phone number search ───────────────────────────────────────
// Searches the number in multiple formats and extracts owner/business info
export async function searchPhoneNumber(phone: string): Promise<PhoneSearchData> {
  const digits = phone.replace(/\D/g, "");
  const tenDigit = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
  const formatted = `(${tenDigit.slice(0, 3)}) ${tenDigit.slice(3, 6)}-${tenDigit.slice(6)}`;
  const dashed = `${tenDigit.slice(0, 3)}-${tenDigit.slice(3, 6)}-${tenDigit.slice(6)}`;
  const dotted = `${tenDigit.slice(0, 3)}.${tenDigit.slice(3, 6)}.${tenDigit.slice(6)}`;

  const data: PhoneSearchData = {
    webResults: [],
    directoryHits: [],
  };

  // Broad search — trust Tavily's relevance, don't over-filter
  // Exclude known high-noise domains: bulk government PDFs, legal databases, etc.
  const NOISE_DOMAINS = [
    "pacer.gov", "courtlistener.com", "congress.gov", "govinfo.gov",
    "regulations.gov", "federalregister.gov",
  ];

  const phoneQueries = [
    `"${formatted}"`,    // exact US format — highest signal
    `"${dashed}"`,       // dashed format
    dashed,              // unquoted — catches pages where Tavily finds semantic relevance
    `who called ${dashed} OR ${formatted} owner business`,
  ];

  // Run all lookups in parallel
  const [ddg, rawWebResults, spamCheck] = await Promise.allSettled([
    ddgInstantAnswer(formatted),
    tavilySearchMulti(phoneQueries, 6),
    checkPhoneReputation(tenDigit),
  ]);

  // Deduplicate and exclude pure noise (bulk PDFs with unrelated numbers)
  const seenUrls = new Set<string>();
  const filteredWebResults: SearchResult[] = [];
  if (rawWebResults.status === "fulfilled") {
    for (const r of rawWebResults.value) {
      if (seenUrls.has(r.url)) continue;
      seenUrls.add(r.url);
      // Skip known noise domains
      if (NOISE_DOMAINS.some(d => r.url.includes(d))) continue;
      // Skip bulk directory PDF dumps (large government business license files)
      if (r.url.endsWith(".pdf") && /business.tax|nbl|quarterly/i.test(r.url)) continue;
      filteredWebResults.push(r);
    }
  }

  // Wrap for compatibility
  const webResults: PromiseSettledResult<SearchResult[]> = {
    status: "fulfilled",
    value: filteredWebResults,
  };

  const ddgBusiness = { status: "fulfilled" as const, value: { relatedTopics: [] as Array<{text:string;url:string}>, source: { id: generateId(), provider: "DDG", providerType: "free" as const, capturedAt: new Date().toISOString(), confidence: 0.5 } } };
  void ddgBusiness;

  // Process DDG results
  if (ddg.status === "fulfilled" && ddg.value.heading) {
    data.answer = ddg.value.heading;
    if (!data.owner) data.owner = ddg.value.heading;
  }

  // Process web search results
  if (webResults.status === "fulfilled") {
    data.webResults = webResults.value;

    // Try to extract business/person name from results
    for (const result of webResults.value.slice(0, 5)) {
      const extracted = extractEntityFromResult(result, tenDigit);
      if (extracted.name && !data.businessName && !data.owner) {
        if (extracted.isLikelyBusiness) {
          data.businessName = extracted.name;
        } else {
          data.owner = extracted.name;
        }
        if (extracted.address) data.address = extracted.address;
        if (extracted.category) data.category = extracted.category;
      }
      // Check for directory hits
      if (isDirectoryURL(result.url)) {
        data.directoryHits.push({
          directory: getDomainLabel(result.url),
          name: extracted.name,
          address: extracted.address,
          category: extracted.category,
          url: result.url,
          confidence: 0.75,
        });
      }
    }
  }

  // Process spam check
  if (spamCheck.status === "fulfilled") {
    data.isSpam = spamCheck.value.isSpam;
    data.spamReports = spamCheck.value.reportCount;
    data.spamType = spamCheck.value.type;
  }

  return data;
}

// ── Spam / Reputation check — free via nomorobo + shouldianswer ──
async function checkPhoneReputation(tenDigitPhone: string): Promise<{
  isSpam: boolean;
  reportCount: number;
  type?: string;
  source: EvidenceSource;
}> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "Phone Reputation Database",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.8,
  };

  try {
    // NOMOROBO free API
    const res = await fetch(`https://lookup.nomorobo.com/${tenDigitPhone}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; research-bot/1.0)" },
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const data = await res.json();
      return {
        isSpam: data.response === 1,
        reportCount: data.score || 0,
        type: data.reason || data.callType,
        source,
      };
    }
  } catch { /* ignore */ }

  return { isSpam: false, reportCount: 0, source };
}

// ── OpenStreetMap Overpass API — free, no key ─────────────────────
// Searches OSM for businesses that have this phone number in their data
export async function searchOsmByPhone(phone: string): Promise<DirectoryHit[]> {
  const digits = phone.replace(/\D/g, "");
  const tenDigit = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
  const dashed = `${tenDigit.slice(0, 3)}-${tenDigit.slice(3, 6)}-${tenDigit.slice(6)}`;
  const dotted = `+1${tenDigit}`;

  // Try multiple phone formats in OSM — run in parallel, take first result
  const formats = [dashed, dotted, `(${tenDigit.slice(0, 3)}) ${tenDigit.slice(3, 6)}-${tenDigit.slice(6)}`];

  const fetchOsm = async (fmt: string): Promise<DirectoryHit[]> => {
    const escaped = fmt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const query = `[out:json][timeout:3];(node["phone"~"${escaped}"](around:50000,37.09,-95.71);way["phone"~"${escaped}"](around:50000,37.09,-95.71););out body;`;
    const res = await fetch(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(3500), headers: { "User-Agent": "DeepTrace Research/1.0" } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.elements || []).slice(0, 3)
      .filter((el: Record<string, unknown>) => (el.tags as Record<string, string>)?.name)
      .map((el: Record<string, unknown>) => {
        const tags = el.tags as Record<string, string>;
        return {
          directory: "OpenStreetMap",
          name: tags.name,
          address: [tags["addr:housenumber"], tags["addr:street"], tags["addr:city"], tags["addr:state"]].filter(Boolean).join(" "),
          category: tags.amenity || tags.shop || tags.office || tags.tourism,
          url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
          confidence: 0.88,
        };
      });
  };

  const results = await Promise.allSettled(formats.map(fetchOsm));
  const hits: DirectoryHit[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && r.value.length > 0) {
      hits.push(...r.value);
      break;
    }
  }
  return hits;
}

// ── Nominatim phone search ─────────────────────────────────────────
export async function nominatimPhoneSearch(phone: string): Promise<DirectoryHit[]> {
  const digits = phone.replace(/\D/g, "");
  const tenDigit = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
  const dashed = `${tenDigit.slice(0, 3)}-${tenDigit.slice(3, 6)}-${tenDigit.slice(6)}`;

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(dashed)}&format=json&addressdetails=1&limit=5`,
      { headers: { "User-Agent": "DeepTrace Research/1.0" }, signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return [];
    const results = await res.json();
    return results.slice(0, 3).map((r: Record<string, unknown>) => ({
      directory: "OpenStreetMap Nominatim",
      name: r.display_name as string,
      url: `https://nominatim.openstreetmap.org/details?osmid=${r.osm_id}&osmtype=${(r.osm_type as string)?.[0]?.toUpperCase()}`,
      confidence: 0.65,
    }));
  } catch {
    return [];
  }
}

// ── Helpers ────────────────────────────────────────────────────────

// Patterns that indicate a page is a list/search page rather than a specific entity
const LIST_PAGE_PATTERNS = [
  /^top\s*\d+/i, /^best\s+\d+/i, /^near\s+me/i, /\d+\s+best/i,
  /^search\s+results/i, /^find\s+a/i, /^directory/i,
];
const LIST_URL_PATTERNS = [/[?&](q|query|search|find)=/i, /\/(search|find|category|c|browse|results)\//i];
const NOISE_TITLES = /^(phone\s+number|reverse\s+lookup|who\s+called|caller|unknown|spam|scam|robocall)/i;

function extractEntityFromResult(result: SearchResult, _phone: string): {
  name?: string;
  address?: string;
  category?: string;
  isLikelyBusiness: boolean;
} {
  const text = `${result.title} ${result.snippet}`.toLowerCase();
  const title = result.title || "";
  const url = result.url || "";

  // Business indicators
  const businessKeywords = ["llc", "inc", "corp", "ltd", "company", "co.", "services", "clinic",
    "restaurant", "hotel", "store", "shop", "salon", "office", "center", "group", "associates",
    "medical", "dental", "law", "insurance", "agency", "consulting", "school", "church",
    "foundation", "hospital", "pharmacy", "auto", "repair", "biotech", "tech", "labs"];

  const isLikelyBusiness = businessKeywords.some(k => text.includes(k)) ||
    ["yelp.com","yellowpages","whitepages","bbb.org","google.com/maps","foursquare"].some(d => url.includes(d));

  // Skip list pages and noise titles
  if (LIST_PAGE_PATTERNS.some(p => p.test(title))) return { isLikelyBusiness, name: undefined, address: undefined };
  if (LIST_URL_PATTERNS.some(p => p.test(url))) return { isLikelyBusiness, name: undefined, address: undefined };
  if (NOISE_TITLES.test(title)) return { isLikelyBusiness, name: undefined, address: undefined };

  // Extract name from title using multiple strategies:
  // 1. "Page Title – Company Name" or "Page Title | Company Name" — take the LAST part (site/brand)
  // 2. "Company Name - City, ST | Directory" — take the FIRST part
  // 3. "Company Name" — use directly
  let name: string | undefined;

  const pipeParts = title.split(/\s*\|\s*/);
  const dashParts = title.split(/\s*[–—-]\s*/);
  const allParts = title.split(/\s*[|–—-]\s*/);

  // Directory pattern: "Business Name - City | Yelp" → first part
  const isDirectory = ["yelp.com","yellowpages","bbb.org","411.com","superpages","manta.com","foursquare"].some(d => url.includes(d));
  if (isDirectory) {
    name = dashParts[0]?.trim() || pipeParts[0]?.trim();
  }
  // Website pattern: "About us – Company" or "Contact – Company" → last meaningful part
  else if (allParts.length > 1) {
    // Last part is often the brand name
    const last = allParts[allParts.length - 1]?.trim();
    const first = allParts[0]?.trim();
    // Prefer the part that looks like a company name (shorter, title-case, no generic words)
    const isGenericPage = /^(about|contact|home|services|products|blog|news|team|join|sign|log|waitlist|search)/i;
    if (isGenericPage.test(first || "") && last && last.length > 2 && last.length < 60) {
      name = last;
    } else if (!isGenericPage.test(first || "") && first && first.length > 2 && first.length < 60) {
      name = first;
    } else {
      name = last || first;
    }
  } else {
    // No separator — use title directly if it's not a phone number itself
    name = title.replace(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "").trim();
  }

  // Strip location suffixes from directory titles: "Business Name in City, State ZIP"
  // e.g. "Russian Hill Chiropractic in San Francisco, CA 94109" → "Russian Hill Chiropractic"
  if (name) {
    name = name.replace(/\s+in\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?,\s*[A-Z]{2}(?:\s+\d{5})?$/i, "").trim();
    name = name.replace(/\s+at\s+\d+\s+\w+.*$/i, "").trim(); // "Business at 123 Main St" → "Business"
  }

  // Reject if name is too long (≥7 words = likely a sentence, not a name)
  if (name && name.split(/\s+/).length >= 7) name = undefined;
  // Reject short/empty names
  if (!name || name.length < 2) name = undefined;

  // Extract address from snippet
  const addressMatch = result.snippet?.match(/\d+\s+[A-Za-z]+\s+(?:St|Ave|Blvd|Dr|Rd|Ln|Way|Ct|Pl|Street|Avenue|Boulevard|Drive)[^,]*,\s*[A-Za-z\s]+,\s*[A-Z]{2}/i);
  const address = addressMatch?.[0];

  // Extract category
  let category: string | undefined;
  if (url.includes("yelp.com")) {
    const catMatch = result.snippet?.match(/Category:\s*([^.]+)/i) || result.snippet?.match(/in ([A-Za-z\s]+) · /i);
    category = catMatch?.[1]?.trim();
  }

  return { name: name?.substring(0, 100), address, category, isLikelyBusiness };
}

function isDirectoryURL(url: string): boolean {
  const dirs = ["yelp.com", "yellowpages.com", "whitepages.com", "411.com",
    "superpages.com", "bbb.org", "manta.com", "mapquest.com", "google.com/maps",
    "foursquare.com", "angi.com", "thumbtack.com", "houzz.com", "realtor.com",
    "spokeo.com", "intelius.com", "peoplefinders.com", "truepeoplesearch.com"];
  return dirs.some(d => url.includes(d));
}

function getDomainLabel(url: string): string {
  const labels: Record<string, string> = {
    "yelp.com": "Yelp", "yellowpages.com": "Yellow Pages", "whitepages.com": "White Pages",
    "411.com": "411", "superpages.com": "SuperPages", "bbb.org": "Better Business Bureau",
    "manta.com": "Manta", "google.com/maps": "Google Maps", "foursquare.com": "Foursquare",
    "angi.com": "Angi", "spokeo.com": "Spokeo", "truepeoplesearch.com": "TruePeopleSearch",
  };
  for (const [domain, label] of Object.entries(labels)) {
    if (url.includes(domain)) return label;
  }
  try { return new URL(url).hostname.replace("www.", ""); } catch { return url; }
}

// ── Extract the most likely phone owner/business from search results ──
// Scores candidates by source authority + phone number confirmation.
// Returns the highest-confidence match, or an empty object if nothing found.
export function extractPhoneOwnerFromResults(
  results: SearchResult[],
  tenDigitPhone: string
): { name?: string; address?: string; category?: string; confidence: number; source?: EvidenceSource } {
  // Source trust ranking — higher = more authoritative for phone ownership
  const DOMAIN_CONFIDENCE: Record<string, number> = {
    "yelp.com": 0.92,
    "yellowpages.com": 0.90,
    "whitepages.com": 0.88,
    "bbb.org": 0.88,
    "411.com": 0.85,
    "superpages.com": 0.84,
    "manta.com": 0.82,
    "google.com": 0.85,
    "chamberofcommerce.com": 0.83,
    "facebook.com": 0.80,
    "foursquare.com": 0.80,
    "angi.com": 0.78,
    "nextdoor.com": 0.75,
  };

  // Pre-compute phone variants for confirmation check
  const formatted = `(${tenDigitPhone.slice(0, 3)}) ${tenDigitPhone.slice(3, 6)}-${tenDigitPhone.slice(6)}`;
  const dashed = `${tenDigitPhone.slice(0, 3)}-${tenDigitPhone.slice(3, 6)}-${tenDigitPhone.slice(6)}`;
  const phoneVariants = [tenDigitPhone, formatted, dashed];

  let best: { name?: string; address?: string; category?: string; confidence: number; source?: EvidenceSource } = { confidence: 0 };

  for (const result of results) {
    const extracted = extractEntityFromResult(result, tenDigitPhone);
    if (!extracted.name) continue;

    // Base confidence from source domain
    let confidence = 0.60;
    let isDirectorySource = false;
    for (const [domain, conf] of Object.entries(DOMAIN_CONFIDENCE)) {
      if (result.url.includes(domain)) {
        confidence = conf;
        isDirectorySource = true;
        break;
      }
    }

    // Boost if the actual phone number appears verbatim in the snippet (high signal)
    const snippet = result.snippet || "";
    const phoneConfirmed = phoneVariants.some(v => snippet.includes(v) || result.title.includes(v));
    if (phoneConfirmed) {
      confidence = Math.min(0.97, confidence + 0.08);
    }

    // CRITICAL: if this is a directory source but the phone number isn't confirmed in the
    // snippet, it's almost certainly a false positive (Tavily matched partial number/area code).
    // Penalize it below the non-directory baseline so a confirmed non-directory result wins.
    if (isDirectorySource && !phoneConfirmed) {
      confidence = 0.50; // below the 0.60 baseline for generic web results
    }

    // Slight boost for business results (more commonly linked to phone numbers)
    if (extracted.isLikelyBusiness) {
      confidence = Math.min(0.97, confidence + 0.03);
    }

    if (confidence > best.confidence) {
      best = {
        name: extracted.name,
        address: extracted.address,
        category: extracted.category,
        confidence,
        source: result.source,
      };
    }
  }

  return best;
}
