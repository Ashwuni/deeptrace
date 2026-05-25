import type { Source } from "@/lib/types";
import { generateId } from "@/lib/utils";

export interface ArchiveSnapshot {
  url: string;
  timestamp: string;
  statusCode: number;
  mimeType: string;
  length: number;
  archivedUrl: string;
}

export interface ArchiveResult {
  target: string;
  totalSnapshots: number;
  firstSnapshot?: ArchiveSnapshot;
  lastSnapshot?: ArchiveSnapshot;
  snapshots: ArchiveSnapshot[];
  yearlyDistribution: Record<string, number>;
  source: Source;
}

export async function searchArchive(target: string, limit = 10): Promise<ArchiveResult> {
  const source: Source = {
    id: generateId(),
    provider: "Wayback Machine",
    url: `https://web.archive.org/web/*/${target}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.95,
    method: "api",
  };

  try {
    // CDX API — free, no key required
    const cdxUrl = new URL("https://web.archive.org/cdx/search/cdx");
    cdxUrl.searchParams.set("url", target);
    cdxUrl.searchParams.set("output", "json");
    cdxUrl.searchParams.set("limit", String(limit));
    cdxUrl.searchParams.set("fl", "timestamp,statuscode,mimetype,length,original");
    cdxUrl.searchParams.set("filter", "statuscode:200");
    cdxUrl.searchParams.set("collapse", "timestamp:8");

    const res = await fetch(cdxUrl.toString(), {
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) throw new Error(`Archive API error: ${res.status}`);

    const rows: string[][] = await res.json();
    if (!rows || rows.length === 0) return buildEmptyResult(target, source);

    // First row is header
    const [, ...data] = rows;

    const snapshots: ArchiveSnapshot[] = data.map((row) => ({
      timestamp: row[0],
      statusCode: parseInt(row[1]),
      mimeType: row[2],
      length: parseInt(row[3]),
      url: row[4],
      archivedUrl: `https://web.archive.org/web/${row[0]}/${row[4]}`,
    }));

    // Also get total count
    const countUrl = new URL("https://web.archive.org/cdx/search/cdx");
    countUrl.searchParams.set("url", target);
    countUrl.searchParams.set("output", "json");
    countUrl.searchParams.set("limit", "1");
    countUrl.searchParams.set("showNumPages", "true");

    let totalSnapshots = snapshots.length;
    try {
      const countRes = await fetch(countUrl.toString(), { signal: AbortSignal.timeout(5000) });
      if (countRes.ok) {
        const countData = await countRes.json();
        if (typeof countData === "number") totalSnapshots = countData;
        else if (Array.isArray(countData)) totalSnapshots = parseInt(countData[0]) || snapshots.length;
      }
    } catch {
      // ignore count error
    }

    // Build yearly distribution
    const yearlyDistribution: Record<string, number> = {};
    snapshots.forEach((s) => {
      const year = s.timestamp.substring(0, 4);
      yearlyDistribution[year] = (yearlyDistribution[year] || 0) + 1;
    });

    const sorted = [...snapshots].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    return {
      target,
      totalSnapshots,
      firstSnapshot: sorted[0],
      lastSnapshot: sorted[sorted.length - 1],
      snapshots,
      yearlyDistribution,
      source,
    };
  } catch (err) {
    console.error("Archive.org error:", err);
    return buildEmptyResult(target, source);
  }
}

export function archiveTimestampToDate(ts: string): string {
  // Format: YYYYMMDDHHmmss
  const year = ts.substring(0, 4);
  const month = ts.substring(4, 6);
  const day = ts.substring(6, 8);
  return `${year}-${month}-${day}`;
}

function buildEmptyResult(target: string, source: Source): ArchiveResult {
  return {
    target,
    totalSnapshots: 0,
    snapshots: [],
    yearlyDistribution: {},
    source: { ...source, confidence: 0.3 },
  };
}
