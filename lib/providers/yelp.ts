import { generateId } from "@/lib/utils";
import type { EvidenceSource } from "@/lib/types/dossier";

export interface YelpBusiness {
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip?: string;
  categories: string[];
  rating?: number;
  reviewCount?: number;
  url?: string;
  imageUrl?: string;
  isOpen?: boolean;
  source: EvidenceSource;
}

export interface YelpResult {
  found: boolean;
  business?: YelpBusiness;
  source: EvidenceSource;
}

// Yelp Fusion API — free tier, 5000 req/day
// Needs YELP_API_KEY (free registration at https://www.yelp.com/developers)
export async function lookupBusinessByPhone(phone: string): Promise<YelpResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "Yelp Business Directory",
    providerType: "free",
    url: "https://www.yelp.com",
    capturedAt: new Date().toISOString(),
    confidence: 0.93,
  };

  const apiKey = process.env.YELP_API_KEY;
  if (!apiKey) return { found: false, source };

  // Normalize phone to E.164 format
  const digits = phone.replace(/\D/g, "");
  const e164 = digits.startsWith("1") ? `+${digits}` : `+1${digits}`;

  try {
    const res = await fetch(
      `https://api.yelp.com/v3/businesses/search/phone?phone=${encodeURIComponent(e164)}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) return { found: false, source };

    const data = await res.json();
    const b = data.businesses?.[0];
    if (!b) return { found: false, source };

    const location = b.location || {};

    return {
      found: true,
      business: {
        name: b.name,
        phone: b.display_phone || phone,
        address: location.address1 || "",
        city: location.city || "",
        state: location.state || "",
        zip: location.zip_code,
        categories: (b.categories || []).map((c: Record<string, string>) => c.title),
        rating: b.rating,
        reviewCount: b.review_count,
        url: b.url,
        imageUrl: b.image_url,
        isOpen: !b.is_closed,
        source,
      },
      source,
    };
  } catch (err) {
    console.error("Yelp API error:", err);
    return { found: false, source };
  }
}

// Google Places phone lookup (needs GOOGLE_PLACES_API_KEY)
export async function lookupBusinessByPhoneGoogle(phone: string): Promise<YelpResult> {
  const source: EvidenceSource = {
    id: generateId(),
    provider: "Google Places",
    providerType: "paid",
    capturedAt: new Date().toISOString(),
    confidence: 0.95,
  };

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return { found: false, source };

  const digits = phone.replace(/\D/g, "");

  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${digits}&inputtype=phonenumber&fields=name,formatted_address,types,rating,user_ratings_total,place_id&key=${apiKey}`,
      { signal: AbortSignal.timeout(8000) }
    );

    if (!res.ok) return { found: false, source };
    const data = await res.json();
    const p = data.candidates?.[0];
    if (!p) return { found: false, source };

    return {
      found: true,
      business: {
        name: p.name,
        phone,
        address: p.formatted_address || "",
        city: "",
        state: "",
        categories: (p.types || []).slice(0, 3),
        rating: p.rating,
        reviewCount: p.user_ratings_total,
        source,
      },
      source,
    };
  } catch {
    return { found: false, source };
  }
}
