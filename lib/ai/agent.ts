import Anthropic from "@anthropic-ai/sdk";
import type {
  EntityType,
  InvestigationResult,
  AIInsight,
  EntityNode,
  Relationship,
  TimelineEvent,
  GraphData,
  Source,
  BreachRecord,
  DomainInfo,
  CompanyRecord,
} from "@/lib/types";
import { generateId, emailToDomain } from "@/lib/utils";
import { checkBreaches } from "@/lib/providers/hibp";
import { lookupWhois, lookupDns } from "@/lib/providers/whois";
import { searchArchive, type ArchiveResult } from "@/lib/providers/archive";
import { searchCompanies } from "@/lib/providers/opencorporates";
import { searchWikidata, type WikidataEntity } from "@/lib/providers/wikidata";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Single clear emit signature
type Emit = (type: string, data: unknown) => void;

interface ProviderResults {
  breaches: BreachRecord[];
  domains: DomainInfo[];
  companies: CompanyRecord[];
  archive: ArchiveResult | null;
  wikidataEntities: WikidataEntity[];
  wikidataSource: Source | null;
  dnsRecords: Record<string, unknown[]>;
  sourcesChecked: string[];
}

export async function runInvestigation(
  query: string,
  entityType: EntityType,
  onEvent: Emit
): Promise<InvestigationResult> {
  const investigationId = generateId();
  const startTime = Date.now();

  onEvent("agent_thought", { message: `Initializing investigation for: ${query}`, step: 1 });
  onEvent("agent_thought", { message: `Entity type detected: ${entityType}`, step: 2 });

  const pr = await runProviders(query, entityType, onEvent);

  onEvent("agent_thought", { message: "Correlating findings and building entity graph..." });
  const graph = buildGraph(query, entityType, pr);
  onEvent("graph_update", graph);

  const timeline = buildTimeline(pr);
  onEvent("timeline_update", timeline);

  onEvent("agent_thought", { message: "Running AI synthesis..." });
  onEvent("summary_start", {});
  const { insights, summary } = await synthesizeWithAI(query, entityType, pr, graph, onEvent);

  const overallConfidence = calcConfidence(pr);
  const riskScore = calcRisk(pr);

  const result: InvestigationResult = {
    id: investigationId,
    query,
    queryType: entityType,
    status: "complete",
    createdAt: new Date(startTime).toISOString(),
    completedAt: new Date().toISOString(),
    breaches: pr.breaches,
    domains: pr.domains,
    companies: pr.companies,
    graph,
    timeline,
    aiSummary: summary,
    aiInsights: insights,
    overallConfidence,
    riskScore,
    sourcesChecked: pr.sourcesChecked,
    totalFindings: pr.breaches.length + pr.domains.length + pr.companies.length + pr.wikidataEntities.length,
  };

  onEvent("investigation_complete", result);
  return result;
}

