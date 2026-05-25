import type Anthropic from "@anthropic-ai/sdk";
import { validatePhone, reverseLookupPhone, formatPhone, normalizePhone } from "@/lib/providers/phone";
import { searchCourtListener, searchBankruptcyRecords } from "@/lib/providers/courts";
import { checkSexOffenderRegistry } from "@/lib/providers/nsopw";
import { checkWantedPersonRegistries } from "@/lib/providers/wanted";
import { geocodeAddress } from "@/lib/providers/geocoding";
import { lookupWhois } from "@/lib/providers/whois";
import { searchArchive } from "@/lib/providers/archive";
import { checkBreaches } from "@/lib/providers/hibp";
import { searchCompanies } from "@/lib/providers/opencorporates";
import { searchWikidata } from "@/lib/providers/wikidata";
import { searchSecEdgar } from "@/lib/providers/sec";
import { searchFecDonations } from "@/lib/providers/fec";
import { checkGitHub, searchGitHubByEmail, checkGravatar, checkPlatformPresence, searchNPIRegistry, generateUsernameVariants } from "@/lib/providers/social";
import { searchFederalSpending } from "@/lib/providers/usaspending";
import { generateId } from "@/lib/utils";
import type { EvidenceSource } from "@/lib/types/dossier";

// ── Tool Definitions (what Claude sees) ───────────────────────────
export const INVESTIGATION_TOOLS: Anthropic.Tool[] = [
  {
    name: "phone_carrier_lookup",
    description: "Validate a US phone number and get carrier, line type (mobile/landline/VoIP), and formatting. Call this FIRST for any phone number input.",
    input_schema: {
      type: "object",
      properties: {
        phone: { type: "string", description: "Phone number in any format, e.g. (555) 867-5309 or 5558675309" },
      },
      required: ["phone"],
    },
  },
  {
    name: "phone_reverse_lookup",
    description: "Reverse lookup a US phone number to get the owner's name, current address, and associated information. Requires WHITEPAGES_API_KEY to return owner name; otherwise returns carrier info.",
    input_schema: {
      type: "object",
      properties: {
        phone: { type: "string", description: "Phone number to reverse lookup" },
      },
      required: ["phone"],
    },
  },
  {
    name: "address_geocode",
    description: "Validate and geocode a US address. Returns standardized address components (street, city, state, zip, county).",
    input_schema: {
      type: "object",
      properties: {
        address: { type: "string", description: "Full US address to look up" },
      },
      required: ["address"],
    },
  },
  {
    name: "court_records_search",
    description: "Search federal court records (CourtListener/PACER) for civil and criminal cases involving a person. Returns case numbers, courts, filing dates, and status.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Full name of person to search" },
        state: { type: "string", description: "Optional: limit to cases in specific state" },
      },
      required: ["name"],
    },
  },
  {
    name: "bankruptcy_search",
    description: "Search for federal bankruptcy filings for a person.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Full name of person to search" },
      },
      required: ["name"],
    },
  },
  {
    name: "sex_offender_check",
    description: "Check the National Sex Offender Public Registry (NSOPW) — a federal DOJ database — for a person's name. Always run this check.",
    input_schema: {
      type: "object",
      properties: {
        first_name: { type: "string", description: "First name" },
        last_name: { type: "string", description: "Last name" },
        state: { type: "string", description: "Optional: 2-letter state code to narrow search" },
      },
      required: ["first_name", "last_name"],
    },
  },
  {
    name: "wanted_check",
    description: "Check FBI Most Wanted and US Marshals 15 Most Wanted registries for a person. Run this for any name search — catches fugitives, kidnapping suspects, murder suspects, and other federal wanted persons. Free, no API key required.",
    input_schema: {
      type: "object",
      properties: {
        first_name: { type: "string", description: "First name" },
        last_name: { type: "string", description: "Last name" },
      },
      required: ["first_name", "last_name"],
    },
  },
  {
    name: "business_records_search",
    description: "Search for business registrations, company affiliations, and corporate filings for a person or company name.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Person name or company name to search" },
      },
      required: ["query"],
    },
  },
  {
    name: "domain_intelligence",
    description: "Get WHOIS registration data and DNS records for a domain. Useful if you find a domain associated with the subject.",
    input_schema: {
      type: "object",
      properties: {
        domain: { type: "string", description: "Domain name, e.g. example.com" },
      },
      required: ["domain"],
    },
  },
  {
    name: "breach_check",
    description: "Check if an email address has been exposed in known data breaches (HaveIBeenPwned database).",
    input_schema: {
      type: "object",
      properties: {
        email: { type: "string", description: "Email address to check" },
      },
      required: ["email"],
    },
  },
  {
    name: "web_archive_search",
    description: "Search Internet Archive (Wayback Machine) for archived web presence of a domain, URL, or username. Shows history of web activity.",
    input_schema: {
      type: "object",
      properties: {
        target: { type: "string", description: "Domain, URL, or username to search for (e.g. john-smith.com or twitter.com/johnsmith)" },
      },
      required: ["target"],
    },
  },
  {
    name: "public_records_search",
    description: "Search Wikidata and public knowledge graphs for a person or organization. Most useful for public figures, companies, or institutions.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Person or entity name" },
      },
      required: ["query"],
    },
  },
  {
    name: "sec_edgar_search",
    description: "Search SEC EDGAR for any financial filings, proxy statements, or annual reports mentioning this person. Reveals if they are a public company officer, director, or beneficial owner.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Full name to search" },
      },
      required: ["name"],
    },
  },
  {
    name: "fec_donation_search",
    description: "Search FEC (Federal Election Commission) database for political campaign donations. Reveals political activity, employer, occupation, and city/state.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Full name of donor to search" },
      },
      required: ["name"],
    },
  },
  {
    name: "social_media_scan",
    description: "Check presence on 20+ social media and professional platforms using username variants derived from the person's name or email. Returns which platforms have matching usernames.",
    input_schema: {
      type: "object",
      properties: {
        name_or_email: { type: "string", description: "Person's full name or email address to generate username variants from" },
      },
      required: ["name_or_email"],
    },
  },
  {
    name: "github_lookup",
    description: "Search GitHub for a user by email or username. Returns profile, public repos, location, employer, bio, and linked social accounts.",
    input_schema: {
      type: "object",
      properties: {
        email_or_username: { type: "string", description: "Email address or GitHub username to look up" },
      },
      required: ["email_or_username"],
    },
  },
  {
    name: "gravatar_lookup",
    description: "Look up a Gravatar profile by email address. Returns avatar image, display name, and linked accounts.",
    input_schema: {
      type: "object",
      properties: {
        email: { type: "string", description: "Email address to look up" },
      },
      required: ["email"],
    },
  },
  {
    name: "npi_registry_lookup",
    description: "Search the National Provider Identifier (NPI) Registry — the federal database of all licensed healthcare providers in the US. Returns specialty, credentials, practice address, and phone.",
    input_schema: {
      type: "object",
      properties: {
        first_name: { type: "string" },
        last_name: { type: "string" },
        state: { type: "string", description: "Optional 2-letter state code" },
      },
      required: ["first_name", "last_name"],
    },
  },
  {
    name: "federal_spending_search",
    description: "Search USASpending.gov for federal contracts and grants awarded to a person or company. Reveals if they do business with the federal government.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Person or company name to search" },
      },
      required: ["name"],
    },
  },
  {
    name: "finalize_dossier",
    description: "Call this when you have completed ALL investigation phases. Provide the complete structured findings. This ends the investigation.",
    input_schema: {
      type: "object",
      properties: {
        identity: {
          type: "object",
          description: "Subject identity",
          properties: {
            full_name: { type: "string" },
            first_name: { type: "string" },
            last_name: { type: "string" },
            aliases: { type: "array", items: { type: "string" } },
            age: { type: "number" },
            age_range_min: { type: "number" },
            age_range_max: { type: "number" },
            gender: { type: "string" },
            confidence_score: { type: "number", description: "0-1 confidence this is the right person" },
          },
        },
        phones: {
          type: "array",
          description: "All phone numbers found",
          items: {
            type: "object",
            properties: {
              number: { type: "string" },
              type: { type: "string" },
              carrier: { type: "string" },
              is_primary: { type: "boolean" },
            },
          },
        },
        emails: {
          type: "array",
          description: "All email addresses found",
          items: { type: "object", properties: { address: { type: "string" }, breach_count: { type: "number" } } },
        },
        addresses: {
          type: "array",
          description: "All addresses found",
          items: {
            type: "object",
            properties: {
              full_address: { type: "string" },
              city: { type: "string" },
              state: { type: "string" },
              zip: { type: "string" },
              is_current: { type: "boolean" },
              date_from: { type: "string" },
              date_to: { type: "string" },
              owner_of_record: { type: "string" },
            },
          },
        },
        court_cases: {
          type: "array",
          items: {
            type: "object",
            properties: {
              case_number: { type: "string" },
              court: { type: "string" },
              court_type: { type: "string" },
              case_type: { type: "string" },
              filing_date: { type: "string" },
              status: { type: "string" },
              description: { type: "string" },
              is_criminal: { type: "boolean" },
              url: { type: "string" },
            },
          },
        },
        sex_offender_status: {
          type: "object",
          properties: {
            is_registered: { type: "boolean" },
            registrations_count: { type: "number" },
          },
        },
        bankruptcy: {
          type: "object",
          properties: {
            has_bankruptcy: { type: "boolean" },
            filing_date: { type: "string" },
          },
        },
        businesses: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              role: { type: "string" },
              jurisdiction: { type: "string" },
              status: { type: "string" },
              incorporation_date: { type: "string" },
            },
          },
        },
        breach_exposures: {
          type: "array",
          items: {
            type: "object",
            properties: {
              breach_name: { type: "string" },
              breach_date: { type: "string" },
              data_types: { type: "array", items: { type: "string" } },
            },
          },
        },
        narrative_summary: {
          type: "string",
          description: "Professional intelligence brief: who this person is, key findings, risk level, what was found, what was NOT found",
        },
        key_findings: {
          type: "array",
          items: { type: "string" },
          description: "Top 5-8 most important findings",
        },
        risk_level: {
          type: "string",
          enum: ["CLEAR", "LOW", "MEDIUM", "HIGH", "CRITICAL"],
          description: "Overall risk assessment",
        },
        risk_score: { type: "number", description: "0-100 risk score" },
        sources_checked: { type: "array", items: { type: "string" } },
      },
      required: ["narrative_summary", "risk_level", "sources_checked"],
    },
  },
];

