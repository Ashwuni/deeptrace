# PRD: DeepTrace — AI-Powered Person Intelligence Platform
**Version 1.0 | Confidential**

---

## 1. Problem Statement

You have a phone number, address, or name. You want to know everything publicly knowable about that person — the way a skilled investigative journalist or licensed PI would approach it, but in 60 seconds instead of 60 hours.

Claude Opus can do this today if you prompt it right. This product wraps that capability into a polished app: structured inputs, parallel API calls, recursive entity expansion, and a beautiful dossier output.

---

## 2. Product Vision

**"The 60-second deep background check that uses every public record available — presented like an intelligence briefing, not a spreadsheet."**

Users enter a phone number or address. The system identifies the person, then autonomously expands outward: aliases → addresses → associates → court records → social profiles → financial filings → property records → criminal history. Claude synthesizes everything into a confidence-scored dossier with full source attribution.

---

## 3. Target Users

| User Type | Use Case |
|-----------|----------|
| Personal safety | "Someone texted me this number — who is it?" |
| Tenant/landlord research | Verifying a rental applicant's history |
| Reconnecting with people | Finding a lost contact's current info |
| Journalist / researcher | Background on a subject of public interest |
| Dating / relationship safety | "Is this person who they say they are?" |
| Small business owner | Vetting a contractor or business partner |

**Not for:** Employment screening (FCRA), housing discrimination, harassment, debt collection. These are explicitly blocked in the ToS.

---

## 4. Core User Flow

```
1. User enters phone number OR address OR name+state
        ↓
2. System identifies primary entity (person)
        ↓
3. Claude spawns parallel research threads across all APIs
        ↓
4. Findings stream back in real-time with source citations
        ↓
5. Claude synthesizes into structured dossier
        ↓
6. User sees full profile: identity → history → records → connections
        ↓
7. Optional: download PDF report
```

---

## 5. Input Types

### Primary Inputs
- **Phone number** (US) — most common use case, highest value
- **Address** — residential or business
- **Full name + state** — fallback / supplement

### What Gets Extracted From Each

**Phone number →**
- Carrier & line type (mobile/landline/VoIP)
- Registered owner name
- Current and historical addresses
- Associated emails and usernames
- Reverse lookup matches
- Social media accounts tied to this number

**Address →**
- Current residents / owner of record
- Property ownership history
- Purchase price and transaction history
- Other people historically associated with address
- Nearby registered sex offenders
- Business registrations at address

**Name + state →**
- Full identity expansion
- All of the above for all associated addresses/phones

---

## 6. Data Sources & APIs

### Tier 1 — Free / Public Data (Always On)

| Source | Data | API |
|--------|------|-----|
| **CourtListener** | Federal & state court records, cases, rulings | Free REST API |
| **PACER** | Federal court docs (bankruptcy, civil, criminal) | $0.10/page, $30 free/quarter |
| **NSOPW** | National Sex Offender Public Registry | Free federal API |
| **SEC EDGAR** | Financial filings, officer records | Free REST API |
| **FAA Registry** | Pilot licenses, aircraft ownership | Free CSV/API |
| **FCC ULS** | Radio/telecom licenses | Free database |
| **OpenStates** | State-level public records | Free API |
| **USPS** | Address validation & standardization | Free (registration) |
| **Google Geocoding** | Address → lat/lng → neighborhood data | Free tier |
| **Whitepages Free** | Basic name/address/phone lookup | Free (limited) |
| **HaveIBeenPwned** | Email breach exposure | Free (email) |
| **Wayback Machine** | Archived web presence | Free CDX API |
| **OpenCorporates** | Business registrations | Free tier |
| **Wikidata / Wikipedia** | Public figures | Free |
| **LinkedIn (public)** | Professional history (public profiles) | Scrape-with-caution |

### Tier 2 — Paid APIs (Required for Full Power)