async function runProviders(query: string, entityType: EntityType, emit: Emit): Promise<ProviderResults> {
  const pr: ProviderResults = {
    breaches: [],
    domains: [],
    companies: [],
    archive: null,
    wikidataEntities: [],
    wikidataSource: null,
    dnsRecords: {},
    sourcesChecked: [],
  };

  const tasks: Promise<void>[] = [];

  // ── EMAIL ──────────────────────────────────────────────────────────────────
  if (entityType === "email") {
    tasks.push((async () => {
      emit("provider_start", { provider: "HaveIBeenPwned", target: query });
      const { breaches, source } = await checkBreaches(query);
      pr.breaches = breaches;
      pr.sourcesChecked.push("HaveIBeenPwned");
      emit("provider_result", { provider: "HaveIBeenPwned", status: "complete", count: breaches.length, source });
      if (breaches.length > 0) emit("breach_result", { breaches, email: query });
    })());

    const domain = emailToDomain(query);
    if (domain) {
      tasks.push((async () => {
        emit("provider_start", { provider: "WHOIS", target: domain });
        const { info, source } = await lookupWhois(domain);
        if (info) { pr.domains.push(info); emit("provider_result", { provider: "WHOIS", status: "complete", data: info, source }); }
        pr.sourcesChecked.push("WHOIS");
      })());

      tasks.push((async () => {
        emit("provider_start", { provider: "Wayback Machine", target: domain });
        const result = await searchArchive(domain, 20);
        pr.archive = result;
        pr.sourcesChecked.push("Wayback Machine");
        emit("provider_result", { provider: "Wayback Machine", status: "complete", count: result.totalSnapshots, source: result.source });
      })());
    }
  }

  // ── DOMAIN ────────────────────────────────────────────────────────────────
  if (entityType === "domain") {
    tasks.push((async () => {
      emit("provider_start", { provider: "WHOIS", target: query });
      const { info, source } = await lookupWhois(query);
      if (info) { pr.domains.push(info); emit("provider_result", { provider: "WHOIS", status: "complete", data: info, source }); }
      pr.sourcesChecked.push("WHOIS");
    })());

    tasks.push((async () => {
      emit("provider_start", { provider: "DNS", target: query });
      const { records, source } = await lookupDns(query);
      pr.dnsRecords = records;
      pr.sourcesChecked.push("DNS");
      emit("provider_result", { provider: "DNS", status: "complete", data: records, source });
    })());

    tasks.push((async () => {
      emit("provider_start", { provider: "Wayback Machine", target: query });
      const result = await searchArchive(query, 20);
      pr.archive = result;
      pr.sourcesChecked.push("Wayback Machine");
      emit("provider_result", { provider: "Wayback Machine", status: "complete", count: result.totalSnapshots, source: result.source });
    })());
  }

  // ── NAME / COMPANY ────────────────────────────────────────────────────────
  if (entityType === "name" || entityType === "company") {
    tasks.push((async () => {
      emit("provider_start", { provider: "OpenCorporates", target: query });
      const { companies, total, source } = await searchCompanies(query);
      pr.companies = companies;
      pr.sourcesChecked.push("OpenCorporates");
      emit("provider_result", { provider: "OpenCorporates", status: "complete", count: total, source });
      companies.forEach((c) => emit("entity_found", { type: "company", value: c.name, confidence: c.confidence }));
    })());

    tasks.push((async () => {
      emit("provider_start", { provider: "Wikidata", target: query });
      const { entities, source } = await searchWikidata(query);
      pr.wikidataEntities = entities;
      pr.wikidataSource = source;
      pr.sourcesChecked.push("Wikidata");
      emit("provider_result", { provider: "Wikidata", status: "complete", count: entities.length, source });
      entities.forEach((e) => emit("entity_found", { type: "name", value: e.label, confidence: 0.85 }));
    })());
  }

  // ── USERNAME ──────────────────────────────────────────────────────────────
  if (entityType === "username") {
    const uname = query.replace(/^@/, "");
    tasks.push((async () => {
      emit("provider_start", { provider: "Wayback Machine", target: query });
      const platforms = [`twitter.com/${uname}`, `github.com/${uname}`, `reddit.com/u/${uname}`];
      const results = await Promise.allSettled(platforms.map((p) => searchArchive(p, 5)));
      const found = results.filter((r) => r.status === "fulfilled" && r.value.totalSnapshots > 0).length;
      pr.sourcesChecked.push("Wayback Machine");
      const src: Source = { id: generateId(), provider: "Wayback Machine", capturedAt: new Date().toISOString(), confidence: 0.8, method: "api" };
      emit("provider_result", { provider: "Wayback Machine", status: "complete", count: found, message: `${found} archived profiles found`, source: src });
    })());

    tasks.push((async () => {
      emit("provider_start", { provider: "Wikidata", target: query });
      const { entities, source } = await searchWikidata(uname);
      pr.wikidataEntities = entities;
      pr.wikidataSource = source;
      pr.sourcesChecked.push("Wikidata");
      emit("provider_result", { provider: "Wikidata", status: "complete", count: entities.length, source });
    })());
  }

  await Promise.allSettled(tasks);
  return pr;
}

