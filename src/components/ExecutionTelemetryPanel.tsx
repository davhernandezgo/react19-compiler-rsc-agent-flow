"use client";

import { AlertTriangle, CheckCircle2, Clock, Coins, Layers, ShieldCheck } from "lucide-react";
import type { TopologyPlan, WorkflowExecutionReport } from "@/domain/entities/WorkflowGraph";

interface ExecutionTelemetryPanelProps {
  topology: TopologyPlan;
  latestReport: WorkflowExecutionReport | null;
  history: WorkflowExecutionReport[];
}

export function ExecutionTelemetryPanel({
  topology,
  latestReport,
  history,
}: ExecutionTelemetryPanelProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Layers className="h-3.5 w-3.5 text-sky-400" />
            Topological Waves
          </div>
          <div className="mt-1 text-lg font-bold font-mono text-slate-100">
            {topology.waves.length}
          </div>
          <div className="text-[10px] text-slate-500">
            {topology.hasCycle ? "Cycle detected!" : "Valid acyclic DAG"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Clock className="h-3.5 w-3.5 text-emerald-400" />
            Critical Path Latency
          </div>
          <div className="mt-1 text-lg font-bold font-mono text-slate-100">
            {latestReport ? latestReport.totalDurationMs : topology.estimatedTotalLatencyMs} ms
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {topology.criticalPathNodeIds.join(" → ") || "n/a"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            Token & Cost Budget
          </div>
          <div className="mt-1 text-lg font-bold font-mono text-slate-100">
            ${(latestReport ? latestReport.totalCostUsd : topology.estimatedCostUsd).toFixed(4)}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            {latestReport ? latestReport.totalTokensUsed : topology.estimatedTotalTokens} tokens
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-purple-400" />
            Execution Status
          </div>
          <div className="mt-1 text-lg font-bold font-mono text-slate-100 capitalize">
            {latestReport ? latestReport.status : "ready"}
          </div>
          <div className="text-[10px] text-slate-500">
            {history.length} server action run(s)
          </div>
        </div>
      </div>

      {(topology.errors.length > 0 || topology.warnings.length > 0) && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs space-y-1">
          {topology.errors.map((err) => (
            <div key={err} className="flex items-center gap-2 text-rose-300 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {err}
            </div>
          ))}
          {topology.warnings.map((warn) => (
            <div key={warn} className="flex items-center gap-2 text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {warn}
            </div>
          ))}
        </div>
      )}

      {latestReport && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              {latestReport.status === "succeeded" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-rose-400" />
              )}
              <h3 className="text-sm font-semibold text-slate-100">
                Server Action Execution Trace · {latestReport.executionId}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {latestReport.waveCount} parallel wave(s)
            </span>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400 mb-1">
              Final Synthesized Verdict
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{latestReport.finalOutput}</p>
          </div>

          <div className="space-y-1.5">
            {latestReport.traces.map((trace) => (
              <div
                key={trace.nodeId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                      Wave {trace.waveIndex + 1}
                    </span>
                    <span className="font-semibold text-slate-200">{trace.label}</span>
                    <span className="text-[10px] font-mono text-slate-400">({trace.role})</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                    {trace.outputSummary}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                  <span className="text-slate-400">{trace.durationMs}ms</span>
                  <span className="text-slate-400">{trace.tokensUsed} tok</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      trace.status === "completed"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : trace.status === "skipped"
                          ? "bg-slate-700 text-slate-300"
                          : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {trace.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
