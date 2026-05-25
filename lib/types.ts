// Core entity and investigation types for OpenTrace

export type EntityType = "email" | "phone" | "username" | "name" | "address" | "domain" | "company" | "ip";

export type ConfidenceLevel = "high" | "medium" | "low" | "unknown";

export type InvestigationStatus = "idle" | "running" | "complete" | "error";

export interface Source {
  id: string;
  provider: string;
  providerLogo?: string;
  url?: string;
  capturedAt: string;
  confidence: number;
  raw?: unknown;
  method: "api" | "scrape" | "public_record" | "cached" | "ai_inferred";
}

export interface EntityNode {
  id: string;
  type: EntityType;
  label: string;
  value: string;
  confidence: number;
  sources: Source[];
  metadata?: Record<string, unknown>;
  firstSeen?: string;
  lastSeen?: string;
}

export interface Relationship {
  id: string;
  source: string; // node id
  target: string; // node id
  label: string;
  confidence: number;
  sources: Source[];
  bidirectional?: boolean;
}

export interface GraphData {
  nodes: EntityNode[];
  edges: Relationship[];
}

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  description: string;
  category: "address" | "employment" | "legal" | "social" | "breach" | "domain" | "company" | "other";
  source: Source;
  confidence: number;
  entityIds?: string[];
}

export interface BreachRecord {
  name: string;
  domain: string;
  breachDate: string;
  addedDate: string;
  description: string;
  dataClasses: string[];
  isVerified: boolean;
  isFabricated: boolean;
  isSensitive: boolean;
  isSpamList: boolean;
  logoPath?: string;
  pwnCount: number;
}

export interface PersonProfile {
  fullName?: string;
  aliases?: string[];
  age?: number;
  gender?: string;
  emails?: string[];
  phones?: string[];
  addresses?: AddressRecord[];
  socialProfiles?: SocialProfile[];
  employment?: EmploymentRecord[];
  education?: EducationRecord[];
  relatives?: string[];
  associates?: string[];
  image?: string;
}

export interface AddressRecord {
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  type?: "home" | "work" | "po_box" | "unknown";
  dateRange?: { start?: string; end?: string };
  confidence: number;
  source: Source;
}

export interface SocialProfile {
  platform: string;
  username: string;
  url?: string;
  displayName?: string;
  bio?: string;
  followers?: number;
  following?: number;
  verified?: boolean;
  active?: boolean;
  lastPost?: string;
  confidence: number;
  source: Source;
}

export interface EmploymentRecord {
  company: string;
  title?: string;
  dateRange?: { start?: string; end?: string };
  current?: boolean;
  confidence: number;
  source: Source;
}

export interface EducationRecord {
  institution: string;
  degree?: string;
  field?: string;
  dateRange?: { start?: string; end?: string };
  confidence: number;
  source: Source;
}

export interface DomainInfo {
  domain: string;
  registrar?: string;
  registrationDate?: string;
  expirationDate?: string;
  updatedDate?: string;
  nameservers?: string[];
  registrant?: {
    name?: string;
    email?: string;
    org?: string;
    country?: string;
  };
  hosting?: {
    ip?: string;
    provider?: string;
    country?: string;
  };
  technologies?: string[];
  linkedEntities?: string[];
  confidence: number;
  source: Source;
}

export interface CompanyRecord {
  name: string;
  jurisdiction?: string;
  status?: string;
  incorporationDate?: string;
  directors?: string[];
  address?: string;
  registrationNumber?: string;
  opencorporatesUrl?: string;
  confidence: number;
  source: Source;
}

export interface InvestigationResult {
  id: string;
  query: string;
  queryType: EntityType;
  status: InvestigationStatus;
  createdAt: string;
  completedAt?: string;

  // Core findings
  profile?: PersonProfile;
  breaches?: BreachRecord[];
  domains?: DomainInfo[];
  companies?: CompanyRecord[];
  addresses?: AddressRecord[];
  socialProfiles?: SocialProfile[];