function buildGraph(query: string, entityType: EntityType, pr: ProviderResults): GraphData {
  const nodes: EntityNode[] = [];
  const edges: Relationship[] = [];
  const rootId = generateId();

  nodes.push({
    id: rootId,
    type: entityType,
    label: query.length > 30 ? query.substring(0, 27) + "..." : query,
    value: query,
    confidence: 1.0,
    sources: [],
    metadata: { isRoot: true },
  });

  pr.breaches.forEach((breach) => {
    const nid = generateId();
    const src: Source = { id: generateId(), provider: "HaveIBeenPwned", capturedAt: new Date().toISOString(), confidence: 0.98, method: "api" };
    nodes.push({
      id: nid, type: "domain", label: breach.name, value: breach.domain,
      confidence: breach.isVerified ? 0.99 : 0.7, sources: [src],
      metadata: { category: "breach", pwnCount: breach.pwnCount, breachDate: breach.breachDate },
      firstSeen: breach.breachDate,
    });
    edges.push({ id: generateId(), source: rootId, target: nid, label: "exposed in", confidence: breach.isVerified ? 0.99 : 0.7, sources: [src] });
  });

  pr.domains.forEach((domain) => {
    const did = generateId();
    nodes.push({
      id: did, type: "domain", label: domain.domain, value: domain.domain,
      confidence: domain.confidence, sources: [domain.source],
      metadata: { registrar: domain.registrar, registrationDate: domain.registrationDate },
      firstSeen: domain.registrationDate,
    });
    edges.push({ id: generateId(), source: rootId, target: did, label: entityType === "email" ? "email at" : "domain", confidence: 1.0, sources: [domain.source] });

    if (domain.registrant?.name) {
      const rid = generateId();
      nodes.push({ id: rid, type: "name", label: domain.registrant.name, value: domain.registrant.name, confidence: 0.85, sources: [domain.source], metadata: { role: "registrant" } });
      edges.push({ id: generateId(), source: did, target: rid, label: "registered by", confidence: 0.85, sources: [domain.source] });
    }
    if (domain.registrant?.org) {
      const oid = generateId();
      nodes.push({ id: oid, type: "company", label: domain.registrant.org, value: domain.registrant.org, confidence: 0.8, sources: [domain.source] });
      edges.push({ id: generateId(), source: did, target: oid, label: "owned by", confidence: 0.8, sources: [domain.source] });
    }
  });

  pr.companies.forEach((company) => {
    const cid = generateId();
    nodes.push({
      id: cid, type: "company", label: company.name, value: company.name,
      confidence: company.confidence, sources: [company.source],
      metadata: { jurisdiction: company.jurisdiction, status: company.status },
      firstSeen: company.incorporationDate,
    });
    edges.push({ id: generateId(), source: rootId, target: cid, label: "associated with", confidence: company.confidence, sources: [company.source] });
  });

  if (pr.wikidataSource) {
    pr.wikidataEntities.forEach((entity) => {
      const eid = generateId();
      nodes.push({
        id: eid, type: "name", label: entity.label, value: entity.label,
        confidence: 0.85, sources: [pr.wikidataSource!],
        metadata: { description: entity.description, wikidataId: entity.id, aliases: entity.aliases },
      });
      edges.push({ id: generateId(), source: rootId, target: eid, label: "matches", confidence: 0.75, sources: [pr.wikidataSource!] });
    });
  }

  return { nodes, edges };
}

