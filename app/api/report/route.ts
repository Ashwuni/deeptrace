import { type NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type { InvestigationResult } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result: InvestigationResult = body.result;
  const format: "markdown" | "json" = body.format ?? "markdown";

  if (!result) {
    return NextResponse.json({ error: "Investigation result required" }, { status: 400 });
  }

  if (format === "json") {
    return NextResponse.json({ report: result });
  }

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  if (!process.env.ANTHROPIC_API_KEY) {
    const report = generateMarkdownReport(result);
    return NextResponse.json({ report });
  }

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `Generate a professional OSINT intelligence report in Markdown format for the following investigation:

Query: ${result.query}
Type: ${result.queryType}
Confidence: ${(result.overallConfidence * 100).toFixed(0)}%
Risk Score: ${result.riskScore ?? 0}/100
Sources: ${result.sourcesChecked.join(", ")}
Total Findings: ${result.totalFindings}

Breaches Found: ${result.breaches?.length ?? 0}
${result.breaches?.map((b) => `  - ${b.name} (${b.breachDate}): ${b.dataClasses.join(", ")}`).join("\n") ?? "None"}

Domain Intelligence: ${result.domains?.length ?? 0} domains
${result.domains?.map((d) => `  - ${d.domain}: ${d.registrationDate ?? "unknown date"}, registered by ${d.registrant?.name ?? "unknown"}`).join("\n") ?? "None"}

Company Records: ${result.companies?.length ?? 0} companies
${result.companies?.slice(0, 5).map((c) => `  - ${c.name} (${c.jurisdiction}, ${c.status})`).join("\n") ?? "None"}

AI Summary:
${result.aiSummary ?? "N/A"}

Create a comprehensive intelligence dossier with sections:
1. Executive Summary
2. Subject Profile
3. Digital Footprint
4. Risk Assessment
5. Timeline of Key Events
6. Evidence Sources
7. Analyst Notes & Caveats

Include appropriate disclaimers about data accuracy and legal use.`,
        },
      ],
    });

    const report = response.content[0].type === "text" ? response.content[0].text : generateMarkdownReport(result);
    return NextResponse.json({ report });
  } catch (err) {
    console.error("Report generation error:", err);
    return NextResponse.json({ report: generateMarkdownReport(result) });
  }
}

function generateMarkdownReport(result: InvestigationResult): string {
  const lines: string[] = [];
  const now = new Date().toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });

  lines.push(`# OpenTrace Intelligence Report`);
  lines.push(`**Generated:** ${now}`);
  lines.push(`**Classification:** UNCLASSIFIED / FOR AUTHORIZED USE ONLY`);
  lines.push("");
  lines.push(`---`);
  lines.push("");
  lines.push(`## Subject`);
  lines.push(`**Query:** \`${result.query}\``);
  lines.push(`**Type:** ${result.queryType}`);
  lines.push(`**Investigation ID:** ${result.id}`);
  lines.push(`**Date:** ${new Date(result.createdAt).toLocaleString()}`);
  lines.push("");
  lines.push(`## Assessment`);
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Overall Confidence | ${(result.overallConfidence * 100).toFixed(0)}% |`);
  lines.push(`| Risk Score | ${result.riskScore ?? 0}/100 |`);
  lines.push(`| Total Findings | ${result.totalFindings} |`);
  lines.push(`| Sources Checked | ${result.sourcesChecked.length} |`);
  lines.push("");

  if (result.aiSummary) {
    lines.push(`## Intelligence Summary`);
    lines.push(result.aiSummary);
    lines.push("");
  }

  if (result.breaches && result.breaches.length > 0) {
    lines.push(`## Breach Exposure (${result.breaches.length})`);
    lines.push(`> ⚠️ This subject has been found in ${result.breaches.length} data breach(es).`);
    lines.push("");
    result.breaches.forEach((b) => {
      lines.push(`### ${b.name}`);
      lines.push(`- **Breach Date:** ${b.breachDate}`);
      lines.push(`- **Accounts Affected:** ${b.pwnCount?.toLocaleString()}`);
      lines.push(`- **Data Exposed:** ${b.dataClasses.join(", ")}`);
      lines.push(`- **Verified:** ${b.isVerified ? "Yes" : "No"}`);
      lines.push("");
    });
  }

  if (result.domains && result.domains.length > 0) {
    lines.push(`## Domain Intelligence`);
    result.domains.forEach((d) => {
      lines.push(`### ${d.domain}`);
      if (d.registrar) lines.push(`- **Registrar:** ${d.registrar}`);
      if (d.registrationDate) lines.push(`- **Registered:** ${d.registrationDate}`);
      if (d.expirationDate) lines.push(`- **Expires:** ${d.expirationDate}`);
      if (d.registrant?.name) lines.push(`- **Registrant:** ${d.registrant.name}`);
      if (d.registrant?.org) lines.push(`- **Organization:** ${d.registrant.org}`);
      if (d.nameservers?.length) lines.push(`- **Nameservers:** ${d.nameservers.join(", ")}`);
      lines.push("");
    });
  }

  if (result.companies && result.companies.length > 0) {
    lines.push(`## Company Records (${result.companies.length})`);
    result.companies.slice(0, 10).forEach((c) => {
      lines.push(`### ${c.name}`);
      if (c.jurisdiction) lines.push(`- **Jurisdiction:** ${c.jurisdiction}`);
      if (c.status) lines.push(`- **Status:** ${c.status}`);
      if (c.incorporationDate) lines.push(`- **Incorporated:** ${c.incorporationDate}`);
      if (c.opencorporatesUrl) lines.push(`- **Source:** [OpenCorporates](${c.opencorporatesUrl})`);
      lines.push("");
    });
  }

  lines.push(`## Sources`);
  result.sourcesChecked.forEach((s) => lines.push(`- ${s}`));
  lines.push("");

  lines.push(`---`);
  lines.push(`*This report was generated by OpenTrace. All data sourced from publicly available information and licensed datasets. Users are responsible for compliance with applicable laws. This report does not constitute legal advice.*`);

  return lines.join("\n");
}
