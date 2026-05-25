// DeepTrace — complete dossier type system

export type QueryType = "phone" | "address" | "name" | "email";

export type RiskLevel = "CLEAR" | "FLAGGED" | "UNKNOWN" | "SCANNING";
export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW" | "UNVERIFIED";

export interface EvidenceSource {
  id: string;
  provider: string;
  providerType: "free" | "paid" | "ai_inferred";
  url?: string;
  rawData?: unknown;
  capturedAt: string;
  confidence: number; // 0-1
}

// ── Risk Assessment ────────────────────────────────────────────────
export interface RiskAssessment {
  overall: "CLEAR" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "SCANNING";
  overallScore: number; // 0-100
  sexOffender: { status: RiskLevel; count?: number; registrations?: SexOffenderRecord[] };
  wantedStatus: { status: RiskLevel; count?: number; agencies?: string[]; charges?: string[] };
  criminalRecord: { status: RiskLevel; count?: number };
  federalRecord: { status: RiskLevel; count?: number };
  bankruptcy: { status: RiskLevel; filingDate?: string };
  identityConfidence: ConfidenceLevel;
  identityScore: number; // 0-1
}

export interface SexOffenderRecord {
  name: string;
  state: string;
  offenseDescription?: string;
  registrationDate?: string;
  address?: string;
  source: EvidenceSource;
}

// ── Identity ───────────────────────────────────────────────────────
export interface PersonIdentity {
  fullName?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  aliases: string[];
  age?: number;
  ageRange?: { min: number; max: number };
  gender?: string;
  photoUrl?: string;
  confidence: number;
  sources: EvidenceSource[];
  // Extended metadata (phone area code, entity type, etc.)
  metadata?: Record<string, string>;
}

// ── Contact Info ───────────────────────────────────────────────────
export interface ContactInfo {
  phones: PhoneRecord[];
  emails: EmailRecord[];
  primaryPhone?: string;
  primaryEmail?: string;
}

export interface PhoneRecord {
  number: string;
  formatted: string;
  type?: "mobile" | "landline" | "voip" | "unknown";
  carrier?: string;
  lineType?: string;
  isPrimary?: boolean;
  isActive?: boolean;
  sources: EvidenceSource[];
}

export interface EmailRecord {
  address: string;
  breaches?: number;
  isPrimary?: boolean;
  sources: EvidenceSource[];
}

// ── Location ───────────────────────────────────────────────────────
export interface AddressRecord {
  id: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  fullAddress: string;
  type?: "current" | "previous" | "mailing" | "business";
  dateFrom?: string;
  dateTo?: string;
  isCurrent?: boolean;
  yearsAtAddress?: number;
  propertyType?: string;
  coResidents?: string[];
  ownerOfRecord?: string;
  sources: EvidenceSource[];
  confidence: number;
}

// ── Court & Criminal Records ───────────────────────────────────────
export interface CourtCase {
  id: string;
  caseNumber: string;
  court: string;
  courtType: "federal" | "state" | "municipal" | "bankruptcy" | "civil" | "criminal";
  caseType?: string;
  nature?: string;
  filingDate?: string;
  closedDate?: string;
  status: "open" | "closed" | "dismissed" | "settled" | "convicted" | "acquitted" | "unknown";
  parties?: CaseParty[];
  description?: string;
  url?: string;
  source: EvidenceSource;
  isCriminal: boolean;
  severity?: "felony" | "misdemeanor" | "infraction" | "civil" | "unknown";
}

export interface CaseParty {
  name: string;
  role: "plaintiff" | "defendant" | "petitioner" | "respondent" | "other";
}

// ── Property ───────────────────────────────────────────────────────
export interface PropertyRecord {
  address: string;
  ownerName?: string;
  ownerNames?: string[];
  purchaseDate?: string;
  purchasePrice?: number;
  estimatedValue?: number;
  propertyType?: string;
  squareFeet?: number;
  yearBuilt?: number;
  countyApn?: string;
  taxAmount?: number;
  source: EvidenceSource;
}

// ── Business ───────────────────────────────────────────────────────
export interface BusinessRecord {
  name: string;
  role?: string; // owner, director, officer, agent
  jurisdiction?: string;
  status?: string;
  incorporationDate?: string;
  address?: string;
  registrationNumber?: string;
  url?: string;
  source: EvidenceSource;
}

// ── Social Media ──────────────────────────────────────────────────
export interface SocialProfile {
  platform: string;
  username?: string;
  displayName?: string;
  url?: string;
  bio?: string;
  isVerified?: boolean;
  followers?: number;
  lastActive?: string;
  source: EvidenceSource;
}

export interface PlatformPresence {
  platform: string;
  url: string;
  username: string;
  status: "found" | "not_found" | "unknown";
  category: "social" | "professional" | "creative" | "tech" | "gaming" | "financial";
  source: EvidenceSource;
}

