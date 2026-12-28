"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  ShieldAlert,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";
import type { AgentNodeRole, NodeExecutionStatus, WorkflowNodeData } from "@/domain/entities/WorkflowGraph";

export type FlowAgentNodeData = WorkflowNodeData & Record<string, unknown>;
export type FlowAgentNode = Node<FlowAgentNodeData, "agentNode">;

const ROLE_STYLES: Record<
  AgentNodeRole,
  { badgeBg: string; borderAccent: string; label: string }
> = {
  trigger: {
    badgeBg: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    borderAccent: "border-emerald-500/40",
    label: "TRIGGER",
  },
  planner: {
    badgeBg: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    borderAccent: "border-sky-500/40",
    label: "PLANNER",
  },
  retriever: {
    badgeBg: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    borderAccent: "border-indigo-500/40",
    label: "RETRIEVER",
  },
  tool_executor: {
    badgeBg: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    borderAccent: "border-amber-500/40",
    label: "TOOL",
  },
  guardrail: {
    badgeBg: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    borderAccent: "border-rose-500/40",
    label: "GUARDRAIL",
  },
  critic: {
    badgeBg: "bg-purple-500/15 text-purple-300 border-purple-500/30",
    borderAccent: "border-purple-500/40",
    label: "CRITIC",
  },
  synthesizer: {
    badgeBg: "bg-teal-500/15 text-teal-300 border-teal-500/30",
    borderAccent: "border-teal-500/40",
    label: "SYNTH",
  },
};

const STATUS_RING: Record<NodeExecutionStatus, string> = {
  idle: "border-slate-700/80",
  queued: "border-amber-400/70 shadow-[0_0_16px_rgba(251,191,36,0.2)]",
  running: "border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.35)]",
  completed: "border-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.2)]",
  blocked: "border-rose-500 shadow-[0_0_18px_rgba(244,63,94,0.3)]",
  failed: "border-red-500 shadow-[0_0_18px_rgba(239,68,68,0.3)]",
  skipped: "border-slate-600/60 opacity-65",
};

function RoleIcon({ role }: { role: AgentNodeRole }) {
  switch (role) {
    case "trigger":
      return <Activity className="h-3.5 w-3.5 text-emerald-400" />;
    case "planner":
      return <Cpu className="h-3.5 w-3.5 text-sky-400" />;
    case "retriever":
      return <Database className="h-3.5 w-3.5 text-indigo-400" />;
    case "tool_executor":
      return <Wrench className="h-3.5 w-3.5 text-amber-400" />;
    case "guardrail":
      return <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />;
    case "critic":
      return <Bot className="h-3.5 w-3.5 text-purple-400" />;
    case "synthesizer":
      return <Sparkles className="h-3.5 w-3.5 text-teal-400" />;
  }
}

function StatusBadge({ status }: { status: NodeExecutionStatus }) {
  if (status === "completed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> done
      </span>
    );
  }
  if (status === "running" || status === "queued") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-medium text-sky-300 animate-pulse">
        {status}
      </span>
    );
  }
  if (status === "blocked" || status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-300">
        <XCircle className="h-3 w-3" /> {status}
      </span>
    );
  }
  if (status === "skipped") {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-700/70 px-2 py-0.5 text-[10px] font-medium text-slate-400">
        skipped
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
      idle
    </span>
  );
}

export function AgentNodeCard({ data, selected }: NodeProps<FlowAgentNode>) {
  const roleStyle = ROLE_STYLES[data.role];
  const statusClass = STATUS_RING[data.status];

  return (
    <div
      className={`w-[250px] rounded-xl border bg-slate-950/95 p-3 text-slate-100 transition-all ${statusClass} ${
        selected ? "ring-2 ring-sky-400/80" : ""
      }`}
    >
      {data.role !== "trigger" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-3 !w-3 !border-2 !border-slate-900 !bg-sky-400"
        />
      )}

      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider ${roleStyle.badgeBg}`}
        >
          <RoleIcon role={data.role} />
          {roleStyle.label}
        </span>
        <StatusBadge status={data.status} />
      </div>

      <h3 className="text-sm font-semibold text-slate-100 truncate">{data.label}</h3>
      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
        {data.promptTemplate}
      </p>

      <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/90 pt-2 text-[10px] text-slate-400 font-mono">
        <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
          {data.modelTier}
        </span>
        <span>
          {data.lastLatencyMs !== undefined
            ? `${data.lastLatencyMs}ms · ${data.lastTokensUsed ?? 0} tok`
            : `cap ${data.maxTokens} tok`}
        </span>
      </div>

      {data.role !== "synthesizer" && (
        <Handle
          type="source"
          position={Position.Right}
          className="!h-3 !w-3 !border-2 !border-slate-900 !bg-emerald-400"
        />
      )}
    </div>
  );
}
