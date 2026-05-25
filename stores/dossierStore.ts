"use client";

import { create } from "zustand";
import { createEmptyDossier, type Dossier, type QueryType } from "@/lib/types/dossier";
import { generateId } from "@/lib/utils";

interface AgentStep {
  id: string;
  type: "thought" | "tool_call" | "tool_result" | "error" | "complete";
  displayName?: string;
  message: string;
  status: "pending" | "running" | "done" | "error";
  timestamp: string;
  data?: unknown;
}

interface DossierState {
  query: string;
  queryType: QueryType;
  status: "idle" | "scanning" | "complete" | "error" | "partial";

  dossier: Dossier | null;
  agentSteps: AgentStep[];
  claudeThought: string;
  synthesis: string;
  activeTools: Set<string>;

  // Partial real-time updates (before finalization)
  sexOffenderChecked: boolean;
  sexOffenderFlagged: boolean;
  courtChecked: boolean;
  courtCount: number;

  // Actions
  startScan: (query: string, queryType: QueryType) => void;
  handleEvent: (type: string, data: unknown) => void;
  reset: () => void;
}

export const useDossierStore = create<DossierState>((set, get) => ({
  query: "",
  queryType: "phone",
  status: "idle",
  dossier: null,
  agentSteps: [],
  claudeThought: "",
  synthesis: "",
  activeTools: new Set(),
  sexOffenderChecked: false,
  sexOffenderFlagged: false,
  courtChecked: false,
  courtCount: 0,

  startScan: (query, queryType) => {
    set({
      query,
      queryType,
      status: "scanning",
      dossier: createEmptyDossier(query, queryType),
      agentSteps: [],
      claudeThought: "",
      synthesis: "",
      activeTools: new Set(),
      sexOffenderChecked: false,
      sexOffenderFlagged: false,
      courtChecked: false,
      courtCount: 0,
    });
  },

  handleEvent: (type, data) => {
    const d = data as Record<string, unknown>;

    switch (type) {
      case "agent_start": {
        set((s) => ({
          agentSteps: [...s.agentSteps, {
            id: generateId(), type: "thought",
            message: `Investigation started for: ${d.query}`,
            status: "done", timestamp: new Date().toISOString(),
          }],
        }));
        break;
      }

      case "claude_thought": {
        const text = d.text as string;
        set({ claudeThought: text });
        set((s) => ({
          agentSteps: [...s.agentSteps, {
            id: generateId(), type: "thought",
            message: text.length > 200 ? text.slice(0, 200) + "…" : text,
            status: "done", timestamp: new Date().toISOString(),
          }],
        }));
        break;
      }

      case "tool_call": {
        const toolId = d.id as string;
        const displayName = d.displayName as string || d.tool as string;
        set((s) => {
          const active = new Set(s.activeTools);
          active.add(toolId);
          return {
            activeTools: active,
            agentSteps: [...s.agentSteps, {
              id: toolId, type: "tool_call",
              displayName,
              message: `Querying ${displayName}...`,
              status: "running", timestamp: new Date().toISOString(),
              data: d.input,
            }],
          };
        });
        break;
      }

      case "tool_result": {
        const toolId = d.id as string;
        const displayName = d.displayName as string || d.tool as string;
        const success = d.success as boolean;

        // Update partial risk flags from tool results
        let partialUpdates: Partial<DossierState> = {};

        if (d.sexOffenderUpdate) {
          const sou = d.sexOffenderUpdate as { checked: boolean; isRegistered: boolean; count: number };
          partialUpdates = {
            sexOffenderChecked: sou.checked,
            sexOffenderFlagged: sou.isRegistered,
          };
          // Also update dossier risk
          set((s) => {
            if (!s.dossier) return {};
            const updated = { ...s.dossier };
            updated.risk = { ...updated.risk };
            updated.risk.sexOffender = {
              status: sou.isRegistered ? "FLAGGED" : "CLEAR",
              count: sou.count,
            };
            return { dossier: updated };
          });
        }

        if (d.courtUpdate) {
          const cu = d.courtUpdate as { checked: boolean; count: number; cases: unknown[] };
          partialUpdates = { ...partialUpdates, courtChecked: cu.checked, courtCount: cu.count || 0 };
          set((s) => {
            if (!s.dossier) return {};
            const updated = { ...s.dossier };
            updated.risk = { ...updated.risk };
            updated.risk.criminalRecord = {
              status: (cu.count || 0) > 0 ? "FLAGGED" : "CLEAR",
              count: cu.count,
            };
            return { dossier: updated };
          });
        }

        set((s) => {
          const active = new Set(s.activeTools);
          active.delete(toolId);
          return {
            ...partialUpdates,
            activeTools: active,
            agentSteps: s.agentSteps.map((step) =>
              step.id === toolId
                ? { ...step, status: success ? "done" : "error", message: `${displayName}: ${getResultSummary(d.tool as string, d.result)}` }
                : step
            ),
          };
        });
        break;
      }

      case "thinking": {
        set((s) => ({
          agentSteps: [...s.agentSteps, {
            id: generateId(), type: "thought",
            message: `Analyzing findings...`,
            status: "done", timestamp: new Date().toISOString(),
          }],
        }));
        break;
      }

      case "identity_found": {
        const d2 = d as { name?: string; confidence?: number; type?: string };
        if (d2.name) {
          set((s) => {
            if (!s.dossier) return {};
            const updated = { ...s.dossier };
            updated.identity = {
              ...updated.identity,
              fullName: d2.name,
              confidence: d2.confidence ?? 0.7,
            };
            return {
              dossier: updated,
              agentSteps: [...s.agentSteps, {
                id: generateId(),
                type: "thought" as const,
                message: `Identity resolved: ${d2.name}${d2.type ? ` (${d2.type})` : ""}`,
                status: "done" as const,
                timestamp: new Date().toISOString(),
              }],
            };
          });
        }
        break;
      }

      case "synthesis_start": {
        set({ synthesis: "" });
        break;
      }

      case "synthesis_chunk": {
        set((s) => ({ synthesis: s.synthesis + (d.text as string) }));
        break;
      }

      case "synthesis_complete": {
        break;
      }

      case "investigation_complete": {
        const finalDossier = d as unknown as Dossier;
        set({
          status: finalDossier.status === "partial" ? "partial" : "complete",
          dossier: finalDossier,
          agentSteps: get().agentSteps.concat([{
            id: generateId(), type: "complete",
            message: "Investigation complete",
            status: "done", timestamp: new Date().toISOString(),
          }]),
        });
        break;
      }

      case "error": {
        set((s) => ({
          status: "error",
          agentSteps: [...s.agentSteps, {
            id: generateId(), type: "error",
            message: d.message as string || "Investigation error",
            status: "error", timestamp: new Date().toISOString(),
          }],
        }));
        break;
      }
    }
  },

  reset: () => {
    set({
      query: "", queryType: "phone", status: "idle",
      dossier: null, agentSteps: [], claudeThought: "",
      synthesis: "", activeTools: new Set(),
      sexOffenderChecked: false, sexOffenderFlagged: false,
      courtChecked: false, courtCount: 0,
    });
  },
}));

function getResultSummary(tool: string, result: unknown): string {
  const r = result as Record<string, unknown>;
  if (!r) return "complete";
  switch (tool) {
    case "sex_offender_check":
      return r.is_registered ? `⚠️ ${r.count} registration(s) found` : "✓ Not registered";
    case "court_records_search":
      return r.total_cases ? `${r.total_cases} case(s) found` : "✓ No records found";
    case "phone_carrier_lookup":
      return r.carrier ? `${r.carrier} · ${r.line_type}` : "✓ Valid";
    case "phone_reverse_lookup":
      return r.owner_name ? `Owner: ${r.owner_name}` : "No owner data";
    case "bankruptcy_search":
      return r.has_bankruptcy ? `⚠️ Bankruptcy found` : "✓ No bankruptcy";
    case "breach_check":
      return r.total_breaches ? `⚠️ ${r.total_breaches} breach(es)` : "✓ No breaches";
    case "finalize_dossier":
      return "Dossier compiled";
    default:
      return "complete";
  }
}