// ── Government & Financial Records ────────────────────────────────
export interface SecFiling {
  filingType: string; // 10-K, DEF 14A, SC 13G, etc.
  companyName: string;
  companyCik?: string;
  filingDate: string;
  description?: string;
  url: string;
  role?: string; // officer, director, beneficial owner
  source: EvidenceSource;
}

export interface PoliticalDonation {
  candidate?: string;
  committee?: string;
  party?: string;
  amount: number;
  date: string;
  cycle?: string; // election cycle
  employer?: string;
  occupation?: string;
  city?: string;
  state?: string;
  source: EvidenceSource;
}

export interface FederalContract {
  awardingAgency: string;
  recipient: string;
  amount: number;
  awardDate?: string;
  description?: string;
  source: EvidenceSource;
}

export interface ProfessionalLicense {
  licenseType: string;
  licenseNumber?: string;
  state?: string;
  status?: string;
  issueDate?: string;
  expirationDate?: string;
  board?: string;
  source: EvidenceSource;
}

export interface GovernmentRecords {
  secFilings: SecFiling[];
  politicalDonations: PoliticalDonation[];
  federalContracts: FederalContract[];
  professionalLicenses: ProfessionalLicense[];
  totalDonationAmount?: number;
}

export interface WebMention {
  title: string;
  url: string;
  snippet: string;
  date?: string;
  source: EvidenceSource;
}

export interface BreachExposure {
  breachName: string;
  breachDate: string;
  dataTypes: string[];
  isVerified: boolean;
  pwnCount?: number;
  source: EvidenceSource;
}

export interface DigitalFootprint {
  socialProfiles: SocialProfile[];
  platformPresence: PlatformPresence[];
  webMentions: WebMention[];
  breachExposures: BreachExposure[];
  archiveSnapshots?: number;
  firstWebPresence?: string;
  avatarUrl?: string;
  githubProfile?: Record<string, unknown>;
  sources: EvidenceSource[];
}

// ── Associates ─────────────────────────────────────────────────────
export interface Associate {
  name: string;
  relationship?: "relative" | "co-resident" | "business" | "legal" | "other";
  sharedAddresses?: string[];
  confidence: number;
  sources: EvidenceSource[];
}

// ── AI Synthesis ───────────────────────────────────────────────────
export interface AIAnalysis {
  narrativeSummary: string;
  keyFindings: string[];
  uncertainties: string[];
  recommendations?: string[];
  analysisTimestamp: string;
}

// ── Agent Stream Events ────────────────────────────────────────────
export type StreamEventType =
  | "agent_start"
  | "thinking"
  | "tool_call"
  | "tool_running"
  | "tool_result"
  | "claude_thought"
  | "risk_update"
  | "identity_found"
  | "address_found"
  | "record_found"
  | "section_ready"
  | "synthesis_start"
  | "synthesis_chunk"
  | "synthesis_complete"
  | "investigation_complete"
  | "error";

export interface StreamEvent {
  type: StreamEventType;
  data: unknown;
  timestamp: string;
}

// ── Complete Dossier ───────────────────────────────────────────────
export interface Dossier {
  id: string;
  query: string;
  queryType: QueryType;
  status: "scanning" | "complete" | "error" | "partial";
  createdAt: string;
  completedAt?: string;

  risk: RiskAssessment;
  identity: PersonIdentity;
  contact: ContactInfo;
  addresses: AddressRecord[];
  courtCases: CourtCase[];
  properties: PropertyRecord[];
  businesses: BusinessRecord[];
  digital: DigitalFootprint;
  government: GovernmentRecords;
  associates: Associate[];
  aiAnalysis?: AIAnalysis;

  totalSources: number;
  sourcesChecked: string[];
  estimatedCost?: number;
}

// Factory for empty/scanning dossier
export function createEmptyDossier(query: string, queryType: QueryType): Dossier {
  return {
    id: Math.random().toString(36).slice(2),
    query,
    queryType,
    status: "scanning",
    createdAt: new Date().toISOString(),
    risk: {
      overall: "SCANNING",
      overallScore: 0,
      sexOffender: { status: "SCANNING" },
      wantedStatus: { status: "SCANNING" },
      criminalRecord: { status: "SCANNING" },
      federalRecord: { status: "SCANNING" },
      bankruptcy: { status: "SCANNING" },
      identityConfidence: "UNVERIFIED",
      identityScore: 0,
    },
    identity: { aliases: [], confidence: 0, sources: [] },
    contact: { phones: [], emails: [] },
    addresses: [],
    courtCases: [],
    properties: [],
    businesses: [],
    digital: { socialProfiles: [], platformPresence: [], webMentions: [], breachExposures: [], sources: [] },
    government: { secFilings: [], politicalDonations: [], federalContracts: [], professionalLicenses: [] },
    associates: [],
    totalSources: 0,
    sourcesChecked: [],
  };
}
