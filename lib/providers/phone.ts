import { generateId } from "@/lib/utils";
import type { PhoneRecord, EvidenceSource } from "@/lib/types/dossier";

export interface PhoneLookupResult {
  phone: PhoneRecord;
  ownerName?: string;
  ownerNames?: string[];
  addresses?: string[];
  isValid: boolean;
  source: EvidenceSource;
}

// Format a US phone number consistently
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const d = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  return raw;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
}

// Abstract API — free tier (250/month), returns carrier + line type
export async function validatePhone(phone: string): Promise<PhoneLookupResult> {
  const normalized = normalizePhone(phone);
  const formatted = formatPhone(phone);

  const source: EvidenceSource = {
    id: generateId(),
    provider: "Abstract Phone Validation API",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.95,
  };

  const apiKey = process.env.ABSTRACT_PHONE_API_KEY;

  if (!apiKey) {
    // Fallback: determine line type from number prefix heuristics
    return buildBasicPhoneRecord(normalized, formatted, source);
  }

  try {
    const res = await fetch(
      `https://phonevalidation.abstractapi.com/v1/?api_key=${apiKey}&phone=1${normalized}`,
      { signal: AbortSignal.timeout(6000) }
    );

    if (!res.ok) return buildBasicPhoneRecord(normalized, formatted, source);

    const data = await res.json();

    const phoneRecord: PhoneRecord = {
      number: normalized,
      formatted,
      type: mapLineType(data.type),
      carrier: data.carrier?.name,
      lineType: data.type,
      isPrimary: true,
      isActive: data.valid,
      sources: [source],
    };

    return {
      phone: phoneRecord,
      isValid: data.valid === true,
      source,
    };
  } catch (err) {
    console.error("Phone validation error:", err);
    return buildBasicPhoneRecord(normalized, formatted, source);
  }
}

// IPQS — free 200/day, sometimes returns carrier + fraud score + name
// Sign up free: https://www.ipqualityscore.com/create-account
export async function ipqsPhoneLookup(phone: string): Promise<{
  carrier?: string;
  lineType?: string;
  fraudScore?: number;
  recentAbuse?: boolean;
  name?: string;
  valid: boolean;
  source: EvidenceSource;
} | null> {
  const apiKey = process.env.IPQS_API_KEY;
  if (!apiKey) return null;

  const digits = normalizePhone(phone);
  const source: EvidenceSource = {
    id: generateId(),
    provider: "IPQualityScore",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.88,
  };

  try {
    const res = await fetch(
      `https://www.ipqualityscore.com/api/json/phone/${apiKey}/+1${digits}?strictness=1`,
      { signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return null;
    const d = await res.json();
    if (!d.success) return null;

    return {
      carrier: d.carrier,
      lineType: d.line_type,
      fraudScore: d.fraud_score,
      recentAbuse: d.recent_abuse,
      name: d.name !== "N/A" ? d.name : undefined,
      valid: d.valid === true,
      source,
    };
  } catch {
    return null;
  }
}

// Whitepages Pro reverse phone lookup (premium — requires API key)
export async function reverseLookupPhone(phone: string): Promise<PhoneLookupResult | null> {
  const apiKey = process.env.WHITEPAGES_API_KEY;
  if (!apiKey) return null;

  const normalized = normalizePhone(phone);
  const source: EvidenceSource = {
    id: generateId(),
    provider: "Whitepages Pro",
    providerType: "paid",
    capturedAt: new Date().toISOString(),
    confidence: 0.91,
  };

  try {
    const res = await fetch(
      `https://proapi.whitepages.com/3.3/phone?phone=${normalized}&api_key=${apiKey}`,
      { signal: AbortSignal.timeout(10000) }
    );

    if (!res.ok) return null;
    const data = await res.json();

    const person = data.results?.[0];
    if (!person) return null;

    const phoneRecord: PhoneRecord = {
      number: normalized,
      formatted: formatPhone(phone),
      type: mapLineType(data.phones?.[0]?.line_type),
      carrier: data.phones?.[0]?.carrier,
      lineType: data.phones?.[0]?.line_type,
      isPrimary: true,
      sources: [source],
    };

    return {
      phone: phoneRecord,
      ownerName: [person.name?.first, person.name?.middle, person.name?.last].filter(Boolean).join(" "),
      addresses: person.addresses?.map((a: Record<string, string>) =>
        [a.street_line_1, a.city, a.state_code, a.postal_code].filter(Boolean).join(", ")
      ) || [],
      isValid: true,
      source,
    };
  } catch (err) {
    console.error("Whitepages error:", err);
    return null;
  }
}

// NumVerify fallback (free tier, 250/month)
export async function numVerifyLookup(phone: string): Promise<Partial<PhoneLookupResult> | null> {
  const apiKey = process.env.NUMVERIFY_API_KEY;
  if (!apiKey) return null;

  const normalized = normalizePhone(phone);
  const source: EvidenceSource = {
    id: generateId(),
    provider: "NumVerify",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.85,
  };

  try {
    const res = await fetch(
      `http://apilayer.net/api/validate?access_key=${apiKey}&number=1${normalized}&country_code=US`,
      { signal: AbortSignal.timeout(6000) }
    );

    if (!res.ok) return null;
    const data = await res.json();

    if (!data.valid) return null;

    return {
      phone: {
        number: normalized,
        formatted: formatPhone(phone),
        type: mapLineType(data.line_type),
        carrier: data.carrier,
        lineType: data.line_type,
        isPrimary: true,
        sources: [source],
      },
      isValid: data.valid,
      source,
    };
  } catch {
    return null;
  }
}

function buildBasicPhoneRecord(normalized: string, formatted: string, source: EvidenceSource): PhoneLookupResult {
  const area = normalized.slice(0, 3);
  // Basic heuristics from area code
  return {
    phone: {
      number: normalized,
      formatted,
      type: "unknown",
      isPrimary: true,
      sources: [{ ...source, confidence: 0.5, provider: "Format Analysis" }],
    },
    isValid: normalized.length === 10,
    source: { ...source, confidence: 0.5 },
  };
}

function mapLineType(type?: string): PhoneRecord["type"] {
  if (!type) return "unknown";
  const t = type.toLowerCase();
  if (t.includes("mobile") || t.includes("cell")) return "mobile";
  if (t.includes("land") || t.includes("fixed")) return "landline";
  if (t.includes("voip") || t.includes("virtual")) return "voip";
  return "unknown";
}