// ── Tool Executors ────────────────────────────────────────────────
type ToolInput = Record<string, string | number | boolean | undefined>;

export async function executeTool(name: string, input: ToolInput): Promise<unknown> {
  switch (name) {
    case "phone_carrier_lookup": {
      const result = await validatePhone(input.phone as string);
      return {
        valid: result.isValid,
        formatted: result.phone.formatted,
        carrier: result.phone.carrier || "Unknown",
        line_type: result.phone.type || "unknown",
        normalized: result.phone.number,
        note: !process.env.ABSTRACT_PHONE_API_KEY
          ? "Add ABSTRACT_PHONE_API_KEY for carrier data"
          : undefined,
      };
    }

    case "phone_reverse_lookup": {
      const paid = await reverseLookupPhone(input.phone as string);
      if (!paid) {
        return {
          owner_name: null,
          addresses: [],
          note: "Phone reverse lookup requires WHITEPAGES_API_KEY. Add to .env.local for owner name lookup.",
          available_data: "Carrier lookup available. For owner identity, configure WHITEPAGES_API_KEY or PIPL_API_KEY.",
        };
      }
      return {
        owner_name: paid.ownerName,
        addresses: paid.addresses || [],
        carrier: paid.phone.carrier,
        line_type: paid.phone.type,
      };
    }

    case "address_geocode": {
      const geo = await geocodeAddress(input.address as string);
      if (!geo) return { valid: false, address: input.address };
      return {
        valid: true,
        formatted: geo.formatted,
        city: geo.city,
        state: geo.state,
        zip: geo.zip,
        county: geo.county,
        lat: geo.lat,
        lng: geo.lng,
      };
    }

    case "court_records_search": {
      const results = await searchCourtListener(input.name as string);
      return {
        total_cases: results.total,
        cases: results.cases.map(c => ({
          case_number: c.caseNumber,
          court: c.court,
          type: c.courtType,
          nature: c.nature || c.caseType,
          filed: c.filingDate,
          status: c.status,
          is_criminal: c.isCriminal,
          parties: c.parties?.map(p => `${p.name} (${p.role})`).join(", "),
          url: c.url,
        })),
        note: results.total === 0 ? "No federal court records found" : undefined,
      };
    }

    case "bankruptcy_search": {
      const bk = await searchBankruptcyRecords(input.name as string);
      return {
        has_bankruptcy: bk.hasBankruptcy,
        count: bk.cases.length,
        cases: bk.cases.map(c => ({
          case_number: c.caseNumber,
          filed: c.filingDate,
          status: c.status,
          url: c.url,
        })),
      };
    }

    case "sex_offender_check": {
      const result = await checkSexOffenderRegistry(
        input.first_name as string,
        input.last_name as string,
        input.state as string | undefined
      );
      return {
        is_registered: result.isRegistered,
        count: result.records.length,
        records: result.records.map(r => ({
          name: r.name,
          state: r.state,
          offense: r.offenseDescription,
          registered: r.registrationDate,
          address: r.address,
        })),
        checked_at: result.checkedAt,
        source: "National Sex Offender Public Registry (NSOPW) — US DOJ",
      };
    }

    case "wanted_check": {
      const result = await checkWantedPersonRegistries(
        input.first_name as string,
        input.last_name as string
      );
      return {
        is_wanted: result.isWanted,
        count: result.records.length,
        agencies_checked: result.agenciesChecked,
        records: result.records.map(r => ({
          name: r.name,
          agency: r.agency,
          charges: r.charges,
          caution: r.caution,
          reward: r.reward,
          url: r.url,
          aliases: r.aliases,
          status: r.status,
          photo_url: r.photoUrl,
          field_offices: r.fieldOffices,
          dates_of_birth: r.datesOfBirth,
          publication_date: r.publicationDate,
        })),
        checked_at: result.checkedAt,
        source: "FBI Most Wanted API + USMS 15 Most Wanted",
      };
    }

    case "business_records_search": {
      const [oc, wiki] = await Promise.allSettled([
        searchCompanies(input.query as string),
        searchWikidata(input.query as string),
      ]);

      const companies = oc.status === "fulfilled" ? oc.value.companies : [];
      const wikis = wiki.status === "fulfilled" ? wiki.value.entities : [];

      return {
        opencorporates_count: companies.length,
        companies: companies.slice(0, 5).map(c => ({
          name: c.name,
          jurisdiction: c.jurisdiction,
          status: c.status,
          incorporated: c.incorporationDate,
          registration_number: c.registrationNumber,
          url: c.opencorporatesUrl,
        })),
        public_records: wikis.slice(0, 3).map(e => ({
          name: e.label,
          description: e.description,
          aliases: e.aliases?.slice(0, 3),
          wikidata_id: e.id,
        })),
      };
    }

    case "domain_intelligence": {
      const [whois, dns] = await Promise.allSettled([
        lookupWhois(input.domain as string),
        import("@/lib/providers/whois").then(m => m.lookupDns(input.domain as string)),
      ]);

      const whoisResult = whois.status === "fulfilled" ? whois.value : null;
      const dnsResult = dns.status === "fulfilled" ? dns.value : null;

      return {
        domain: input.domain,
        registrar: whoisResult?.info?.registrar,
        registered: whoisResult?.info?.registrationDate,
        expires: whoisResult?.info?.expirationDate,
        registrant_name: whoisResult?.info?.registrant?.name,
        registrant_org: whoisResult?.info?.registrant?.org,
        registrant_email: whoisResult?.info?.registrant?.email,
        nameservers: whoisResult?.info?.nameservers,
        hosting_ip: whoisResult?.info?.hosting?.ip,
        dns_records: dnsResult?.records,
      };
    }

    case "breach_check": {
      const { breaches } = await checkBreaches(input.email as string);
      return {
        total_breaches: breaches.length,
        breaches: breaches.map(b => ({
          name: b.name,
          date: b.breachDate,
          data_types: b.dataClasses,
          accounts_affected: b.pwnCount,
          verified: b.isVerified,
        })),
        note: breaches.length === 0 ? "No breach exposure found for this email" : `Found in ${breaches.length} breaches`,
      };
    }

    case "web_archive_search": {
      const archive = await searchArchive(input.target as string, 10);
      return {
        total_snapshots: archive.totalSnapshots,
        first_seen: archive.firstSnapshot
          ? `${archive.firstSnapshot.timestamp.substring(0, 4)}-${archive.firstSnapshot.timestamp.substring(4, 6)}-${archive.firstSnapshot.timestamp.substring(6, 8)}`
          : null,
        last_seen: archive.lastSnapshot
          ? `${archive.lastSnapshot.timestamp.substring(0, 4)}-${archive.lastSnapshot.timestamp.substring(4, 6)}-${archive.lastSnapshot.timestamp.substring(6, 8)}`
          : null,
        yearly_activity: archive.yearlyDistribution,
        note: archive.totalSnapshots === 0 ? "No archived web presence found" : undefined,
      };
    }

    case "public_records_search": {
      const { entities } = await searchWikidata(input.query as string);
      return {
        matches: entities.slice(0, 3).map(e => ({
          name: e.label,
          description: e.description,
          aliases: e.aliases?.slice(0, 5),
          id: e.id,
          url: e.url,
          properties: e.properties,
        })),
      };
    }

    case "sec_edgar_search": {
      const sec = await searchSecEdgar(input.name as string);
      return {
        filing_count: sec.filings.length,
        companies_found: sec.companies,
        roles: sec.roles,
        filings: sec.filings.slice(0, 8).map(f => ({
          type: f.filingType,
          company: f.companyName,
          date: f.filingDate,
          role: f.role,
          url: f.url,
        })),
        note: sec.filings.length === 0 ? "No SEC filings found" : `Found in ${sec.filings.length} SEC filing(s)`,
      };
    }

    case "fec_donation_search": {
      const fec = await searchFecDonations(input.name as string);
      return {
        total_donations: fec.donations.length,
        total_amount: fec.totalAmount,
        candidates: fec.candidates.slice(0, 5),
        parties: fec.parties,
        donations: fec.donations.slice(0, 10).map(d => ({
          committee: d.committee,
          amount: d.amount,
          date: d.date,
          employer: d.employer,
          occupation: d.occupation,
          location: [d.city, d.state].filter(Boolean).join(", "),
        })),
        note: fec.donations.length === 0 ? "No FEC political donations found" : `Found ${fec.donations.length} donation(s) totaling $${fec.totalAmount.toLocaleString()}`,
      };
    }

    case "social_media_scan": {
      const input_str = input.name_or_email as string;
      const variants = generateUsernameVariants(input_str);
      const presence = await checkPlatformPresence(variants, 20);
      const found = presence.filter(p => p.status === "found");
      return {
        username_variants_checked: variants,
        platforms_checked: presence.length,
        found_on: found.map(p => ({ platform: p.platform, url: p.url, username: p.username, category: p.category })),
        found_count: found.length,
        note: found.length === 0 ? "No social media presence found for these username variants" : `Found on ${found.length} platform(s)`,
      };
    }

    case "github_lookup": {
      const q = (input.email_or_username as string).trim();
      const isEmail = q.includes("@");
      let result;
      if (isEmail) {
        result = await searchGitHubByEmail(q);
      } else {
        const gr = await checkGitHub(q);
        result = { found: gr.found, username: q, profile: gr.profile };
      }
      if (!result.found) return { found: false, note: "No GitHub profile found" };
      const p = result.profile as Record<string, unknown> || {};
      return {
        found: true,
        username: result.username || p.login,
        name: p.name,
        bio: p.bio,
        company: p.company,
        location: p.location,
        email: p.email,
        blog: p.blog,
        twitter: p.twitter_username,
        followers: p.followers,
        public_repos: p.public_repos,
        member_since: p.created_at,
        profile_url: p.html_url,
        avatar_url: p.avatar_url,
      };
    }

    case "gravatar_lookup": {
      const gr = await checkGravatar(input.email as string);
      return {
        found: gr.found,
        avatar_url: gr.avatarUrl,
        display_name: gr.displayName,
        linked_accounts: gr.accounts?.slice(0, 5),
        note: gr.found ? "Gravatar profile found" : "No Gravatar profile for this email",
      };
    }

    case "npi_registry_lookup": {
      const npi = await searchNPIRegistry(input.first_name as string, input.last_name as string, input.state as string);
      return {
        found: npi.found,
        provider_count: npi.providers.length,
        providers: npi.providers.map(p => ({
          npi: p.npi,
          name: `${p.firstName} ${p.lastName}${p.credential ? `, ${p.credential}` : ""}`,
          specialty: p.specialty,
          address: p.address,
          phone: p.phone,
          state: p.state,
          type: p.entityType,
        })),
        note: npi.found ? `Found ${npi.providers.length} licensed healthcare provider(s)` : "Not found in NPI healthcare provider registry",
      };
    }

    case "federal_spending_search": {
      const spending = await searchFederalSpending(input.name as string);
      const total = [...spending.contracts, ...spending.grants];
      return {
        contract_count: spending.contracts.length,
        grant_count: spending.grants.length,
        total_obligated: spending.totalObligated,
        contracts: spending.contracts.slice(0, 5).map(c => ({
          agency: c.awardingAgency,
          amount: c.amount,
          date: c.awardDate,
          description: c.description,
        })),
        note: total.length === 0 ? "No federal contracts or grants found" : `Found ${total.length} federal award(s) totaling $${spending.totalObligated.toLocaleString()}`,
      };
    }

    case "finalize_dossier":
      return { finalized: true, data: input };

    default:
      return { error: `Unknown tool: ${name}` };
  }
}
