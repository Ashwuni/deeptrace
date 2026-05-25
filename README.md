<div align="center">

# DeepTrace

**AI-powered OSINT investigation platform — search by name, phone, address, or email**

[![Live Demo](https://img.shields.io/badge/🔍_Live_Demo-deeptrace--ashwuni.vercel.app-22d3ee?style=for-the-badge&labelColor=0a0a1a)](https://deeptrace-ashwuni.vercel.app)

> ⚠️ **Work in progress.** Core investigation pipeline is functional; some data sources and UI polish are still being built out.

</div>

---

## Overview

DeepTrace aggregates publicly available data from 20+ sources and presents it as a structured intelligence dossier — with real-time streaming, risk assessment, and an AI-generated brief.

Provide a name, phone number, address, or email. DeepTrace runs parallel lookups across federal court records, sex offender registries, FBI/USMS wanted lists, business filings, data breaches, social media, and more — then synthesizes everything into a single profile.

Add an `ANTHROPIC_API_KEY` to unlock recursive AI-driven research: Claude autonomously calls tools, expands leads, and writes a professional intelligence summary.

---

## Tech Stack

| | |
|---|---|
| **Framework** | Next.js 16 App Router |
| **Language** | TypeScript 5 (strict) |
| **Styling** | Tailwind CSS 4 + custom design tokens |
| **Animation** | Framer Motion |
| **State** | Zustand |
| **AI** | Anthropic Claude Sonnet 4.6 (tool-use agent loop) |
| **Streaming** | Server-Sent Events (ReadableStream) |
| **Search** | Tavily AI Search API |

---

## Architecture

```
app/
├── api/search/          # SSE streaming endpoint — orchestrates all providers
├── search/              # Investigation results UI (dossier view)
└── page.tsx             # Landing / search input

lib/
├── orchestrator/
│   ├── index.ts         # Two-phase investigation engine (free path + AI path)
│   ├── tools.ts         # Claude tool definitions + executors
│   └── prompts.ts       # Agent system prompt and synthesis prompts
└── providers/
    ├── search.ts        # Tavily, Brave, DuckDuckGo, web search
    ├── courts.ts        # CourtListener — federal court records
    ├── nsopw.ts         # NSOPW — national sex offender registry
    ├── wanted.ts        # FBI Most Wanted + USMS 15 Most Wanted
    ├── phone.ts         # Phone validation, IPQS, reverse lookup
    ├── hibp.ts          # HaveIBeenPwned — data breach exposure
    ├── opencorporates.ts # Business registrations
    ├── social.ts        # GitHub, NPI registry, Gravatar
    ├── fec.ts           # FEC political donations
    ├── sec.ts           # SEC EDGAR filings
    └── usaspending.ts   # Federal contracts & grants

components/dossier/      # RiskBanner, IdentityCard, CourtRecords, etc.
components/stream/       # AgentStream — live tool-call feed
stores/dossierStore.ts   # Zustand store + SSE event handler
```

**Two-phase phone investigation:** Phase 1 resolves the number to a name via web + directory search. If a name is found, Phase 2 automatically runs the full name investigation suite — courts, business, social, criminal registries.

---

## Data Sources

| Source | What it finds | Key required |
|---|---|---|
| Tavily Search | Web mentions, business info, social profiles | Yes (free tier) |
| CourtListener | Federal court cases | No |
| NSOPW | National sex offender registry | No |
| FBI API | FBI Most Wanted fugitives | No |
| OpenCorporates | Business registrations | Optional |
| HaveIBeenPwned | Data breach exposure | Yes ($3.50/mo) |
| IPQS | Carrier, fraud score, sometimes owner name | Optional |
| Yelp Fusion | Business phone lookup | Optional |
| NPI Registry | Healthcare provider licenses | No |
| FEC | Political donation records | Optional |
| SEC EDGAR | Securities filings | No |
| USASpending.gov | Federal contracts & grants | No |
| OpenStreetMap | Business phone lookup | No |
| DuckDuckGo | Instant answers | No |

---

## Features

**Investigation types**
- Phone → owner/business name + full second-phase name investigation
- Name → criminal, court, social, business, government records
- Email → breach exposure, GitHub profile, Gravatar
- Address → geocoding, residents, web mentions

**Risk assessment**
- Overall risk score (CLEAR / MEDIUM / HIGH / CRITICAL)
- FBI / USMS wanted flag
- Sex offender registry check
- Federal court records
- Data breach exposure count

**Real-time streaming**
- SSE stream delivers each tool result as it arrives
- Live agent feed shows active tool calls and Claude's reasoning
- Dossier sections populate progressively — no full-page wait

**AI Intelligence Brief**
- Without Anthropic key: structured Markdown summary from real findings
- With Anthropic key: Claude runs a full recursive investigation with tool-use, expanding leads autonomously, and writes a professional intelligence brief

---

## Setup

```bash
npm install
cp .env.local.example .env.local   # see .env.local for all available keys
npm run dev                        # → http://localhost:3000
```

Minimum to get results: add `TAVILY_API_KEY` (free at [tavily.com](https://tavily.com)).
Add `ANTHROPIC_API_KEY` to unlock the full AI agent loop.

---

## Legal

All data sourced from public records and free-tier APIs. DeepTrace **cannot** be used for FCRA-regulated decisions (employment, housing, credit, insurance). Criminal records show filings only — not convictions. Arrests ≠ guilt. Users are solely responsible for applicable law compliance.

---

<div align="center">
  <sub>Built with Next.js · Claude Sonnet 4.6 · TypeScript · Tailwind CSS</sub>
</div>
