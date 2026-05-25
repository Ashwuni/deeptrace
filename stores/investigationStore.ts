"use client";

import { create } from "zustand";
import type { InvestigationResult, AgentLogEntry, GraphData, TimelineEvent, AIInsight, BreachRecord, StreamEvent } from "@/lib/types";
import { generateId } from "@/lib/utils";

interface InvestigationState {
  // Current investigation
  investigationId: string | null;
  query: string;
  status: "idle" | "running" | "complete" | "error";

  // Streaming data
  agentLog: AgentLogEntry[];
  graph: GraphData;
  timeline: TimelineEvent[];
  insights: AIInsight[];
  breaches: BreachRecord[];
  summary: string;
  sourcesChecked: string[];
  activeProviders: Set<string>;
  completedProviders: Set<string>;

  // Final result
  result: InvestigationResult | null;
  overallConfidence: number;
  riskScore: number;
  totalFindings: number;

  // History
  history: { id: string; query: string; date: string; type: string; findings: number }[];

  // Actions
  startInvestigation: (query: string) => void;
  handleStreamEvent: (event: StreamEvent) => void;
  reset: () => void;
  addToHistory: (entry: { id: string; query: string; date: string; type: string; findings: number }) => void;
}

const initialGraph: GraphData = { nodes: [], edges: [] };

export const useInvestigationStore = create<InvestigationState>((set, get) => ({
  investigationId: null,
  query: "",
  status: "idle",
  agentLog: [],
  graph: initialGraph,
  timeline: [],
  insights: [],
  breaches: [],
  summary: "",
  sourcesChecked: [],
  activeProviders: new Set(),
  completedProviders: new Set(),
  result: null,
  overallConfidence: 0,
  riskScore: 0,
  totalFindings: 0,
  history: [],

  startInvestigation: (query) => {
    set({
      query,
      status: "running",
      investigationId: generateId(),
      agentLog: [],
      graph: initialGraph,
      timeline: [],
      insights: [],
      breaches: [],
      summary: "",
      sourcesChecked: [],
      activeProviders: new Set(),
      completedProviders: new Set(),
      result: null,
      overallConfidence: 0,
      riskScore: 0,
      totalFindings: 0,
    });
  },

  handleStreamEvent: (event) => {
    const { type, data } = event;

    switch (type) {
      case "agent_thought": {
        const d = data as { message: string; step?: number };
        set((state) => ({
          agentLog: [
            ...state.agentLog,
            {
              id: generateId(),
              timestamp: new Date().toISOString(),
              type: "thought",
              message: d.message,
            },
          ],
        }));
        break;
      }

      case "provider_start": {
        const d = data as { provider: string; target: string };
        set((state) => {
          const active = new Set(state.activeProviders);
          active.add(d.provider);
          return {
            activeProviders: active,
            agentLog: [
              ...state.agentLog,
              {
                id: generateId(),
                timestamp: new Date().toISOString(),
                type: "action",
                message: `Querying ${d.provider} for: ${d.target}`,
                provider: d.provider,
              },
            ],
          };
        });
        break;
      }

      case "provider_result": {
        const d = data as { provider: string; status: string; count?: number; source?: unknown };
        set((state) => {
          const active = new Set(state.activeProviders);
          active.delete(d.provider);
          const completed = new Set(state.completedProviders);
          completed.add(d.provider);
          const sources = [...state.sourcesChecked];
          if (!sources.includes(d.provider)) sources.push(d.provider);
          return {
            activeProviders: active,
            completedProviders: completed,
            sourcesChecked: sources,
            agentLog: [
              ...state.agentLog,
              {
                id: generateId(),
                timestamp: new Date().toISOString(),
                type: "result",
                message: `${d.provider}: ${d.count !== undefined ? `${d.count} result(s)` : "complete"}`,
                provider: d.provider,
                confidence: 0.9,
              },
            ],
          };
        });
        break;
      }

      case "breach_result": {
        const d = data as { breaches: BreachRecord[] };
        set({ breaches: d.breaches });
        break;
      }

      case "graph_update": {
        const d = data as GraphData;
        set({ graph: d });
        break;
      }

      case "timeline_update": {
        const d = data as TimelineEvent[];
        set({ timeline: d });
        break;
      }

      case "ai_insight": {
        const d = data as AIInsight;
        set((state) => ({ insights: [...state.insights, d] }));
        break;
      }

      case "summary_chunk": {
        const d = data as { text: string };
        set((state) => ({ summary: state.summary + d.text }));
        break;
      }

      case "summary_complete": {
        break;
      }

      case "investigation_complete": {
        const d = data as InvestigationResult;
        const { history, addToHistory } = get();
        set({
          status: "complete",
          result: d,
          overallConfidence: d.overallConfidence,
          riskScore: d.riskScore ?? 0,
          totalFindings: d.totalFindings,
          insights: d.aiInsights ?? get().insights,
        });
        addToHistory({
          id: d.id,
          query: d.query,
          date: d.createdAt,
          type: d.queryType,
          findings: d.totalFindings,
        });
        break;
      }

      case "error": {
        const d = data as { message: string };
        set((state) => ({
          status: "error",
          agentLog: [
            ...state.agentLog,
            {
              id: generateId(),
              timestamp: new Date().toISOString(),
              type: "error",
              message: d.message,
            },
          ],
        }));
        break;
      }
    }
  },

  reset: () => {
    set({
      investigationId: null,
      query: "",
      status: "idle",
      agentLog: [],
      graph: initialGraph,
      timeline: [],
      insights: [],
      breaches: [],
      summary: "",
      sourcesChecked: [],
      activeProviders: new Set(),
      completedProviders: new Set(),
      result: null,
      overallConfidence: 0,
      riskScore: 0,
      totalFindings: 0,
    });
  },

  addToHistory: (entry) => {
    set((state) => ({
      history: [entry, ...state.history].slice(0, 20),
    }));
  },
}));