| Source | Data | Cost |
|--------|------|------|
| **Whitepages Pro** | Best reverse phone/address lookup in US | ~$1.50/lookup |
| **Pipl API** | Deepest people search available | ~$0.50-2.00/search |
| **Twilio Lookup** | Phone carrier, line type, CNAM name | $0.005/lookup |
| **Spokeo API** | People aggregator | ~$1/search |
| **NumVerify** | Phone validation + basic ownership | $15/mo |
| **Melissa Data** | Address + resident lookup | Per-lookup |
| **PACER** | Federal court docs | $0.10/page |
| **LexisNexis Accurint** | Comprehensive people search (professional) | Enterprise |
| **TLO / TransUnion** | Most complete aggregator (requires licensing) | Enterprise |

### Tier 3 — Claude as a Research Tool (The Secret Weapon)

Claude Opus/Sonnet with web search tools enabled can:
- Search Google for news articles, forum posts, arrest records posted publicly
- Find social media profiles not indexed by APIs
- Read and summarize PDFs (court documents, etc.)
- Cross-reference findings across sources
- Identify inconsistencies in claimed identities

This is what made your original Claude investigation so powerful — it used search + reasoning together, not just API lookups.

---

## 7. Feature Requirements

### 7.1 Investigation Engine

**F-001: Multi-Source Parallel Research**
- All API calls run in parallel, not serial
- Results stream in as they complete
- System keeps running even if individual sources fail
- Each finding tagged with source, timestamp, confidence score

**F-002: Recursive Entity Expansion**
- Finds a name → searches that name
- Finds an address → looks up all residents at that address (historical)
- Finds an associate → optionally expands their profile
- Configurable depth (1-3 hops)
- Stops at configurable result count to prevent runaway costs

**F-003: Identity Resolution**
- Deduplicates findings across sources
- Merges "John Smith, 45 Oak St" with "J. Smith, 45 Oak Street" as same entity
- Confidence score on each merged identity claim
- Flags contradictions (different ages from different sources, etc.)

**F-004: Claude AI Synthesis**
- Takes all raw API data
- Asks Claude to synthesize into structured narrative
- Claude identifies the most likely identity match when multiple candidates exist
- Claude flags what it found vs. what it couldn't verify
- Claude explicitly states when data is missing or uncertain

### 7.2 The Dossier / Output

**F-005: Structured Profile Sections**

```
IDENTITY SUMMARY
├── Name (primary + aliases/AKAs)
├── Age / DOB (estimated or confirmed)
├── Gender
├── Photos (if found)
└── Confidence: HIGH / MEDIUM / LOW

CONTACT INFORMATION
├── Phone numbers (current + historical)
├── Email addresses
├── Social media handles
└── Last verified dates

LOCATIONS
├── Current address
├── Previous addresses (with dates)
├── Length of residency
└── Associated phone numbers per address

EMPLOYMENT & BUSINESS
├── Current employer (if known)
├── Previous employers
├── Business registrations (owner/officer)
├── Professional licenses
└── SEC/EDGAR filings

CRIMINAL & LEGAL RECORDS
├── Sex offender registry status
├── Federal court records (PACER/CourtListener)
├── Bankruptcy filings
├── Civil suits (plaintiff/defendant)
├── Traffic/criminal (state-dependent)
└── Source citations with case numbers

FINANCIAL INDICATORS
├── Property ownership (county assessor)
├── Property values
├── Bankruptcy history
├── Business financial filings
└── Estimated wealth indicators

SOCIAL & DIGITAL FOOTPRINT
├── Social media accounts found
├── Usernames across platforms
├── Web mentions / news articles
├── Breach exposure (HIBP)
├── Archived web presence
└── Forum/community activity

ASSOCIATES & CONNECTIONS
├── Known relatives (shared addresses)
├── Business associates (co-owners/officers)
├── Neighbors / co-residents
└── Relationship type + confidence

RISK FLAGS
├── Sex offender registry: YES/NO
├── Federal criminal record: YES/NO
├── Active warrants (where publicly available)
├── Bankruptcy in past 7 years: YES/NO
├── Multiple identity inconsistencies: YES/NO
└── Overall risk score: 0-100
```

