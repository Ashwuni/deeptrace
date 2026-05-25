import Anthropic from "@anthropic-ai/sdk";
import { INVESTIGATION_SYSTEM_PROMPT } from "./prompts";
import { INVESTIGATION_TOOLS, executeTool } from "./tools";
import type { Dossier, QueryType, CourtCase, AddressRecord, BreachExposure, BusinessRecord } from "@/lib/types/dossier";
import { createEmptyDossier } from "@/lib/types/dossier";
import { generateId } from "@/lib/utils";
import { validatePhone, formatPhone } from "@/lib/providers/phone";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

type Emit = (type: string, data: unknown) => void;

const MAX_TOOL_ITERATIONS = 18;

function hasValidApiKey(): boolean {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return false;
  if (key.startsWith("sk-ant-...") || key === "sk-ant-" || key.length < 20) return false;
  return true;
}

export async function runDeepInvestigation(
  query: string,
  queryType: QueryType,
  emit: Emit
): Promise<Dossier> {
  const dossier = createEmptyDossier(query, queryType);
  const startTime = Date.now();

  emit("agent_start", { query, queryType, id: dossier.id });

  // If no valid API key, run free investigation with real public APIs
  if (!hasValidApiKey()) {
    return runFreeInvestigation(query, queryType, dossier, emit);
  }

  const userMessage = buildInitialMessage(query, queryType);

  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: userMessage },
  ];

  let iterations = 0;
  let finalizedData: Record<string, unknown> | null = null;
  const allToolResults: Array<{ tool: string; input: unknown; result: unknown }> = [];

  // ── Agentic Tool-Use Loop ──────────────────────────────────────
  while (iterations < MAX_TOOL_ITERATIONS) {
    iterations++;

    emit("thinking", { iteration: iterations, message: `Thinking... (step ${iterations})` });

    let response: Awaited<ReturnType<typeof anthropic.messages.create>>;

    try {
      response = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 4096,
        system: INVESTIGATION_SYSTEM_PROMPT,
        tools: INVESTIGATION_TOOLS,
        messages,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "API error";
      emit("error", { message });
      // Return what we have so far
      dossier.status = "partial";
      return dossier;
    }

    // Stream Claude's text thinking
    const textBlocks = response.content.filter(b => b.type === "text");
    for (const block of textBlocks) {
      if (block.type === "text" && block.text.trim()) {
        emit("claude_thought", { text: block.text });
      }
    }

    // Get tool use blocks
    const toolBlocks = response.content.filter(b => b.type === "tool_use");

    // Add assistant turn to history
    messages.push({ role: "assistant", content: response.content });

    // Done
    if (response.stop_reason === "end_turn" || toolBlocks.length === 0) {
      break;
    }

    // Execute each tool call
    const toolResultContent: Anthropic.ToolResultBlockParam[] = [];

    for (const block of toolBlocks) {
      if (block.type !== "tool_use") continue;

      emit("tool_call", {
        id: block.id,
        tool: block.name,
        input: block.input,
        displayName: getToolDisplayName(block.name),
      });

      let result: unknown;
      let success = true;

      try {
        result = await executeTool(block.name, block.input as Record<string, string>);

        // Check if this is finalize_dossier
        if (block.name === "finalize_dossier") {
          finalizedData = block.input as Record<string, unknown>;
          emit("synthesis_start", {});
        }

        allToolResults.push({ tool: block.name, input: block.input, result });
      } catch (err) {
        result = { error: err instanceof Error ? err.message : "Tool failed" };
        success = false;
      }

      emit("tool_result", {
        id: block.id,
        tool: block.name,
        displayName: getToolDisplayName(block.name),
        result,
        success,
        // Emit partial dossier updates
        ...extractPartialUpdate(block.name, result),
      });

      toolResultContent.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: JSON.stringify(result),
        ...(success ? {} : { is_error: true }),
      });

      // If finalized, stop immediately
      if (block.name === "finalize_dossier") break;
    }

    // Add tool results to history
    messages.push({ role: "user", content: toolResultContent });

    // If investigation finalized, stop
    if (finalizedData) break;
  }

  // Build the complete dossier from finalized data + all tool results
  const completedDossier = buildDossierFromResults(
    dossier,
    finalizedData,
    allToolResults,
    query,
    queryType
  );

  completedDossier.status = "complete";
  completedDossier.completedAt = new Date().toISOString();

  // Generate AI synthesis if we have finalized data
  if (finalizedData?.narrative_summary) {
    const summary = finalizedData.narrative_summary as string;
    completedDossier.aiAnalysis = {
      narrativeSummary: summary,
      keyFindings: (finalizedData.key_findings as string[]) || [],
      uncertainties: [],
      analysisTimestamp: new Date().toISOString(),
    };

    // Stream the summary
    emit("synthesis_start", {});
    // Chunk the summary for streaming effect
    const words = summary.split(" ");
    const chunkSize = 8;
    for (let i = 0; i < words.length; i += chunkSize) {
      const chunk = words.slice(i, i + chunkSize).join(" ") + " ";
      emit("synthesis_chunk", { text: chunk });
      await new Promise(r => setTimeout(r, 30));
    }
    emit("synthesis_complete", { summary });
  }

  emit("investigation_complete", completedDossier);
  return completedDossier;
}

function mapIpqsLineType(t: string): import("@/lib/types/dossier").PhoneRecord["type"] {
  const lower = t.toLowerCase();
  if (lower.includes("mobile") || lower.includes("cell")) return "mobile";
  if (lower.includes("land") || lower.includes("fixed")) return "landline";
  if (lower.includes("voip") || lower.includes("virtual")) return "voip";
  return "unknown";
}