  // Analysis
  graph: GraphData;
  timeline: TimelineEvent[];
  aiSummary?: string;
  aiInsights?: AIInsight[];
  overallConfidence: number;
  riskScore?: number;

  // Meta
  sourcesChecked: string[];
  totalFindings: number;
}

export interface AIInsight {
  id: string;
  type: "correlation" | "anomaly" | "warning" | "info" | "summary";
  title: string;
  content: string;
  confidence: number;
  entityIds?: string[];
  sources?: Source[];
  severity?: "critical" | "high" | "medium" | "low";
}

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  type: "thought" | "action" | "result" | "error" | "complete";
  message: string;
  provider?: string;
  confidence?: number;
  data?: unknown;
}

// SSE event types for streaming investigation
export type StreamEventType =
  | "agent_thought"
  | "provider_start"
  | "provider_result"
  | "provider_error"
  | "entity_found"
  | "graph_update"
  | "timeline_update"
  | "ai_insight"
  | "breach_result"
  | "summary_start"
  | "summary_chunk"
  | "summary_complete"
  | "investigation_complete"
  | "error";

export interface StreamEvent {
  type: StreamEventType;
  data: unknown;
  timestamp: string;
}

export interface ProviderConfig {
  name: string;
  displayName: string;
  description: string;
  icon: string;
  color: string;
  supportsTypes: EntityType[];
  requiresApiKey: boolean;
  apiKeyEnvVar?: string;
  rateLimit?: number; // requests per minute
}

export const PROVIDER_REGISTRY: ProviderConfig[] = [
  {
    name: "hibp",
    displayName: "HaveIBeenPwned",
    description: "Breach exposure database",
    icon: "shield-alert",
    color: "#ef4444",
    supportsTypes: ["email"],
    requiresApiKey: true,
    apiKeyEnvVar: "HIBP_API_KEY",
    rateLimit: 10,
  },
  {
    name: "whois",
    displayName: "WHOIS",
    description: "Domain registration records",
    icon: "globe",
    color: "#22d3ee",
    supportsTypes: ["domain", "email"],
    requiresApiKey: false,
    rateLimit: 30,
  },
  {
    name: "archive",
    displayName: "Wayback Machine",
    description: "Internet Archive snapshots",
    icon: "archive",
    color: "#818cf8",
    supportsTypes: ["domain", "email", "username"],
    requiresApiKey: false,
    rateLimit: 60,
  },
  {
    name: "opencorporates",
    displayName: "OpenCorporates",
    description: "Global company registry",
    icon: "building-2",
    color: "#34d399",
    supportsTypes: ["company", "name"],
    requiresApiKey: false,
    rateLimit: 30,
  },
  {
    name: "wikidata",
    displayName: "Wikidata",
    description: "Public knowledge graph",
    icon: "book-open",
    color: "#fbbf24",
    supportsTypes: ["name", "company", "username"],
    requiresApiKey: false,
    rateLimit: 60,
  },
  {
    name: "dns",
    displayName: "DNS Lookup",
    description: "DNS records and hosting",
    icon: "network",
    color: "#a78bfa",
    supportsTypes: ["domain"],
    requiresApiKey: false,
    rateLimit: 120,
  },
  {
    name: "hunter",
    displayName: "Hunter.io",
    description: "Email finder and verifier",
    icon: "mail-search",
    color: "#fb923c",
    supportsTypes: ["email", "domain"],
    requiresApiKey: true,
    apiKeyEnvVar: "HUNTER_API_KEY",
    rateLimit: 10,
  },
  {
    name: "ai_synthesis",
    displayName: "Claude AI",
    description: "AI correlation and analysis",
    icon: "sparkles",
    color: "#22d3ee",
    supportsTypes: ["email", "phone", "username", "name", "address", "domain", "company", "ip"],
    requiresApiKey: true,
    apiKeyEnvVar: "ANTHROPIC_API_KEY",
    rateLimit: 10,
  },
];