**F-006: Evidence Chain**
- Every single fact links to its source
- Expandable: click any claim → see raw API response
- Capture timestamp shown for every data point
- "Last verified" date for each source

**F-007: Confidence Scoring System**
```
HIGH CONFIDENCE (0.85-1.0)
  - Corroborated by 2+ independent sources
  - From authoritative government record
  - Matches across multiple data points

MEDIUM CONFIDENCE (0.50-0.84)
  - Single reliable source
  - Inferred from strong indirect evidence

LOW CONFIDENCE (0.20-0.49)
  - Single unverified source
  - Old data (5+ years)
  - Inferred/algorithmic match

UNVERIFIED (<0.20)
  - AI inference only
  - Contradicted by other sources
```

### 7.3 Real-Time Investigation UX

**F-008: Live Investigation Stream**
- Progress indicator showing which sources are being queried
- Results populate in real-time as APIs respond
- Agent log showing Claude's reasoning ("Found address → expanding to historical residents → found court record...")
- Estimated completion time
- Partial results viewable while investigation continues

**F-009: Investigation Depth Control**
```
QUICK SCAN (15 seconds, ~$0.20)
  - Phone/address lookup only
  - Basic identity match
  - Sex offender check
  - Breach check

STANDARD (60 seconds, ~$1.50)
  - All Tier 1 sources
  - Pipl + Whitepages Pro
  - Court record check
  - Social media scan
  - AI synthesis

DEEP DIVE (3-5 minutes, ~$5.00)
  - Everything above
  - Recursive expansion to associates
  - PACER document retrieval
  - Full web search via Claude
  - Comprehensive AI narrative
  - Downloadable PDF dossier
```

### 7.4 UI/UX Requirements

**F-010: Visual Design**
- Dark intelligence dashboard aesthetic
- Information-dense but scannable
- Risk flags visually prominent (red/amber/green)
- Each section collapsible
- Print/PDF optimized layout

**F-011: Mobile-First**
- Common use case: someone texts you a number, you want to look it up immediately
- Works perfectly on phone
- One-tap share of report

**F-012: Search History**
- Saved investigations (local + optional cloud)
- Revisit without re-paying
- Update/refresh individual sections

---

## 8. Technical Architecture

### 8.1 System Design

```
┌─────────────────────────────────────────────────────────────┐
│                    Next.js App Router                        │
├─────────────────────────┬───────────────────────────────────┤
│   React Frontend        │   API Routes (Edge/Node)           │
│   - Input form          │   POST /api/investigate            │
│   - Live stream UI      │     → orchestrator                 │
│   - Dossier renderer    │   GET  /api/investigate/[id]       │
│   - PDF export          │     → fetch saved result           │
└─────────────────────────┴───────────────────────────────────┘
                              │
                    ┌─────────▼──────────┐
                    │  Orchestrator       │
                    │  (lib/orchestrator) │
                    │                     │
                    │  1. Parse input     │
                    │  2. Identify type   │
                    │  3. Spawn threads   │
                    │  4. Claude tools    │
                    │  5. Merge results   │
                    │  6. Score + rank    │
                    │  7. AI synthesis    │
                    └─────────┬──────────┘
                              │
        ┌─────────────────────┼──────────────────────┐
        │                     │                      │
   ┌────▼────┐          ┌─────▼──────┐        ┌─────▼──────┐
   │ Tier 1  │          │  Tier 2    │        │ Claude AI  │
   │ Free    │          │  Paid APIs │        │ + Search   │
   │ APIs    │          │            │        │ Tools      │
   └─────────┘          └────────────┘        └────────────┘
```

### 8.2 Claude Orchestration Strategy

The key insight: **don't call APIs yourself, let Claude call them.**

Use Claude's tool use (function calling) to give it tools for every data source. Claude then decides:
- Which tools to call based on what it finds
- When to expand a finding (recursive)
- When it has enough data
- How to synthesize conflicting information

This is exactly how Claude ran your original investigation — it used search as a tool and recursively expanded.

