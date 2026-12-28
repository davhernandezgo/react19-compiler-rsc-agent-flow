"use client";

import { SlidersHorizontal, Trash2 } from "lucide-react";
import type {
  AgentNodeRole,
  ModelTier,
  WorkflowNode,
  WorkflowNodeData,
} from "@/domain/entities/WorkflowGraph";

interface NodeInspectorPanelProps {
  node: WorkflowNode | null;
  onUpdateNode: (nodeId: string, patch: Partial<WorkflowNodeData>) => void;
  onDeleteNode: (nodeId: string) => void;
}

const ROLES: AgentNodeRole[] = [
  "trigger",
  "planner",
  "retriever",
  "tool_executor",
  "guardrail",
  "critic",
  "synthesizer",
];

const MODEL_TIERS: ModelTier[] = [
  "deterministic",
  "edge-slm",
  "balanced-llm",
  "reasoning-llm",
];

export function NodeInspectorPanel({
  node,
  onUpdateNode,
  onDeleteNode,
}: NodeInspectorPanelProps) {
  if (!node) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 text-sm text-slate-400">
        <div className="flex items-center gap-2 text-slate-200 font-semibold mb-2">
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          Node Inspector
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Select any agent node on the React Flow canvas to inspect or edit its role, model tier,
          token budget, temperature, and prompt template. React 19 Compiler automatically memoizes
          sibling nodes during edits.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">Inspector · {node.id}</h2>
        </div>
        {node.data.role !== "trigger" && (
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" /> Remove
          </button>
        )}
      </div>

      <div className="space-y-2.5 text-xs">
        <label className="block">
          <span className="text-slate-400 block mb-1">Label</span>
          <input
            type="text"
            value={node.data.label}
            onChange={(e) => onUpdateNode(node.id, { label: e.target.value })}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-slate-400 block mb-1">Agent Role</span>
            <select
              value={node.data.role}
              onChange={(e) =>
                onUpdateNode(node.id, { role: e.target.value as AgentNodeRole })
              }
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-slate-400 block mb-1">Model Tier</span>
            <select
              value={node.data.modelTier}
              onChange={(e) =>
                onUpdateNode(node.id, { modelTier: e.target.value as ModelTier })
              }
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              {MODEL_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-slate-400 block mb-1">Max Tokens</span>
            <input
              type="number"
              min={64}
              max={8192}
              step={64}
              value={node.data.maxTokens}
              onChange={(e) =>
                onUpdateNode(node.id, {
                  maxTokens: Math.max(64, Number(e.target.value) || 256),
                })
              }
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-slate-400 block mb-1">Temperature</span>
            <input
              type="number"
              min={0}
              max={1.5}
              step={0.1}
              value={node.data.temperature}
              onChange={(e) =>
                onUpdateNode(node.id, {
                  temperature: Math.min(1.5, Math.max(0, Number(e.target.value) || 0)),
                })
              }
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-slate-400 block mb-1">Prompt Template / Policy</span>
          <textarea
            rows={3}
            value={node.data.promptTemplate}
            onChange={(e) => onUpdateNode(node.id, { promptTemplate: e.target.value })}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </label>

        {node.data.lastOutput && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 block mb-1">
              Last Execution Output
            </span>
            <p className="text-[11px] text-slate-300 leading-relaxed">{node.data.lastOutput}</p>
          </div>
        )}
      </div>
    </div>
  );
}
