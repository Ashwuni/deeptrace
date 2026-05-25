"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Download, Loader2, CheckCircle, Code, FileJson } from "lucide-react";
import ReactMarkdown from "react-markdown";
import type { InvestigationResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ReportPanelProps {
  result: InvestigationResult | null;
}

export function ReportPanel({ result }: ReportPanelProps) {
  const [report, setReport] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [format, setFormat] = useState<"markdown" | "json">("markdown");

  const generateReport = async () => {
    if (!result) return;
    setIsGenerating(true);
    setReport("");

    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result, format }),
      });

      if (!res.ok) throw new Error("Report generation failed");
      const data = await res.json();
      setReport(format === "json" ? JSON.stringify(data.report, null, 2) : data.report);
    } catch (err) {
      toast.error("Failed to generate report");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadReport = () => {
    if (!report) return;
    const ext = format === "json" ? "json" : "md";
    const mime = format === "json" ? "application/json" : "text/markdown";
    const blob = new Blob([report], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `opentrace-report-${Date.now()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded");
  };

  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-text-muted">
        <FileText className="w-10 h-10 mb-4 opacity-20" />
        <p className="text-sm">Complete an investigation to generate a report</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center gap-3">
        {/* Format selector */}
        <div className="flex glass rounded-lg p-1 gap-1">
          {(["markdown", "json"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFormat(f)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded transition-all",
                format === f
                  ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/20"
                  : "text-text-muted hover:text-text-secondary"
              )}
            >
              {f === "markdown" ? <FileText className="w-3 h-3" /> : <FileJson className="w-3 h-3" />}
              {f}
            </button>
          ))}
        </div>

        <button
          onClick={generateReport}
          disabled={isGenerating}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
            isGenerating
              ? "bg-white/5 text-text-muted cursor-not-allowed"
              : "bg-cyan-500 hover:bg-cyan-400 text-black hover:shadow-glow-cyan"
          )}
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <FileText className="w-4 h-4" />
              {report ? "Regenerate" : "Generate Report"}
            </>
          )}
        </button>

        {report && (
          <button
            onClick={downloadReport}
            className="flex items-center gap-2 px-4 py-2 glass rounded-lg text-sm text-text-secondary hover:text-text-primary transition-all hover:border-white/10"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
        )}
      </div>

      {/* Report preview */}
      <AnimatePresence>
        {report && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-xl overflow-hidden"
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-mono text-text-muted">
                Intelligence Dossier — {result.query}
              </span>
              <span className="ml-auto text-xs text-text-dim">
                {new Date().toLocaleDateString()}
              </span>
            </div>
            <div className="p-4 max-h-[500px] overflow-y-auto">
              {format === "json" ? (
                <pre className="text-xs font-mono text-text-secondary whitespace-pre-wrap break-all">{report}</pre>
              ) : (
                <div className="prose prose-sm prose-invert max-w-none [&>h1]:text-text-primary [&>h1]:text-lg [&>h2]:text-text-primary [&>h2]:text-sm [&>h2]:font-semibold [&>h2]:mt-4 [&>p]:text-xs [&>p]:text-text-secondary [&>ul]:text-xs [&>ul>li]:text-text-secondary [&>table]:text-xs [&>hr]:border-white/10">
                  <ReactMarkdown>{report}</ReactMarkdown>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