```typescript
const tools = [
  { name: "phone_lookup", description: "Reverse lookup a US phone number. Returns owner name, address, carrier, line type." },
  { name: "address_lookup", description: "Look up all known residents at a US address, historical and current." },
  { name: "person_search", description: "Search for a person by name. Returns known addresses, phones, emails, associates." },
  { name: "court_records", description: "Search federal court records for a person. Returns cases, filings, outcomes." },
  { name: "sex_offender_check", description: "Check national sex offender registry for a name or address." },
  { name: "property_records", description: "Look up property ownership and transaction history for an address." },
  { name: "business_lookup", description: "Find business registrations associated with a person." },
  { name: "social_search", description: "Search for social media profiles and web presence." },
  { name: "web_search", description: "Search the web for news articles, mentions, or any public information." },
  { name: "breach_check", description: "Check if an email address appears in known data breaches." },
]
```

Claude is then prompted to use these tools recursively until it has a complete profile, then synthesize.

### 8.3 Database Schema

```sql
-- Investigations
CREATE TABLE investigations (
  id UUID PRIMARY KEY,
  input_type TEXT,        -- 'phone' | 'address' | 'name'
  input_value TEXT,
  status TEXT,            -- 'running' | 'complete' | 'error'
  depth TEXT,             -- 'quick' | 'standard' | 'deep'
  result JSONB,
  cost_usd DECIMAL(8,4),
  created_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  user_id UUID REFERENCES users
);

-- Raw API responses (for evidence chain)
CREATE TABLE evidence (
  id UUID PRIMARY KEY,
  investigation_id UUID REFERENCES investigations,
  provider TEXT,
  endpoint TEXT,
  raw_response JSONB,
  captured_at TIMESTAMPTZ,
  confidence DECIMAL(3,2)
);

-- Extracted entities
CREATE TABLE entities (
  id UUID PRIMARY KEY,
  investigation_id UUID REFERENCES investigations,
  type TEXT,              -- 'person' | 'address' | 'phone' | 'email' | 'company'
  value TEXT,
  confidence DECIMAL(3,2),
  sources TEXT[],         -- array of evidence IDs
  metadata JSONB
);
```

### 8.4 Cost Management

Per-investigation cost tracking is critical:
- Log every external API call with cost
- Real-time cost counter visible to user
- Hard cap configurable per investigation
- Cheap operations first (free APIs, then paid)
- Only escalate to expensive sources if cheaper ones are insufficient

---

## 9. The Master Claude Prompt

This is the prompt that powers the deep investigation. Feed this to Claude with tool use enabled:

```
SYSTEM:
You are an elite investigative intelligence analyst. Your job is to compile a comprehensive, accurate profile of a person using ONLY publicly available information and the tools at your disposal.

CORE PRINCIPLES:
1. Be exhaustive — use every available tool before concluding
2. Be precise — express confidence levels accurately, never overstate certainty
3. Be transparent — cite every source for every claim
4. Be ethical — this is for legitimate research only. Do not speculate beyond evidence.
5. Expand recursively — a found phone leads to an address, which leads to property records, which leads to associates, etc.
6. Reconcile contradictions — when sources conflict, note it and explain which you find more credible and why
7. State what you couldn't find — gaps in the record are as important as what you found

INVESTIGATION PROTOCOL:
Step 1 — Identity Anchoring
  Use the provided input (phone/address/name) to identify the primary subject.
  Establish: full name, approximate age, general location.
  Confidence must be HIGH before proceeding. If not, say so.

Step 2 — Expansion
  From the anchored identity, systematically check:
  - All associated addresses (current + historical)
  - All associated phone numbers
  - All associated email addresses
  - Court records (federal first, then state)
  - Sex offender registry
  - Property records
  - Business registrations
  - Social media and web presence
  - News mentions
  - Financial/bankruptcy records
  - Professional licenses

Step 3 — Associate Mapping
  For each address found, identify co-residents (potential family members).
  For each business, identify co-owners/officers.
  Map the relationship network.

Step 4 — Synthesis
  After all tools have been exhausted, compile findings into structured dossier.
  Every claim must reference the tool/source that produced it.
  Overall confidence score for identity match.
  Risk flags (criminal record, sex offender, bankruptcy, etc.) prominently surfaced.

OUTPUT FORMAT:
Return structured JSON matching the dossier schema, then a narrative summary.

IMPORTANT LIMITATIONS:
- Do not speculate about information not found in tool results
- Do not infer criminal history that isn't explicitly in court records
- If the person cannot be identified with HIGH confidence, say so clearly
- Note that court records show charges, not convictions, unless specified
- Some records (juvenile, sealed, expunged) are not available and should not be inferred

USER QUERY: {{input_type}}: {{input_value}}
INVESTIGATION DEPTH: {{depth}}
```