function buildTimeline(pr: ProviderResults): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  pr.breaches.forEach((breach) => {
    const src: Source = { id: generateId(), provider: "HaveIBeenPwned", capturedAt: new Date().toISOString(), confidence: 0.98, method: "api" };
    events.push({
      id: generateId(), date: breach.breachDate,
      title: `Data Breach: ${breach.name}`,
      description: `${(breach.pwnCount ?? 0).toLocaleString()} accounts compromised. Data: ${breach.dataClasses.slice(0, 3).join(", ")}`,
      category: "breach", source: src, confidence: breach.isVerified ? 0.99 : 0.7,
    });
  });

  pr.domains.forEach((domain) => {
    if (domain.registrationDate) {
      events.push({
        id: generateId(), date: domain.registrationDate,
        title: `Domain Registered: ${domain.domain}`,
        description: `Registered${domain.registrant?.name ? ` by ${domain.registrant.name}` : ""}${domain.registrar ? ` via ${domain.registrar}` : ""}`,
        category: "domain", source: domain.source, confidence: domain.confidence,
      });
    }
  });

  if (pr.archive?.firstSnapshot) {
    const ts = pr.archive.firstSnapshot.timestamp;
    events.push({
      id: generateId(),
      date: `${ts.substring(0, 4)}-${ts.substring(4, 6)}-${ts.substring(6, 8)}`,
      title: "First Web Archive Snapshot",
      description: `First archived snapshot at ${pr.archive.target}`,
      category: "other", source: pr.archive.source, confidence: 0.95,
    });
  }

  pr.companies.forEach((company) => {
    if (company.incorporationDate) {
      events.push({
        id: generateId(), date: company.incorporationDate,
        title: `Company Incorporated: ${company.name}`,
        description: `Registered in ${company.jurisdiction || "unknown"}. Status: ${company.status || "unknown"}`,
        category: "company", source: company.source, confidence: company.confidence,
      });
    }
  });

  return events
    .filter((e) => e.date && e.date !== "unknown")
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

async function synthesizeWithAI(
  query: string,
  entityType: EntityType,
  pr: ProviderResults,
  graph: GraphData,
  emit: Emit
): Promise<{ insights: AIInsight[]; summary: string }> {
  const insights: AIInsight[] = [];

  if (pr.breaches.length > 0) {
    insights.push({
      id: generateId(), type: "warning", title: "Data Breach Exposure Detected",
      content: `Found in ${pr.breaches.length} data breach(es). Credentials and personal data may be compromised.`,
      confidence: 0.98, severity: pr.breaches.length > 3 ? "critical" : "high",
    });
  }
  if (graph.nodes.length > 5) {
    insights.push({
      id: generateId(), type: "correlation", title: "Multi-Entity Correlation",
      content: `Identified ${graph.nodes.length} connected entities across ${graph.edges.length} relationships.`,
      confidence: 0.82, severity: "medium",
    });
  }
  if (pr.domains[0]?.registrant?.name) {
    insights.push({
      id: generateId(), type: "info", title: "Domain Registrant Identified",
      content: `Domain ${pr.domains[0].domain} registered by ${pr.domains[0].registrant?.name}${pr.domains[0].registrant?.org ? ` (${pr.domains[0].registrant.org})` : ""}.`,
      confidence: 0.92,
    });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    const summary = fallbackSummary(query, entityType, pr);
    emit("summary_chunk", { text: summary });
    emit("summary_complete", { summary });
    return { insights, summary };
  }

  const context = buildContext(query, entityType, pr, graph);
  let summary = "";

  try {
    const stream = anthropic.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: `You are an elite OSINT analyst. Synthesize investigation findings into a professional intelligence summary. Only reference data provided. Express uncertainty clearly. Never hallucinate facts.`,
      messages: [{ role: "user", content: `Analyze OSINT findings for: "${query}" (${entityType})\n\n${context}\n\nProvide a professional intelligence summary.` }],
    });

    for await (const chunk of stream) {
      if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") {
        summary += chunk.delta.text;
        emit("summary_chunk", { text: chunk.delta.text });
      }
    }
    emit("summary_complete", { summary });
  } catch (err) {
    console.error("AI synthesis error:", err);
    summary = fallbackSummary(query, entityType, pr);
    emit("summary_chunk", { text: summary });
    emit("summary_complete", { summary });
  }

  return { insights, summary };
}

