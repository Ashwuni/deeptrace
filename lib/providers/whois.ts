import type { DomainInfo, Source } from "@/lib/types";
import { generateId } from "@/lib/utils";

export async function lookupWhois(domain: string): Promise<{ info: DomainInfo | null; source: Source }> {
  const cleanDomain = domain.replace(/^https?:\/\//, "").split("/")[0];

  const source: Source = {
    id: generateId(),
    provider: "WHOIS",
    url: `https://who.is/whois/${cleanDomain}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.92,
    method: "api",
  };

  try {
    // Use rdap.org (free, no key required)
    const rdapRes = await fetch(`https://rdap.org/domain/${cleanDomain}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });

    if (!rdapRes.ok) {
      return { info: buildFallbackDomainInfo(cleanDomain, source), source };
    }

    const data = await rdapRes.json();

    const registrant = data.entities?.find((e: { roles: string[] }) => e.roles?.includes("registrant"));
    const registrar = data.entities?.find((e: { roles: string[] }) => e.roles?.includes("registrar"));

    const registrationDate = data.events?.find((e: { eventAction: string }) => e.eventAction === "registration")?.eventDate;
    const expirationDate = data.events?.find((e: { eventAction: string }) => e.eventAction === "expiration")?.eventDate;
    const updatedDate = data.events?.find((e: { eventAction: string }) => e.eventAction === "last changed")?.eventDate;

    const nameservers = data.nameservers?.map((ns: { ldhName: string }) => ns.ldhName).filter(Boolean) || [];

    const registrantVcard = registrant?.vcardArray?.[1];
    const registrantName = registrantVcard?.find((v: [string]) => v[0] === "fn")?.[3];
    const registrantEmail = registrantVcard?.find((v: [string]) => v[0] === "email")?.[3];
    const registrantOrg = registrantVcard?.find((v: [string]) => v[0] === "org")?.[3];

    const info: DomainInfo = {
      domain: cleanDomain,
      registrar: registrar?.vcardArray?.[1]?.find((v: [string]) => v[0] === "fn")?.[3] || data.port43,
      registrationDate,
      expirationDate,
      updatedDate,
      nameservers,
      registrant: {
        name: registrantName,
        email: registrantEmail,
        org: typeof registrantOrg === "string" ? registrantOrg : registrantOrg?.[0],
        country: data.handle?.includes(".") ? undefined : undefined,
      },
      confidence: 0.92,
      source,
    };

    // Also fetch DNS info
    try {
      const dnsRes = await fetch(`https://dns.google/resolve?name=${cleanDomain}&type=A`);
      if (dnsRes.ok) {
        const dnsData = await dnsRes.json();
        const ip = dnsData.Answer?.[0]?.data;
        if (ip) {
          info.hosting = { ip };
        }
      }
    } catch {
      // DNS lookup optional
    }

    return { info, source };
  } catch (err) {
    console.error("WHOIS error:", err);
    return { info: buildFallbackDomainInfo(cleanDomain, source), source: { ...source, confidence: 0.5 } };
  }
}

function buildFallbackDomainInfo(domain: string, source: Source): DomainInfo {
  return {
    domain,
    confidence: 0.3,
    source: { ...source, confidence: 0.3, method: "ai_inferred" },
  };
}

export async function lookupDns(domain: string): Promise<{ records: Record<string, unknown[]>; source: Source }> {
  const source: Source = {
    id: generateId(),
    provider: "DNS",
    capturedAt: new Date().toISOString(),
    confidence: 0.99,
    method: "api",
  };

  const types = ["A", "MX", "TXT", "NS", "CNAME"];
  const records: Record<string, unknown[]> = {};

  await Promise.allSettled(
    types.map(async (type) => {
      try {
        const res = await fetch(`https://dns.google/resolve?name=${domain}&type=${type}`);
        if (res.ok) {
          const data = await res.json();
          if (data.Answer) records[type] = data.Answer;
        }
      } catch {
        // ignore individual failures
      }
    })
  );

  return { records, source };
}
