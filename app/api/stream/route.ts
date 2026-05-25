import { type NextRequest, NextResponse } from "next/server";
import { detectEntityType, sanitizeInput } from "@/lib/utils";
import { runInvestigation } from "@/lib/ai/agent";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const rawQuery = body.query as string;

  if (!rawQuery?.trim()) {
    return NextResponse.json({ error: "Query is required" }, { status: 400 });
  }

  const query = sanitizeInput(rawQuery);
  const entityType = body.entityType ?? detectEntityType(query);

  // Return SSE stream
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (type: string, data: unknown) => {
        const event = `data: ${JSON.stringify({ type, data, timestamp: new Date().toISOString() })}\n\n`;
        controller.enqueue(encoder.encode(event));
      };

      try {
        await runInvestigation(query, entityType, (type, data) => {
          send(type, data);
        });
      } catch (err) {
        console.error("Investigation error:", err);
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