function buildContext(query: string, entityType: EntityType, pr: ProviderResults, graph: GraphData): string {
  const lines: string[] = [
    `QUERY: ${query}`, `TYPE: ${entityType}`, `SOURCES: ${pr.sourcesChecked.join(", ")}`, "",
  ];
  if (pr.breaches.length > 0) {
    lines.push(`BREACHES (${pr.breaches.length}):`);
    pr.breaches.forEach((b) => lines.push(`  - ${b.name} (${b.breachDate}): ${b.dataClasses.join(", ")}, verified: ${b.isVerified}`));
    lines.push("");
  }
  if (pr.domains.length > 0) {
    lines.push("DOMAIN INTELLIGENCE:");
    pr.domains.forEach((d) => {
      if (d.registrar) lines.push(`  Registrar: ${d.registrar}`);
      if (d.registrationDate) lines.push(`  Registered: ${d.registrationDate}`);
      if (d.registrant?.name) lines.push(`  Registrant: ${d.registrant.name}`);
    });
    lines.push("");
  }
  if (pr.companies.length > 0) {
    lines.push(`COMPANIES (${pr.companies.length}):`);
    pr.companies.slice(0, 5).forEach((c) => lines.push(`  - ${c.name} (${c.jurisdiction}, ${c.status})`));
    lines.push("");
  }
  if (pr.archive && pr.archive.totalSnapshots > 0) {
    lines.push(`WEB ARCHIVE: ${pr.archive.totalSnapshots} snapshots`);
    lines.push("");
  }
  if (pr.wikidataEntities.length > 0) {
    lines.push("WIKIDATA:");
    pr.wikidataEntities.forEach((e) => lines.push(`  - ${e.label}${e.description ? `: ${e.description}` : ""}`));
    lines.push("");
  }
  lines.push(`GRAPH: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
  return lines.join("\n");
}

function calcConfidence(pr: ProviderResults): number {
  const scores: number[] = [];
  if (pr.breaches.length) scores.push(0.98);
  if (pr.domains.length) scores.push(pr.domains[0].confidence);
  if (pr.companies.length) scores.push(0.85);
  if (pr.archive?.totalSnapshots) scores.push(0.92);
  if (pr.wikidataEntities.length) scores.push(0.82);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0.3;
}

function calcRisk(pr: ProviderResults): number {
  let score = 0;
  if (pr.breaches.length) {
    score += Math.min(pr.breaches.length * 15, 60);
    score += pr.breaches.filter((b) => b.isVerified).length * 5;
  }
  return Math.min(score, 100);
}

function fallbackSummary(query: string, entityType: EntityType, pr: ProviderResults): string {
  const lines = [`## Investigation Summary: ${query}\n`, `**Type:** ${entityType}\n`, `**Sources:** ${pr.sourcesChecked.join(", ")}\n\n`];
  if (pr.breaches.length > 0) {
    lines.push(`### Breach Exposure\nFound in **${pr.breaches.length} data breach(es)**:\n`);
    pr.breaches.forEach((b) => lines.push(`- **${b.name}** (${b.breachDate}): ${b.dataClasses.join(", ")}\n`));
  } else if (entityType === "email") {
    lines.push(`### Breach Exposure\nNo breach exposure detected for this email address.\n`);
  }
  if (pr.domains.length > 0) {
    lines.push(`\n### Domain Intelligence\n`);
    pr.domains.forEach((d) => lines.push(`**${d.domain}**: Registered ${d.registrationDate || "unknown"}${d.registrar ? ` via ${d.registrar}` : ""}\n`));
  }
  if (pr.companies.length > 0) lines.push(`\n### Company Records\nFound ${pr.companies.length} record(s).\n`);
  return lines.join("");
}