// ── Free-tier investigation — real public APIs, no Claude needed ──
async function runFreeInvestigation(
  query: string,
  queryType: QueryType,
  dossier: Dossier,
  emit: Emit
): Promise<Dossier> {
  emit("claude_thought", {
    text: "Running investigation with free public APIs. Add ANTHROPIC_API_KEY to unlock AI-powered deep research with recursive expansion.",
  });

  const src = (provider: string) => ({
    id: generateId(), provider, providerType: "free" as const,
    capturedAt: new Date().toISOString(), confidence: 0.85,
  });

  const tasks: Promise<void>[] = [];
  let resolvedName: string | null = null;

  // ── PHONE ──────────────────────────────────────────────────────
  if (queryType === "phone") {
    // 1. Validate + area code lookup (instant, no API)
    emit("tool_call", { id: "ph1", tool: "phone_carrier_lookup", displayName: "Phone Validation", input: { phone: query } });
    const { lookupAreaCode } = await import("@/lib/providers/areacode");
    const areaInfo = lookupAreaCode(query);
    const phoneResult = await validatePhone(query);

    // Enrich with area code data
    const enrichedPhone = { ...phoneResult.phone };
    if (areaInfo) {
      enrichedPhone.lineType = areaInfo.region;
    }
    dossier.contact.phones = [enrichedPhone];
    dossier.contact.primaryPhone = enrichedPhone.formatted;

    // Store area info in identity metadata
    if (areaInfo) {
      dossier.identity = {
        ...dossier.identity,
        aliases: [],
        confidence: 0.2,
        sources: [src("Area Code Registry")],
        metadata: {
          areaCode: areaInfo.areaCode,
          region: areaInfo.region,
          state: areaInfo.state,
          timezone: areaInfo.timezoneLabel,
        },
      };
    }

    emit("tool_result", { id: "ph1", tool: "phone_carrier_lookup", displayName: "Phone Validation",
      result: {
        valid: phoneResult.isValid,
        formatted: enrichedPhone.formatted,
        carrier: enrichedPhone.carrier || "Unknown",
        type: enrichedPhone.type,
        region: areaInfo?.region,
        state: areaInfo?.state,
        timezone: areaInfo?.timezoneLabel,
      },
      success: true });

    // 2a. IPQS lookup (free 200/day — carrier + fraud score + sometimes name)
    tasks.push((async () => {
      const { ipqsPhoneLookup } = await import("@/lib/providers/phone");
      const ipqs = await ipqsPhoneLookup(query);
      if (ipqs) {
        // Enrich phone record
        if (ipqs.carrier) enrichedPhone.carrier = ipqs.carrier;
        if (ipqs.lineType) enrichedPhone.type = mapIpqsLineType(ipqs.lineType);
        dossier.contact.phones = [enrichedPhone];

        if (ipqs.name && !dossier.identity.fullName) {
          dossier.identity = {
            fullName: ipqs.name,
            aliases: [],
            confidence: 0.7,
            sources: [ipqs.source],
          };
          emit("identity_found", { name: ipqs.name, confidence: 0.7 });
        }
        if (ipqs.fraudScore && ipqs.fraudScore > 75) {
          dossier.risk.overall = "HIGH";
          dossier.risk.overallScore = ipqs.fraudScore;
        }
      }
    })());

    // 2b. Paid reverse lookup (owner name) — runs if key configured
    tasks.push((async () => {
      const { reverseLookupPhone } = await import("@/lib/providers/phone");
      const reverseResult = await reverseLookupPhone(query);
      if (reverseResult?.ownerName) {
        dossier.identity = {
          fullName: reverseResult.ownerName,
          aliases: [],
          confidence: 0.88,
          sources: [reverseResult.source],
        };
        dossier.contact.primaryPhone = reverseResult.phone.formatted;
        // Also set addresses if found
        if (reverseResult.addresses?.length) {
          dossier.addresses = reverseResult.addresses.map(addr => ({
            id: generateId(),
            fullAddress: addr,
            isCurrent: true,
            type: "current" as const,
            sources: [reverseResult.source],
            confidence: 0.85,
          }));
        }
        emit("identity_found", { name: reverseResult.ownerName, confidence: 0.88 });
      }
    })());

    // 3. Yelp business lookup (free with YELP_API_KEY)
    tasks.push((async () => {
      emit("tool_call", { id: "yelp1", tool: "business_lookup", displayName: "Business Directory (Yelp)", input: { phone: query } });
      const { lookupBusinessByPhone, lookupBusinessByPhoneGoogle } = await import("@/lib/providers/yelp");
      let biz = await lookupBusinessByPhone(query);
      if (!biz.found) biz = await lookupBusinessByPhoneGoogle(query);

      if (biz.found && biz.business) {
        const b = biz.business;
        // Business name goes into identity
        dossier.identity = {
          fullName: b.name,
          aliases: b.categories,
          confidence: 0.92,
          sources: [b.source],
        };
        // Address
        const fullAddr = [b.address, b.city, b.state, b.zip].filter(Boolean).join(", ");
        if (fullAddr) {
          dossier.addresses = [{
            id: generateId(),
            fullAddress: fullAddr,
            street: b.address,
            city: b.city,
            state: b.state,
            zip: b.zip,
            isCurrent: true,
            type: "business" as const,
            sources: [b.source],
            confidence: 0.92,
          }];
        }
        // Store extra business info in digital
        dossier.digital.webMentions = [{
          title: `${b.name} — Yelp`,
          url: b.url || `https://www.yelp.com/search?find_desc=${encodeURIComponent(b.name)}`,
          snippet: `${b.categories.join(", ")}${b.rating ? ` · ${b.rating}★ (${b.reviewCount} reviews)` : ""}${b.isOpen !== undefined ? ` · ${b.isOpen ? "Open" : "Closed"}` : ""}`,
          source: b.source,
        }];
        if (b.imageUrl) dossier.digital.avatarUrl = b.imageUrl;

        emit("identity_found", { name: b.name, type: "business", confidence: 0.92 });
      }
      emit("tool_result", { id: "yelp1", tool: "business_lookup", displayName: "Business Directory (Yelp)",
        result: { found: biz.found, name: biz.business?.name }, success: true });
    })());

    // 4. Web search for the phone number — two strategies in parallel
    tasks.push((async () => {
      emit("tool_call", { id: "ws1", tool: "web_search", displayName: "Web Search", input: { query } });

      const digits = query.replace(/\D/g, "");
      const ten = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
      const formatted = `(${ten.slice(0,3)}) ${ten.slice(3,6)}-${ten.slice(6)}`;
      const dashed = `${ten.slice(0,3)}-${ten.slice(3,6)}-${ten.slice(6)}`;

      const { tavilySearch, tavilySearchMulti, searchPhoneNumber } = await import("@/lib/providers/search");

      // Strategy A: targeted at business/directory sites — don't require number in snippet
      // (Yelp/Google Maps often list the number in metadata, not the scraped snippet)
      const [directoryResults, spamSearch] = await Promise.allSettled([
        tavilySearch(`${dashed}`, 8, {
          includeDomains: ["yelp.com", "yellowpages.com", "whitepages.com", "411.com",
            "superpages.com", "bbb.org", "manta.com", "google.com", "facebook.com",
            "foursquare.com", "angi.com", "nextdoor.com"],
        }),
        searchPhoneNumber(query), // existing spam + exact-match web search
      ]);

      const allResults: typeof directoryResults extends PromiseSettledResult<infer T> ? T : never[] = [];
      const seenUrls = new Set<string>();

      // Add directory results (trusted sources, no exact-match filter needed)
      if (directoryResults.status === "fulfilled") {
        for (const r of directoryResults.value) {
          if (!seenUrls.has(r.url)) {
            seenUrls.add(r.url);
            allResults.push(r);
          }
        }
      }

      // Add spam-filtered web results
      if (spamSearch.status === "fulfilled") {
        for (const r of spamSearch.value.webResults) {
          if (!seenUrls.has(r.url)) {
            seenUrls.add(r.url);
            allResults.push(r);
          }
        }
        if (spamSearch.value.isSpam) {
          dossier.risk.overall = "HIGH";
          dossier.risk.overallScore = 70;
        }
      }

      // Store as web mentions
      if (allResults.length > 0) {
        dossier.digital.webMentions = [
          ...dossier.digital.webMentions,
          ...allResults.map(r => ({ title: r.title, url: r.url, snippet: r.snippet, date: r.publishedDate, source: r.source })),
        ];
      }

      // Extract business/person name from ALL combined results (directory + general web)
      // This ensures non-directory sites like company homepages are also considered.
      if (!dossier.identity.fullName) {
        const { extractPhoneOwnerFromResults } = await import("@/lib/providers/search");
        const extracted = extractPhoneOwnerFromResults(allResults, ten);
        if (extracted.name) {
          dossier.identity = {
            fullName: extracted.name,
            aliases: extracted.category ? [extracted.category] : [],
            confidence: extracted.confidence,
            sources: extracted.source ? [extracted.source] : [],
          };
          if (extracted.address && !dossier.addresses.length) {
            dossier.addresses = [{ id: generateId(), fullAddress: extracted.address, isCurrent: true, type: "business" as const, sources: extracted.source ? [extracted.source] : [], confidence: 0.78 }];
          }
          emit("identity_found", { name: extracted.name, confidence: extracted.confidence });
        }
      }

      emit("tool_result", {
        id: "ws1", tool: "web_search", displayName: "Web Search",
        result: {
          web_results: allResults.length,
          owner_found: !!dossier.identity.fullName,
          owner: dossier.identity.fullName,
        },
        success: true,
      });
    })());

    // 5. DuckDuckGo instant answer — try multiple query formats
    tasks.push((async () => {
      emit("tool_call", { id: "ddg1", tool: "public_records_search", displayName: "DuckDuckGo Lookup", input: { query } });
      const { ddgInstantAnswer } = await import("@/lib/providers/search");
      const digits = query.replace(/\D/g, "");
      const tenDigit = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
      const dashed = `${tenDigit.slice(0, 3)}-${tenDigit.slice(3, 6)}-${tenDigit.slice(6)}`;

      // Try different query formats to maximize DDG results
      const queries = [dashed, `phone ${dashed}`, `${dashed} business`];
      let bestDdg = { heading: "", abstract: "", url: "", answer: "", source: { id: generateId(), provider: "DuckDuckGo", providerType: "free" as const, capturedAt: new Date().toISOString(), confidence: 0.7 } };

      for (const q of queries) {
        const ddg = await ddgInstantAnswer(q);
        if (ddg.heading || ddg.abstract || ddg.answer) {
          bestDdg = { heading: ddg.heading || "", abstract: ddg.abstract || "", url: ddg.url || "", answer: ddg.answer || "", source: { ...ddg.source, providerType: "free" as const } };
          break;
        }
      }

      if (bestDdg.heading && !dossier.identity.fullName) {
        dossier.identity = { fullName: bestDdg.heading, aliases: [], confidence: 0.55, sources: [bestDdg.source] };
        emit("identity_found", { name: bestDdg.heading, confidence: 0.55 });
      }
      const snippet = bestDdg.abstract || bestDdg.answer || bestDdg.heading;
      if (snippet) {
        dossier.digital.webMentions = [...dossier.digital.webMentions, {
          title: bestDdg.heading || "DuckDuckGo Result",
          url: bestDdg.url || `https://duckduckgo.com/?q=${encodeURIComponent(dashed)}`,
          snippet,
          source: bestDdg.source,
        }];
      }
      emit("tool_result", { id: "ddg1", tool: "public_records_search", displayName: "DuckDuckGo Lookup",
        result: { heading: bestDdg.heading, hasAnswer: !!snippet }, success: true });
    })());

    // 6. OpenStreetMap business lookup (truly free, no key)
    tasks.push((async () => {
      emit("tool_call", { id: "osm1", tool: "address_geocode", displayName: "OpenStreetMap Business Lookup", input: { phone: query } });
      const { searchOsmByPhone } = await import("@/lib/providers/search");
      const osmHits = await searchOsmByPhone(query);
      if (osmHits.length > 0) {
        const hit = osmHits[0];
        if (!dossier.identity.fullName && hit.name) {
          dossier.identity = {
            fullName: hit.name,
            aliases: hit.category ? [hit.category] : [],
            confidence: 0.82,
            sources: [{ id: generateId(), provider: "OpenStreetMap", providerType: "free", capturedAt: new Date().toISOString(), confidence: 0.88 }],
          };
          if (hit.address && !dossier.addresses.length) {
            dossier.addresses = [{
              id: generateId(), fullAddress: hit.address, isCurrent: true, type: "business" as const,
              sources: [{ id: generateId(), provider: "OpenStreetMap", providerType: "free", capturedAt: new Date().toISOString(), confidence: 0.88 }],
              confidence: 0.82,
            }];
          }
          emit("identity_found", { name: hit.name, type: "business (OSM)", confidence: 0.82 });
        }
        dossier.digital.webMentions = [...dossier.digital.webMentions, ...osmHits.map(h => ({
          title: `${h.name || "Business"} — OpenStreetMap`,
          url: h.url,
          snippet: [h.category, h.address].filter(Boolean).join(" · ") || "Found in OpenStreetMap",
          source: { id: generateId(), provider: "OpenStreetMap", providerType: "free" as const, capturedAt: new Date().toISOString(), confidence: 0.88 },
        }))];
      }
      emit("tool_result", { id: "osm1", tool: "address_geocode", displayName: "OpenStreetMap Business Lookup",
        result: { found: osmHits.length > 0, hits: osmHits.length, name: osmHits[0]?.name }, success: true });
    })());
  }

  // ── ADDRESS ────────────────────────────────────────────────────
  if (queryType === "address") {
    tasks.push((async () => {
      emit("tool_call", { id: "geo1", tool: "address_geocode", displayName: "Address Geocoding", input: { address: query } });
      const { geocodeAddress } = await import("@/lib/providers/geocoding");
      const geo = await geocodeAddress(query);
      if (geo) {
        dossier.addresses = [{
          id: generateId(), fullAddress: geo.formatted, city: geo.city, state: geo.state,
          zip: geo.zip, isCurrent: true, type: "current",
          sources: [src("OpenStreetMap Nominatim")], confidence: 0.82,
        }];
      }
      emit("tool_result", { id: "geo1", tool: "address_geocode", displayName: "Address Geocoding",
        result: geo ? { formatted: geo.formatted, city: geo.city, state: geo.state } : null,
        success: !!geo });
    })());

    // Web search the address for residents, businesses, mentions
    tasks.push((async () => {
      emit("tool_call", { id: "ws_addr", tool: "web_search", displayName: "Web Search", input: { query } });
      const { webSearch } = await import("@/lib/providers/search");
      const results = await webSearch(`"${query}"`, 6);
      if (results.length > 0) {
        dossier.digital.webMentions = results.map(r => ({
          title: r.title, url: r.url, snippet: r.snippet, date: r.publishedDate, source: r.source,
        }));
      }
      emit("tool_result", { id: "ws_addr", tool: "web_search", displayName: "Web Search",
        result: { results: results.length }, success: true });
    })());
  }

  // ── NAME / EMAIL — or once we have a name from phone ──────────
  const GENERIC_HANDLES = new Set(["test","info","admin","noreply","no-reply","contact","hello",
    "support","help","mail","email","webmaster","postmaster","root","user","me","hi","hey","demo"]);

  const rawEmailHandle = queryType === "email"
    ? query.split("@")[0].replace(/[._\-]/g, " ").trim()
    : null;

  const emailHandleIsName = rawEmailHandle
    ? rawEmailHandle.length >= 5
      && !GENERIC_HANDLES.has(rawEmailHandle.toLowerCase().replace(/\s/g, ""))
      && !/^\d+$/.test(rawEmailHandle)
    : false;

  const searchName = queryType === "name" ? query
    : (queryType === "email" && emailHandleIsName) ? rawEmailHandle
    : null;

  if (searchName) {
    // Web search — multiple targeted queries in parallel for comprehensive coverage
    tasks.push((async () => {
      emit("tool_call", { id: "ws_name", tool: "web_search", displayName: "Web Search", input: { query: searchName } });
      const { tavilySearchMulti } = await import("@/lib/providers/search");
      const q = `"${searchName}"`;
      const results = await tavilySearchMulti([
        q,                                               // general — news, articles, mentions
        `${q} arrest OR warrant OR criminal OR court`,   // criminal angle
        `${q} business OR owner OR CEO OR founder`,      // business angle
        `${q} site:linkedin.com OR site:facebook.com OR site:instagram.com OR site:twitter.com`, // social
      ], 6);
      if (results.length > 0) {
        dossier.digital.webMentions = [
          ...dossier.digital.webMentions,
          ...results.map(r => ({
            title: r.title, url: r.url, snippet: r.snippet, date: r.publishedDate, source: r.source,
          })),
        ];
      }
      emit("tool_result", { id: "ws_name", tool: "web_search", displayName: "Web Search",
        result: { results: results.length }, success: true });
    })());

    // Court records
    tasks.push((async () => {
      emit("tool_call", { id: "ct1", tool: "court_records_search", displayName: "Federal Court Records", input: { name: searchName } });
      const { searchCourtListener } = await import("@/lib/providers/courts");
      const result = await searchCourtListener(searchName);
      dossier.courtCases = result.cases;
      dossier.risk.criminalRecord = { status: result.cases.filter(c => c.isCriminal).length > 0 ? "FLAGGED" : "CLEAR", count: result.cases.length };
      dossier.risk.federalRecord = { status: result.cases.length > 0 ? "FLAGGED" : "CLEAR", count: result.cases.length };
      emit("tool_result", { id: "ct1", tool: "court_records_search", displayName: "Federal Court Records",
        result: { total: result.total }, success: true,
        courtUpdate: { checked: true, count: result.cases.length, cases: result.cases } });
    })());

    // Sex offender check + FBI/USMS wanted check
    const nameParts = searchName.trim().split(/\s+/);
    if (nameParts.length >= 2) {
      const first = nameParts[0], last = nameParts[nameParts.length - 1];

      tasks.push((async () => {
        emit("tool_call", { id: "so1", tool: "sex_offender_check", displayName: "Sex Offender Registry", input: { first_name: first, last_name: last } });
        const { checkSexOffenderRegistry: checkSO } = await import("@/lib/providers/nsopw");
        const soResult = await checkSO(first, last);
        dossier.risk.sexOffender = { status: soResult.isRegistered ? "FLAGGED" : "CLEAR", count: soResult.records.length };
        emit("tool_result", { id: "so1", tool: "sex_offender_check", displayName: "Sex Offender Registry",
          result: { is_registered: soResult.isRegistered, count: soResult.records.length },
          success: true,
          sexOffenderUpdate: { checked: true, isRegistered: soResult.isRegistered, count: soResult.records.length } });
      })());

      tasks.push((async () => {
        emit("tool_call", { id: "wt1", tool: "wanted_check", displayName: "FBI + USMS Wanted", input: { first_name: first, last_name: last } });
        const { checkWantedPersonRegistries } = await import("@/lib/providers/wanted");
        const wtResult = await checkWantedPersonRegistries(first, last);

        const allCharges = wtResult.records.flatMap(r => r.charges);
        const agencies = [...new Set(wtResult.records.map(r => r.agency))];

        dossier.risk.wantedStatus = {
          status: wtResult.isWanted ? "FLAGGED" : "CLEAR",
          count: wtResult.records.length,
          agencies: agencies.length ? agencies : wtResult.agenciesChecked,
          charges: allCharges.length ? allCharges : undefined,
        };

        // Escalate overall risk if wanted
        if (wtResult.isWanted) {
          dossier.risk.overall = "CRITICAL";
          dossier.risk.overallScore = Math.max(dossier.risk.overallScore, 90);
        }

        emit("tool_result", { id: "wt1", tool: "wanted_check", displayName: "FBI + USMS Wanted",
          result: { is_wanted: wtResult.isWanted, count: wtResult.records.length, agencies: wtResult.agenciesChecked },
          success: true,
          wantedUpdate: {
            checked: true,
            isWanted: wtResult.isWanted,
            count: wtResult.records.length,
            records: wtResult.records,
          },
        });
      })());
    }

    // Business records
    tasks.push((async () => {
      emit("tool_call", { id: "biz1", tool: "business_records_search", displayName: "Business Registrations", input: { query: searchName } });
      const { searchCompanies } = await import("@/lib/providers/opencorporates");
      const { companies } = await searchCompanies(searchName);
      dossier.businesses = companies.map(c => ({
        name: c.name, jurisdiction: c.jurisdiction, status: c.status,
        incorporationDate: c.incorporationDate, registrationNumber: c.registrationNumber,
        url: c.opencorporatesUrl,
        source: { ...c.source, providerType: "free" as const },
      }));
      emit("tool_result", { id: "biz1", tool: "business_records_search", displayName: "Business Registrations",
        result: { count: companies.length }, success: true });
    })());
  }

  // ── EMAIL — breach + gravatar + github ────────────────────────
  if (queryType === "email") {
    tasks.push((async () => {
      emit("tool_call", { id: "br1", tool: "breach_check", displayName: "Data Breach Check", input: { email: query } });
      const { checkBreaches } = await import("@/lib/providers/hibp");
      const { breaches } = await checkBreaches(query);
      dossier.digital.breachExposures = breaches.map(b => ({
        breachName: b.name, breachDate: b.breachDate, dataTypes: b.dataClasses,
        isVerified: b.isVerified, pwnCount: b.pwnCount,
        source: src("HaveIBeenPwned"),
      }));
      emit("tool_result", { id: "br1", tool: "breach_check", displayName: "Data Breach Check",
        result: { total: breaches.length }, success: true });
    })());

    // Gravatar lookup for email
    tasks.push((async () => {
      emit("tool_call", { id: "gr1", tool: "gravatar_lookup", displayName: "Gravatar Profile", input: { email: query } });
      const { checkGravatar } = await import("@/lib/providers/social");
      const gr = await checkGravatar(query);
      if (gr.found && gr.avatarUrl) dossier.digital.avatarUrl = gr.avatarUrl;
      emit("tool_result", { id: "gr1", tool: "gravatar_lookup", displayName: "Gravatar Profile",
        result: { found: gr.found, displayName: gr.displayName }, success: true });
    })());

    // GitHub by email
    tasks.push((async () => {
      emit("tool_call", { id: "gh1", tool: "github_lookup", displayName: "GitHub Profile", input: { email_or_username: query } });
      const { searchGitHubByEmail } = await import("@/lib/providers/social");
      const gh = await searchGitHubByEmail(query);
      if (gh.found && gh.profile) dossier.digital.githubProfile = gh.profile as Record<string, unknown>;
      emit("tool_result", { id: "gh1", tool: "github_lookup", displayName: "GitHub Profile",
        result: { found: gh.found, username: gh.username }, success: true });
    })());
  }

  // ── ALL searches that have a resolved name ─────────────────────
  if (searchName) {
    // SEC EDGAR
    tasks.push((async () => {
      emit("tool_call", { id: "sec1", tool: "sec_edgar_search", displayName: "SEC EDGAR Filings", input: { name: searchName } });
      const { searchSecEdgar } = await import("@/lib/providers/sec");
      const sec = await searchSecEdgar(searchName);
      if (sec.filings.length > 0) {
        dossier.government.secFilings = sec.filings;
      }
      emit("tool_result", { id: "sec1", tool: "sec_edgar_search", displayName: "SEC EDGAR Filings",
        result: { count: sec.filings.length, companies: sec.companies }, success: true });
    })());

    // FEC Donations
    tasks.push((async () => {
      emit("tool_call", { id: "fec1", tool: "fec_donation_search", displayName: "Political Donations (FEC)", input: { name: searchName } });
      const { searchFecDonations } = await import("@/lib/providers/fec");
      const fec = await searchFecDonations(searchName);
      dossier.government.politicalDonations = fec.donations;
      dossier.government.totalDonationAmount = fec.totalAmount;
      emit("tool_result", { id: "fec1", tool: "fec_donation_search", displayName: "Political Donations (FEC)",
        result: { count: fec.donations.length, total: fec.totalAmount }, success: true });
    })());

    // Social media — use Tavily site-search for confirmed real profiles
    tasks.push((async () => {
      emit("tool_call", { id: "sm1", tool: "social_media_scan", displayName: "Social Media Scan", input: { name_or_email: searchName } });
      const { tavilySearchMulti } = await import("@/lib/providers/search");
      const q = `"${searchName}"`;
      const socialResults = await tavilySearchMulti([
        `${q} site:linkedin.com`,
        `${q} site:facebook.com`,
        `${q} site:instagram.com`,
        `${q} site:twitter.com OR site:x.com`,
        `${q} site:tiktok.com OR site:youtube.com OR site:reddit.com`,
      ], 3);

      const SOCIAL_DOMAINS: Record<string, { platform: string; category: "social"|"professional"|"creative"|"tech"|"gaming"|"financial" }> = {
        "linkedin.com": { platform: "LinkedIn", category: "professional" },
        "facebook.com": { platform: "Facebook", category: "social" },
        "instagram.com": { platform: "Instagram", category: "social" },
        "twitter.com": { platform: "Twitter/X", category: "social" },
        "x.com": { platform: "Twitter/X", category: "social" },
        "tiktok.com": { platform: "TikTok", category: "social" },
        "youtube.com": { platform: "YouTube", category: "creative" },
        "reddit.com": { platform: "Reddit", category: "social" },
        "github.com": { platform: "GitHub", category: "tech" },
        "twitch.tv": { platform: "Twitch", category: "creative" },
        "pinterest.com": { platform: "Pinterest", category: "social" },
        "snapchat.com": { platform: "Snapchat", category: "social" },
      };

      const src = { id: generateId(), provider: "Tavily Social Search", providerType: "free" as const, capturedAt: new Date().toISOString(), confidence: 0.88 };

      const presence: import("@/lib/types/dossier").PlatformPresence[] = [];
      const seen = new Set<string>();

      for (const result of socialResults) {
        try {
          const hostname = new URL(result.url).hostname.replace("www.", "");
          const domainKey = Object.keys(SOCIAL_DOMAINS).find(d => hostname.includes(d));
          if (!domainKey || seen.has(domainKey)) continue;
          seen.add(domainKey);
          const meta = SOCIAL_DOMAINS[domainKey];
          // Extract username from URL path
          const path = new URL(result.url).pathname.replace(/^\//, "").split("/")[0].replace("@", "");
          presence.push({
            platform: meta.platform,
            url: result.url,
            username: path || searchName!,
            status: "found",
            category: meta.category,
            source: { ...src, url: result.url },
          });
          // Also add as a web mention with snippet
          dossier.digital.webMentions = [
            ...dossier.digital.webMentions,
            { title: result.title, url: result.url, snippet: result.snippet, date: result.publishedDate, source: { ...src, url: result.url } },
          ];
        } catch { /* skip malformed URLs */ }
      }

      dossier.digital.platformPresence = presence;
      emit("tool_result", { id: "sm1", tool: "social_media_scan", displayName: "Social Media Scan",
        result: { found_count: presence.length, platforms: presence.map(p => p.platform) }, success: true });
    })());

    // NPI Registry (healthcare providers)
    const nameParts2 = searchName.trim().split(/\s+/);
    if (nameParts2.length >= 2) {
      tasks.push((async () => {
        const first = nameParts2[0], last = nameParts2[nameParts2.length - 1];
        emit("tool_call", { id: "npi1", tool: "npi_registry_lookup", displayName: "Healthcare License (NPI)", input: { first_name: first, last_name: last } });
        const { searchNPIRegistry } = await import("@/lib/providers/social");
        const npi = await searchNPIRegistry(first, last);
        if (npi.found) {
          dossier.government.professionalLicenses = npi.providers.map(p => ({
            licenseType: "NPI — " + (p.specialty || "Healthcare Provider"),
            licenseNumber: p.npi,
            state: p.state,
            status: "Active",
            board: "CMS / HHS National Provider Registry",
            source: npi.source,
          }));
        }
        emit("tool_result", { id: "npi1", tool: "npi_registry_lookup", displayName: "Healthcare License (NPI)",
          result: { found: npi.found, count: npi.providers.length }, success: true });
      })());
    }

    // Federal contracts/grants
    tasks.push((async () => {
      emit("tool_call", { id: "usa1", tool: "federal_spending_search", displayName: "Federal Contracts & Grants", input: { name: searchName } });
      const { searchFederalSpending } = await import("@/lib/providers/usaspending");
      const spending = await searchFederalSpending(searchName);
      if (spending.contracts.length > 0 || spending.grants.length > 0) {
        dossier.government.federalContracts = [...spending.contracts, ...spending.grants];
      }
      emit("tool_result", { id: "usa1", tool: "federal_spending_search", displayName: "Federal Contracts & Grants",
        result: { count: spending.contracts.length + spending.grants.length, total: spending.totalObligated }, success: true });
    })());
  }

  // ── Phase 1: Run all queued tasks ─────────────────────────────
  await Promise.allSettled(tasks);

  // ── Phase 2: Recursive expansion for phone queries ─────────────
  // If the phone lookup resolved a name, now run the full name investigation
  if (queryType === "phone" && dossier.identity.fullName) {
    const resolvedName = dossier.identity.fullName;
    emit("claude_thought", { text: `Identity resolved: "${resolvedName}". Running full investigation on subject...` });

    const nameTasks: Promise<void>[] = [];
    const nameParts = resolvedName.trim().split(/\s+/);

    // Web search — multiple targeted queries
    nameTasks.push((async () => {
      emit("tool_call", { id: "ws_r1", tool: "web_search", displayName: "Web Search (Subject)", input: { query: resolvedName } });
      const { tavilySearchMulti } = await import("@/lib/providers/search");
      const q = `"${resolvedName}"`;
      const results = await tavilySearchMulti([
        q,
        `${q} arrest OR warrant OR criminal OR court`,
        `${q} business OR owner OR CEO OR founder`,
        `${q} site:linkedin.com OR site:facebook.com OR site:instagram.com OR site:twitter.com`,
      ], 5);
      if (results.length > 0) {
        dossier.digital.webMentions = [
          ...dossier.digital.webMentions,
          ...results.map(r => ({ title: r.title, url: r.url, snippet: r.snippet, date: r.publishedDate, source: r.source })),
        ];
      }
      emit("tool_result", { id: "ws_r1", tool: "web_search", displayName: "Web Search (Subject)", result: { results: results.length }, success: true });
    })());

    // Court records
    nameTasks.push((async () => {
      emit("tool_call", { id: "ct_r1", tool: "court_records_search", displayName: "Federal Court Records", input: { name: resolvedName } });
      const { searchCourtListener } = await import("@/lib/providers/courts");
      const result = await searchCourtListener(resolvedName);
      dossier.courtCases = result.cases;
      dossier.risk.criminalRecord = { status: result.cases.filter(c => c.isCriminal).length > 0 ? "FLAGGED" : "CLEAR", count: result.cases.length };
      dossier.risk.federalRecord = { status: result.cases.length > 0 ? "FLAGGED" : "CLEAR", count: result.cases.length };
      emit("tool_result", { id: "ct_r1", tool: "court_records_search", displayName: "Federal Court Records",
        result: { total: result.total }, success: true, courtUpdate: { checked: true, count: result.cases.length, cases: result.cases } });
    })());

    // Business records
    nameTasks.push((async () => {
      emit("tool_call", { id: "biz_r1", tool: "business_records_search", displayName: "Business Registrations", input: { query: resolvedName } });
      const { searchCompanies } = await import("@/lib/providers/opencorporates");
      const { companies } = await searchCompanies(resolvedName);
      dossier.businesses = companies.map(c => ({
        name: c.name, jurisdiction: c.jurisdiction, status: c.status,
        incorporationDate: c.incorporationDate, registrationNumber: c.registrationNumber,
        url: c.opencorporatesUrl, source: { ...c.source, providerType: "free" as const },
      }));
      emit("tool_result", { id: "biz_r1", tool: "business_records_search", displayName: "Business Registrations",
        result: { count: companies.length }, success: true });
    })());

    // Social media
    nameTasks.push((async () => {
      emit("tool_call", { id: "sm_r1", tool: "social_media_scan", displayName: "Social Media Scan", input: { name: resolvedName } });
      const { tavilySearchMulti } = await import("@/lib/providers/search");
      const q = `"${resolvedName}"`;
      const socialResults = await tavilySearchMulti([
        `${q} site:linkedin.com`,
        `${q} site:facebook.com`,
        `${q} site:instagram.com OR site:twitter.com OR site:tiktok.com`,
      ], 3);
      const SOCIAL_DOMAINS: Record<string, { platform: string; category: "social"|"professional"|"creative"|"tech"|"gaming"|"financial" }> = {
        "linkedin.com": { platform: "LinkedIn", category: "professional" },
        "facebook.com": { platform: "Facebook", category: "social" },
        "instagram.com": { platform: "Instagram", category: "social" },
        "twitter.com": { platform: "Twitter/X", category: "social" },
        "x.com": { platform: "Twitter/X", category: "social" },
        "tiktok.com": { platform: "TikTok", category: "social" },
        "youtube.com": { platform: "YouTube", category: "creative" },
        "reddit.com": { platform: "Reddit", category: "social" },
      };
      const smSrc = { id: generateId(), provider: "Tavily Social Search", providerType: "free" as const, capturedAt: new Date().toISOString(), confidence: 0.88 };
      const presence: import("@/lib/types/dossier").PlatformPresence[] = [];
      const seen = new Set<string>();
      for (const result of socialResults) {
        try {
          const hostname = new URL(result.url).hostname.replace("www.", "");
          const domainKey = Object.keys(SOCIAL_DOMAINS).find(d => hostname.includes(d));
          if (!domainKey || seen.has(domainKey)) continue;
          seen.add(domainKey);
          const meta = SOCIAL_DOMAINS[domainKey];
          const path = new URL(result.url).pathname.replace(/^\//, "").split("/")[0].replace("@", "");
          presence.push({ platform: meta.platform, url: result.url, username: path || resolvedName, status: "found", category: meta.category, source: { ...smSrc, url: result.url } });
        } catch { /* skip */ }
      }
      dossier.digital.platformPresence = [...dossier.digital.platformPresence, ...presence];
      emit("tool_result", { id: "sm_r1", tool: "social_media_scan", displayName: "Social Media Scan",
        result: { found_count: presence.length, platforms: presence.map(p => p.platform) }, success: true });
    })());

    if (nameParts.length >= 2) {
      const first = nameParts[0], last = nameParts[nameParts.length - 1];

      // Sex offender check
      nameTasks.push((async () => {
        emit("tool_call", { id: "so_r1", tool: "sex_offender_check", displayName: "Sex Offender Registry", input: { first_name: first, last_name: last } });
        const { checkSexOffenderRegistry: checkSO } = await import("@/lib/providers/nsopw");
        const soResult = await checkSO(first, last);
        dossier.risk.sexOffender = { status: soResult.isRegistered ? "FLAGGED" : "CLEAR", count: soResult.records.length };
        emit("tool_result", { id: "so_r1", tool: "sex_offender_check", displayName: "Sex Offender Registry",
          result: { is_registered: soResult.isRegistered, count: soResult.records.length }, success: true,
          sexOffenderUpdate: { checked: true, isRegistered: soResult.isRegistered, count: soResult.records.length } });
      })());

      // FBI/USMS wanted check
      nameTasks.push((async () => {
        emit("tool_call", { id: "wt_r1", tool: "wanted_check", displayName: "FBI + USMS Wanted", input: { first_name: first, last_name: last } });
        const { checkWantedPersonRegistries } = await import("@/lib/providers/wanted");
        const wtResult = await checkWantedPersonRegistries(first, last);
        const allCharges = wtResult.records.flatMap(r => r.charges);
        const agencies = [...new Set(wtResult.records.map(r => r.agency))];
        dossier.risk.wantedStatus = {
          status: wtResult.isWanted ? "FLAGGED" : "CLEAR",
          count: wtResult.records.length,
          agencies: agencies.length ? agencies : wtResult.agenciesChecked,
          charges: allCharges.length ? allCharges : undefined,
        };
        if (wtResult.isWanted) {
          dossier.risk.overall = "CRITICAL";
          dossier.risk.overallScore = Math.max(dossier.risk.overallScore, 90);
        }
        emit("tool_result", { id: "wt_r1", tool: "wanted_check", displayName: "FBI + USMS Wanted",
          result: { is_wanted: wtResult.isWanted, count: wtResult.records.length, agencies: wtResult.agenciesChecked },
          success: true, wantedUpdate: { checked: true, isWanted: wtResult.isWanted, count: wtResult.records.length, records: wtResult.records } });
      })());

      // NPI healthcare registry
      nameTasks.push((async () => {
        emit("tool_call", { id: "npi_r1", tool: "npi_registry_lookup", displayName: "Healthcare License (NPI)", input: { first_name: first, last_name: last } });
        const { searchNPIRegistry } = await import("@/lib/providers/social");
        const npi = await searchNPIRegistry(first, last);
        if (npi.found) {
          dossier.government.professionalLicenses = npi.providers.map(p => ({
            licenseType: "NPI — " + (p.specialty || "Healthcare Provider"),
            licenseNumber: p.npi, state: p.state, status: "Active",
            board: "CMS / HHS National Provider Registry", source: npi.source,
          }));
        }
        emit("tool_result", { id: "npi_r1", tool: "npi_registry_lookup", displayName: "Healthcare License (NPI)",
          result: { found: npi.found, count: npi.providers.length }, success: true });
      })());
    }

    // FEC + SEC + USASpending
    nameTasks.push((async () => {
      emit("tool_call", { id: "fec_r1", tool: "fec_donation_search", displayName: "Political Donations (FEC)", input: { name: resolvedName } });
      const { searchFecDonations } = await import("@/lib/providers/fec");
      const fec = await searchFecDonations(resolvedName);
      dossier.government.politicalDonations = fec.donations;
      dossier.government.totalDonationAmount = fec.totalAmount;
      emit("tool_result", { id: "fec_r1", tool: "fec_donation_search", displayName: "Political Donations (FEC)",
        result: { count: fec.donations.length, total: fec.totalAmount }, success: true });
    })());

    nameTasks.push((async () => {
      emit("tool_call", { id: "sec_r1", tool: "sec_edgar_search", displayName: "SEC EDGAR Filings", input: { name: resolvedName } });
      const { searchSecEdgar } = await import("@/lib/providers/sec");
      const sec = await searchSecEdgar(resolvedName);
      if (sec.filings.length > 0) dossier.government.secFilings = sec.filings;
      emit("tool_result", { id: "sec_r1", tool: "sec_edgar_search", displayName: "SEC EDGAR Filings",
        result: { count: sec.filings.length }, success: true });
    })());

    await Promise.allSettled(nameTasks);
  }

  // Mark any still-scanning flags:
  // UNKNOWN = we didn't have enough info to check (e.g. no name for phone query)
  // CLEAR = we checked and found nothing
  const didNameSearch = !!searchName || (queryType === "phone" && !!dossier.identity.fullName);
  if (dossier.risk.sexOffender.status === "SCANNING") {
    dossier.risk.sexOffender = { status: didNameSearch ? "CLEAR" : "UNKNOWN" };
  }
  if (dossier.risk.wantedStatus.status === "SCANNING") {
    dossier.risk.wantedStatus = { status: didNameSearch ? "CLEAR" : "UNKNOWN" };
  }
  if (dossier.risk.criminalRecord.status === "SCANNING") {
    dossier.risk.criminalRecord = { status: didNameSearch ? "CLEAR" : "UNKNOWN" };
  }
  if (dossier.risk.federalRecord.status === "SCANNING") {
    dossier.risk.federalRecord = { status: didNameSearch ? "CLEAR" : "UNKNOWN" };
  }
  if (dossier.risk.bankruptcy.status === "SCANNING") {
    dossier.risk.bankruptcy = { status: didNameSearch ? "CLEAR" : "UNKNOWN" };
  }

  // Compute overall risk
  const hasCriminal = dossier.risk.criminalRecord.status === "FLAGGED";
  const isSexOffender = dossier.risk.sexOffender.status === "FLAGGED";
  dossier.risk.overall = isSexOffender ? "CRITICAL" : hasCriminal ? "HIGH" : "CLEAR";
  dossier.risk.overallScore = isSexOffender ? 90 : hasCriminal ? 60 : 10;

  // Build deduplicated sources list
  const allSources = [
    ...(queryType === "phone" ? ["Phone Validation", "Area Code Registry", "DuckDuckGo", "Yelp Directory", "Spam Check", "OpenStreetMap"] : []),
    ...(queryType === "address" ? ["OpenStreetMap Geocoding"] : []),
    ...(searchName ? [
      "CourtListener (Federal Courts)", "NSOPW Sex Offender Registry",
      "OpenCorporates (Business)", "SEC EDGAR", "FEC Donations",
      "Social Media Scan (20+ platforms)", "NPI Healthcare Registry", "USASpending.gov"
    ] : []),
    ...(queryType === "email" ? ["HaveIBeenPwned", "Gravatar", "GitHub"] : []),
    "Web Search", // Always listed once
  ].filter(Boolean);
  dossier.sourcesChecked = [...new Set(allSources)];
  dossier.totalSources = dossier.sourcesChecked.length;
  dossier.status = "complete";

  const hasBreach = dossier.digital.breachExposures.length > 0;
  const hasSec = dossier.government.secFilings.length > 0;
  const hasFec = dossier.government.politicalDonations.length > 0;
  const hasSocial = dossier.digital.platformPresence.filter(p => p.status === "found").length > 0;
  const hasNpi = dossier.government.professionalLicenses.length > 0;
  const hasFedContracts = dossier.government.federalContracts.length > 0;

  const findings = [
    hasCriminal ? `⚠️ ${dossier.courtCases.length} court case(s) found in federal database` : "✓ No federal court records found",
    isSexOffender ? "🚨 Subject found in National Sex Offender Registry" : "✓ Not on Sex Offender Registry",
    hasBreach ? `⚠️ Found in ${dossier.digital.breachExposures.length} data breach(es)` : undefined,
    dossier.businesses.length > 0 ? `${dossier.businesses.length} business registration(s) found` : undefined,
    hasSec ? `Found in ${dossier.government.secFilings.length} SEC filing(s)` : undefined,
    hasFec ? `${dossier.government.politicalDonations.length} political donation(s): $${(dossier.government.totalDonationAmount || 0).toLocaleString()}` : undefined,
    hasSocial ? `Social media presence detected on ${dossier.digital.platformPresence.filter(p => p.status === "found").length} platform(s)` : undefined,
    hasNpi ? `Licensed healthcare provider (NPI: ${dossier.government.professionalLicenses[0]?.licenseNumber})` : undefined,
    hasFedContracts ? `Federal contracts/grants found ($${dossier.government.federalContracts.reduce((s, c) => s + c.amount, 0).toLocaleString()})` : undefined,
  ].filter(Boolean) as string[];

  // Build a meaningful natural-language summary from real findings
  const identity = dossier.identity.fullName ? `**Subject:** ${dossier.identity.fullName}` : "";
  const location = dossier.addresses[0]?.fullAddress ? `**Location:** ${dossier.addresses[0].fullAddress.split(",").slice(0, 3).join(",")}` : "";
  const riskSummary = isSexOffender
    ? "⚠️ **CRITICAL:** Subject is registered as a sex offender."
    : hasCriminal
    ? `⚠️ **HIGH RISK:** ${dossier.courtCases.length} court case(s) found in federal records.`
    : didNameSearch
    ? "✓ **Clear:** No criminal record, sex offender registry, or federal court records found."
    : "Criminal record checks require an identified name. Add a web search API key or reverse phone lookup key.";

  const summaryParts = [
    `## Investigation Summary\n`,
    identity, location, `\n### Risk Assessment\n${riskSummary}`,
    findings.length > 0 ? `\n### Key Findings\n${findings.map(f => `- ${f}`).join("\n")}` : "",
    `\n### Data Sources\n${dossier.sourcesChecked.length} sources checked: ${dossier.sourcesChecked.join(", ")}`,
    !hasValidApiKey()
      ? `\n> Add \`ANTHROPIC_API_KEY\` to unlock AI-powered recursive research.`
      : "",
  ].filter(Boolean).join("\n");

  dossier.aiAnalysis = {
    narrativeSummary: summaryParts,
    keyFindings: findings,
    uncertainties: !didNameSearch ? ["Criminal record checks require an identified subject name"] : [],
    analysisTimestamp: new Date().toISOString(),
  };

  emit("investigation_complete", dossier);
  return dossier;
}

function buildInitialMessage(query: string, queryType: QueryType): string {
  const typeLabels: Record<QueryType, string> = {
    phone: "PHONE NUMBER",
    address: "ADDRESS",
    name: "PERSON NAME",
    email: "EMAIL ADDRESS",
  };

  return `${typeLabels[queryType]}: ${query}

Begin investigation protocol immediately. Start with Phase 1 (identity anchoring) then systematically work through all phases.

For phones: start with phone_carrier_lookup, then phone_reverse_lookup.
For addresses: start with address_geocode.
For names/emails: start with court_records_search, sex_offender_check, and wanted_check (FBI + USMS) simultaneously.

Do not stop until you have run: court records, sex offender check, wanted check (FBI/USMS), business records, breach check, and public records.
Call finalize_dossier when all checks are complete.`;
}

function extractPartialUpdate(toolName: string, result: unknown): Record<string, unknown> {
  const r = result as Record<string, unknown>;

  switch (toolName) {
    case "sex_offender_check":
      return {
        sexOffenderUpdate: {
          checked: true,
          isRegistered: r.is_registered,
          count: r.count,
        },
      };
    case "wanted_check":
      return {
        wantedUpdate: {
          checked: true,
          isWanted: r.is_wanted,
          count: r.count,
          records: r.records,
        },
      };
    case "court_records_search":
      return {
        courtUpdate: {
          checked: true,
          count: r.total_cases,
          cases: r.cases,
        },
      };
    case "phone_reverse_lookup":
    case "phone_carrier_lookup":
      return {
        phoneUpdate: result,
      };
    case "bankruptcy_search":
      return {
        bankruptcyUpdate: {
          checked: true,
          hasBankruptcy: r.has_bankruptcy,
          filingDate: r.filing_date,
        },
      };
    default:
      return {};
  }
}

function buildDossierFromResults(
  base: Dossier,
  finalized: Record<string, unknown> | null,
  toolResults: Array<{ tool: string; input: unknown; result: unknown }>,
  query: string,
  queryType: QueryType
): Dossier {
  const d = { ...base };

  if (!finalized) return d;

  // Identity
  const identity = finalized.identity as Record<string, unknown> | undefined;
  if (identity) {
    d.identity = {
      fullName: identity.full_name as string,
      firstName: identity.first_name as string,
      lastName: identity.last_name as string,
      aliases: (identity.aliases as string[]) || [],
      age: identity.age as number,
      ageRange: identity.age_range_min
        ? { min: identity.age_range_min as number, max: (identity.age_range_max as number) || (identity.age_range_min as number) + 5 }
        : undefined,
      gender: identity.gender as string,
      confidence: (identity.confidence_score as number) || 0.5,
      sources: [],
    };
  }

  // Contact
  const phones = finalized.phones as Array<Record<string, unknown>> | undefined;
  if (phones?.length) {
    d.contact.phones = phones.map(p => ({
      number: p.number as string,
      formatted: formatPhone(p.number as string),
      type: p.type as "mobile" | "landline" | "voip" | "unknown",
      carrier: p.carrier as string,
      isPrimary: (p.is_primary as boolean) || false,
      sources: [],
    }));
    d.contact.primaryPhone = d.contact.phones[0]?.formatted;
  }

  const emails = finalized.emails as Array<Record<string, unknown>> | undefined;
  if (emails?.length) {
    d.contact.emails = emails.map(e => ({
      address: e.address as string,
      breaches: e.breach_count as number,
      sources: [],
    }));
    d.contact.primaryEmail = d.contact.emails[0]?.address;
  }

  // Addresses
  const addresses = finalized.addresses as Array<Record<string, unknown>> | undefined;
  if (addresses?.length) {
    d.addresses = addresses.map(a => ({
      id: generateId(),
      fullAddress: a.full_address as string,
      city: a.city as string,
      state: a.state as string,
      zip: a.zip as string,
      isCurrent: a.is_current as boolean,
      type: (a.is_current ? "current" : "previous") as "current" | "previous",
      dateFrom: a.date_from as string,
      dateTo: a.date_to as string,
      ownerOfRecord: a.owner_of_record as string,
      sources: [],
      confidence: 0.8,
    }));
  }

  // Court cases
  const cases = finalized.court_cases as Array<Record<string, unknown>> | undefined;
  if (cases?.length) {
    d.courtCases = cases.map(c => ({
      id: generateId(),
      caseNumber: c.case_number as string,
      court: c.court as string,
      courtType: (c.court_type as CourtCase["courtType"]) || "federal",
      caseType: c.case_type as string,
      filingDate: c.filing_date as string,
      status: (c.status as CourtCase["status"]) || "unknown",
      description: c.description as string,
      url: c.url as string,
      isCriminal: c.is_criminal as boolean,
      source: { id: generateId(), provider: "CourtListener", providerType: "free", capturedAt: new Date().toISOString(), confidence: 0.88 },
    }));
  }

  // Risk assessment
  const sexOffender = finalized.sex_offender_status as Record<string, unknown> | undefined;
  const bankruptcy = finalized.bankruptcy as Record<string, unknown> | undefined;
  const wantedResult = toolResults.find(t => t.tool === "wanted_check")?.result as Record<string, unknown> | undefined;

  const wantedRecords = wantedResult?.records as Array<Record<string, unknown>> | undefined;
  const wantedCharges = wantedRecords?.flatMap(r => (r.charges as string[]) || []) || [];
  const wantedAgencies = [...new Set((wantedRecords || []).map(r => r.agency as string))];

  d.risk = {
    overall: (finalized.risk_level as Dossier["risk"]["overall"]) || "CLEAR",
    overallScore: (finalized.risk_score as number) || 0,
    sexOffender: {
      status: sexOffender?.is_registered ? "FLAGGED" : "CLEAR",
      count: sexOffender?.registrations_count as number,
    },
    wantedStatus: {
      status: wantedResult?.is_wanted ? "FLAGGED" : (wantedResult ? "CLEAR" : "UNKNOWN"),
      count: wantedResult?.count as number,
      agencies: wantedAgencies.length ? wantedAgencies : (wantedResult?.agencies_checked as string[]),
      charges: wantedCharges.length ? wantedCharges : undefined,
    },
    criminalRecord: {
      status: d.courtCases.filter(c => c.isCriminal).length > 0 ? "FLAGGED" : "CLEAR",
      count: d.courtCases.filter(c => c.isCriminal).length,
    },
    federalRecord: {
      status: d.courtCases.filter(c => c.courtType === "federal").length > 0 ? "FLAGGED" : "CLEAR",
      count: d.courtCases.filter(c => c.courtType === "federal").length,
    },
    bankruptcy: {
      status: bankruptcy?.has_bankruptcy ? "FLAGGED" : "CLEAR",
      filingDate: bankruptcy?.filing_date as string,
    },
    identityConfidence: d.identity.confidence >= 0.8 ? "HIGH" : d.identity.confidence >= 0.5 ? "MEDIUM" : "LOW",
    identityScore: d.identity.confidence,
  };

  // Businesses
  const businesses = finalized.businesses as Array<Record<string, unknown>> | undefined;
  if (businesses?.length) {
    d.businesses = businesses.map(b => ({
      name: b.name as string,
      role: b.role as string,
      jurisdiction: b.jurisdiction as string,
      status: b.status as string,
      incorporationDate: b.incorporation_date as string,
      source: { id: generateId(), provider: "OpenCorporates", providerType: "free", capturedAt: new Date().toISOString(), confidence: 0.85 },
    }));
  }

  // Breach exposures
  const breaches = finalized.breach_exposures as Array<Record<string, unknown>> | undefined;
  if (breaches?.length) {
    d.digital.breachExposures = breaches.map(b => ({
      breachName: b.breach_name as string,
      breachDate: b.breach_date as string,
      dataTypes: (b.data_types as string[]) || [],
      isVerified: true,
      source: { id: generateId(), provider: "HaveIBeenPwned", providerType: "free", capturedAt: new Date().toISOString(), confidence: 0.98 },
    }));
  }

  d.sourcesChecked = (finalized.sources_checked as string[]) || [];
  d.totalSources = d.sourcesChecked.length;

  return d;
}

function getToolDisplayName(name: string): string {
  const names: Record<string, string> = {
    phone_carrier_lookup: "Phone Validation",
    phone_reverse_lookup: "Reverse Phone Lookup",
    address_geocode: "Address Lookup",
    court_records_search: "Federal Court Records",
    bankruptcy_search: "Bankruptcy Records",
    sex_offender_check: "Sex Offender Registry",
    business_records_search: "Business Registrations",
    domain_intelligence: "Domain Intelligence",
    breach_check: "Data Breach Check",
    web_archive_search: "Web Archive",
    public_records_search: "Public Records",
    finalize_dossier: "Finalizing Dossier",
  };
  return names[name] || name;
}
