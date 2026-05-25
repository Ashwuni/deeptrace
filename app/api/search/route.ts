import { type NextRequest, NextResponse } from "next/server";
import type { QueryType } from "@/lib/types/dossier";

export const runtime = "nodejs";
export const maxDuration = 120;

function detectQueryType(input: string): QueryType {
  const t = input.trim();
  // Phone
  if (/^[\+]?[\d\s\-\(\)\.]{7,15}$/.test(t.replace(/\s/g, ""))) return "phone";
  // Email
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "email";
  // Address (number + street)
  if (/^\d+\s+\w/.test(t)) return "address";
  return "name";
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const query = (body.query as string)?.trim();
  if (!query) return NextResponse.json({ error: "Query required" }, { status: 400 });

  const queryType: QueryType = (body.queryType as QueryType) || detectQueryType(query);

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (type: string, data: unknown) => {
        try {
          const line = `data: ${JSON.stringify({ type, data, timestamp: new Date().toISOString() })}\n\n`;
          controller.enqueue(encoder.encode(line));
        } catch {
          // Stream may have closed
        }
      };

      try {
        // Dynamic import to keep edge-compatible route small
        const { runDeepInvestigation } = await import("@/lib/orchestrator/index");
        await runDeepInvestigation(query, queryType, send);
      } catch (err) {
        console.error("Investigation failed:", err);
        send("error", { message: err instanceof Error ? err.message : "Investigation failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