---

## 10. Legal & Compliance Framework

### 10.1 Front-Page Disclaimer (Required)

```
⚠️ IMPORTANT LEGAL NOTICE

DeepTrace aggregates publicly available information only. This platform:

✓ Uses only public records, licensed data aggregators, and open sources
✓ Is designed for personal research, journalism, and safety purposes
✗ CANNOT be used for employment screening (violates FCRA)
✗ CANNOT be used for housing, credit, or insurance decisions (violates FCRA)
✗ CANNOT be used to stalk, harass, or surveil individuals
✗ CANNOT be used for debt collection purposes

Criminal record data shows public court filings — not necessarily convictions.
Arrest records do not imply guilt. Charges may have been dropped or expunged.

By using this service, you confirm your use complies with all applicable federal,
state, and local laws including the FCRA, DPPA, GLBA, CCPA, and GDPR.
You are solely responsible for how you use this information.
```

### 10.2 Legal Guardrails in the Product

- **Rate limiting per user:** 10 searches/day free, 50/day paid — prevents systematic scraping/surveillance
- **Audit log:** Every search logged with user ID, timestamp, query (not result) — required for compliance
- **Purpose declaration:** User must select use case before searching (personal safety, journalism, etc.)
- **No bulk export:** Cannot download 100+ records at once
- **FCRA opt-out:** Clear process for people to request their data not appear in results
- **Age verification:** Platform is 18+ only
- **Sensitive categories:** No special processing of health/financial/political data

### 10.3 Data You Are Allowed to Show

| Data Type | Can Show | Restrictions |
|-----------|----------|-------------|
| Name, age, address | ✅ Yes | Public records only |
| Phone numbers | ✅ Yes | Publicly listed/CNAM only |
| Property records | ✅ Yes | Public county records |
| Business registrations | ✅ Yes | Public filings |
| Court records (civil) | ✅ Yes | PACER/CourtListener |
| Court records (criminal, adult) | ✅ Yes | Public records, clearly labeled |
| Bankruptcy records | ✅ Yes | PACER public records |
| Sex offender registry | ✅ Yes | NSOPW — required by law to be public |
| Social media (public profiles) | ✅ Yes | Only public-facing content |
| Arrest records | ⚠️ With caveats | Must state "arrest, not conviction" |
| Juvenile records | ❌ No | Sealed by law |
| Expunged records | ❌ No | Legally removed from record |
| Medical records | ❌ No | HIPAA |
| Financial account data | ❌ No | GLBA/FCRA |
| SSN | ❌ No | Never, under any circumstances |

---

## 11. Monetization

### 11.1 Pricing Model

```
FREE TIER
  - 3 quick scans/month
  - Basic identity match
  - Address + phone owner name only
  - No court records, no criminal check

BASIC ($9.99/month or $2.99/search)
  - 25 standard investigations/month
  - Full identity profile
  - Address history
  - Court record check (CourtListener)
  - Sex offender check
  - Social media scan

PRO ($29.99/month or $7.99/search)
  - Unlimited standard + 10 deep dives/month
  - Everything in Basic +
  - Pipl/Whitepages Pro data
  - PACER document access
  - PDF dossier export
  - Associate mapping
  - Real-time updates on saved subjects

ENTERPRISE
  - API access
  - Volume pricing
  - Compliance documentation
  - Custom data sources
  - SLA
```

