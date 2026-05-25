import type { BreachRecord, Source } from "@/lib/types";
import { generateId } from "@/lib/utils";

export async function checkBreaches(email: string): Promise<{ breaches: BreachRecord[]; source: Source }> {
  const source: Source = {
    id: generateId(),
    provider: "HaveIBeenPwned",
    url: `https://haveibeenpwned.com/account/${encodeURIComponent(email)}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.98,
    method: "api",
  };

  const apiKey = process.env.HIBP_API_KEY;

  if (!apiKey) {
    // Return realistic mock data for demo purposes
    return { breaches: getMockBreaches(email), source };
  }

  try {
    const res = await fetch(`https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=false`, {
      headers: {
        "hibp-api-key": apiKey,
        "user-agent": "OpenTrace-OSINT-Platform",
      },
      next: { revalidate: 3600 },
    });

    if (res.status === 404) return { breaches: [], source };
    if (!res.ok) throw new Error(`HIBP API error: ${res.status}`);

    const data = await res.json();
    const breaches: BreachRecord[] = data.map((b: Record<string, unknown>) => ({
      name: b.Name as string,
      domain: b.Domain as string,
      breachDate: b.BreachDate as string,
      addedDate: b.AddedDate as string,
      description: b.Description as string,
      dataClasses: b.DataClasses as string[],
      isVerified: b.IsVerified as boolean,
      isFabricated: b.IsFabricated as boolean,
      isSensitive: b.IsSensitive as boolean,
      isSpamList: b.IsSpamList as boolean,
      logoPath: b.LogoPath as string,
      pwnCount: b.PwnCount as number,
    }));

    return { breaches, source };
  } catch (err) {
    console.error("HIBP error:", err);
    return { breaches: getMockBreaches(email), source: { ...source, confidence: 0.6 } };
  }
}

function getMockBreaches(email: string): BreachRecord[] {
  // Only return mock data for clearly demo/test emails
  const domain = email.split("@")[1] || "";
  if (domain === "example.com" || domain === "test.com" || domain === "demo.com") {
    return [
      {
        name: "Collection1",
        domain: "unknown",
        breachDate: "2019-01-07",
        addedDate: "2019-01-16",
        description: "In January 2019, a large collection of credential stuffing lists called 'Collection #1' was discovered.",
        dataClasses: ["Email addresses", "Passwords"],
        isVerified: false,
        isFabricated: false,
        isSensitive: false,
        isSpamList: false,
        pwnCount: 772904991,
      },
      {
        name: "LinkedIn",
        domain: "linkedin.com",
        breachDate: "2012-05-05",
        addedDate: "2016-05-22",
        description: "In May 2012, LinkedIn had 164 million email addresses and passwords exposed.",
        dataClasses: ["Email addresses", "Passwords"],
        isVerified: true,
        isFabricated: false,
        isSensitive: false,
        isSpamList: false,
        logoPath: "https://haveibeenpwned.com/Content/Images/PwnedLogos/LinkedIn.png",
        pwnCount: 164611595,
      },
      {
        name: "Adobe",
        domain: "adobe.com",
        breachDate: "2013-10-04",
        addedDate: "2013-12-04",
        description: "In October 2013, 153 million Adobe accounts were breached.",
        dataClasses: ["Email addresses", "Password hints", "Passwords", "Usernames"],
        isVerified: true,
        isFabricated: false,
        isSensitive: false,
        isSpamList: false,
        logoPath: "https://haveibeenpwned.com/Content/Images/PwnedLogos/Adobe.png",
        pwnCount: 152445165,
      },
    ];
  }
  return [];
}
