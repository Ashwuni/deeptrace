import { generateId } from "@/lib/utils";
import type { AddressRecord, EvidenceSource } from "@/lib/types/dossier";

export interface GeoResult {
  formatted: string;
  lat?: number;
  lng?: number;
  city?: string;
  state?: string;
  zip?: string;
  county?: string;
  country?: string;
  source: EvidenceSource;
}

// Nominatim (OpenStreetMap) — completely free, no key
export async function geocodeAddress(address: string): Promise<GeoResult | null> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "OpenStreetMap Nominatim",
    providerType: "free",
    capturedAt: new Date().toISOString(),
    confidence: 0.82,
  };

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&addressdetails=1&limit=1&countrycodes=us`,
      {
        headers: { "User-Agent": "DeepTrace-Research-Platform/1.0 (research tool)" },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) return null;

    const results = await res.json();
    if (!results?.length) return null;

    const r = results[0];
    const addr = r.address || {};

    return {
      formatted: r.display_name,
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      city: addr.city || addr.town || addr.village || addr.municipality,
      state: addr.state,
      zip: addr.postcode,
      county: addr.county,
      country: addr.country_code?.toUpperCase(),
      source,
    };
  } catch (err) {
    console.error("Geocoding error:", err);
    return null;
  }
}

// USPS address standardization (free, needs registration)
export async function standardizeAddress(address: string): Promise<string> {
  // Without USPS key, do basic normalization
  return address
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\bSt\b\.?/i, "Street")
    .replace(/\bAve\b\.?/i, "Avenue")
    .replace(/\bBlvd\b\.?/i, "Boulevard");
}

export function parseAddressComponents(raw: string): Partial<AddressRecord> {
  // Simple regex-based address parser
  const zipMatch = raw.match(/\b(\d{5})(?:-\d{4})?\b/);
  const stateMatch = raw.match(/\b([A-Z]{2})\b(?:\s*\d{5})?/);

  return {
    fullAddress: raw.trim(),
    zip: zipMatch?.[1],
    state: stateMatch?.[1],
  };
}