---

## 12. Success Metrics

| Metric | Target (Month 3) |
|--------|-----------------|
| Investigation completion rate | >90% |
| Identity match accuracy | >85% HIGH confidence |
| Search to result time (Standard) | <90 seconds |
| User satisfaction (CSAT) | >4.2/5 |
| Cost per investigation (Standard) | <$1.50 |
| Monthly active users | 1,000+ |
| Legal complaints | 0 FCRA violations |

---

## 13. What Makes This Different

| Feature | DeepTrace | Spokeo | BeenVerified | WhitePages |
|---------|-----------|--------|--------------|------------|
| Phone → full profile | ✅ | ✅ | ✅ | ✅ |
| AI synthesis + narrative | ✅ | ❌ | ❌ | ❌ |
| Real-time streaming | ✅ | ❌ | ❌ | ❌ |
| Evidence chain / source citations | ✅ | ❌ | ❌ | ❌ |
| Claude-level research depth | ✅ | ❌ | ❌ | ❌ |
| Confidence scoring | ✅ | ❌ | ❌ | ❌ |
| Associate network map | ✅ | Limited | Limited | ❌ |
| PACER / federal court docs | ✅ | ❌ | ❌ | ❌ |
| Beautiful modern UI | ✅ | ❌ | ❌ | ❌ |

The defensible moat is the AI synthesis layer. Spokeo and BeenVerified are data dumps. DeepTrace tells you what it means, what it found, what it couldn't find, and why it matters — like a real investigator's report.

---

## 14. MVP Scope (Build First)

**Phase 1 (4 weeks): Core Investigation**
- Phone number → person lookup (Pipl + Whitepages Pro)
- Address → residents lookup
- Sex offender check (NSOPW)
- CourtListener federal court records
- HIBP breach check
- Claude synthesis
- Streaming UI
- Disclaimer + purpose declaration flow

**Phase 2 (4 weeks): Deep Expansion**
- PACER integration
- Property records (county APIs)
- Business registration (OpenCorporates)
- Social media discovery
- Associate mapping
- PDF export
- Saved investigations

**Phase 3 (4 weeks): Polish & Scale**
- Mobile optimization
- Pricing + billing
- Rate limiting + abuse prevention
- Audit logging
- Performance optimization
- Marketing site

---

## Appendix A: The Two APIs You Cannot Launch Without

1. **Pipl API** — pipl.com/api — Best people search API available. Aggregates 3B+ profiles. High match rate on phone → person. ~$0.50-2.00/search depending on volume. Apply for access (they vet use cases).

2. **Whitepages Pro** — whitepages.com/api — Best for reverse phone lookup in the US. Returns name, address, carrier, line type. ~$1.50/lookup. Instant API key.

Everything else can be added incrementally. These two alone will answer "who owns this phone number" for ~85% of US queries.

---

## Appendix B: Quick Implementation Notes

**On the AI layer:**
Don't just dump all API results into a Claude prompt. Use tool use properly:
- Give Claude the tools
- Let Claude decide what to call and when
- Claude will naturally expand recursively
- Set max_tokens and tool_use iterations to control cost
- The system prompt above is the key

**On streaming:**
Users tolerate slow results if they can see progress. Show which source is being queried in real-time. A 60-second investigation that streams feels faster than a 10-second one with a spinner.

**On data freshness:**
Cache results for 24 hours. Most people data doesn't change daily. Public records are often weeks behind anyway. Put a "Last updated" timestamp prominently so users know.

**On the hardest part:**
Identity resolution. Multiple databases may return 3 different "John Smith" matches for the same phone number. Claude is actually very good at this — it can look at address overlap, age consistency, and other signals to determine which records belong to the same person. Trust it.

---

*This PRD is for building a legitimate research and safety tool using publicly available data. The product must be built with robust legal compliance from day one.*
