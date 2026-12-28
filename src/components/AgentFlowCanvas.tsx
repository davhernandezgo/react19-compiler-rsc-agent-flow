"use client";

import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
  type NodeTypes,
} from "@xyflow/react";
import { LayoutGrid, Plus } from "lucide-react";
import type {
  AgentNodeRole,
  WorkflowEdge,
  WorkflowNode,
} from "@/domain/entities/WorkflowGraph";
import { AgentNodeCard, type FlowAgentNode, type FlowAgentNodeData } from "./AgentNodeCard";

const NODE_TYPES: NodeTypes = {
  agentNode: AgentNodeCard,
};

const QUICK_ADD_ROLES: Array<{ role: AgentNodeRole; label: string }> = [
  { role: "planner", label: "+ Planner" },
  { role: "retriever", label: "+ Retriever" },
  { role: "tool_executor", label: "+ Tool" },
  { role: "guardrail", label: "+ Guardrail" },
  { role: "critic", label: "+ Critic" },
];

interface AgentFlowCanvasProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  selectedNodeId: string | null;
  criticalPathNodeIds: string[];
  onNodesChange: (nextNodes: WorkflowNode[]) => void;
  onEdgesChange: (nextEdges: WorkflowEdge[]) => void;
  onSelectNode: (nodeId: string | null) => void;
  onAddNode: (role: AgentNodeRole) => void;
  onAutoLayout: () => void;
}

export function AgentFlowCanvas({
  nodes,
  edges,
  selectedNodeId,
  criticalPathNodeIds,
  onNodesChange,
  onEdgesChange,
  onSelectNode,
  onAddNode,
  onAutoLayout,
}: AgentFlowCanvasProps) {
  const criticalSet = new Set(criticalPathNodeIds);

  const flowNodes: FlowAgentNode[] = nodes.map((node) => ({
    id: node.id,
    type: "agentNode",
    position: node.position,
    selected: node.id === selectedNodeId,
    data: { ...node.data },
  }));

  const flowEdges: Edge[] = edges.map((edge) => {
    const onCriticalPath = criticalSet.has(edge.source) && criticalSet.has(edge.target);
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.conditionLabel,
      animated: edge.animated ?? onCriticalPath,
      style: {
        stroke: onCriticalPath ? "#38bdf8" : "#475569",
        strokeWidth: onCriticalPath ? 2.4 : 1.6,
      },
      labelStyle: {
        fill: "#cbd5e1",
        fontSize: 10,
        fontWeight: 600,
      },
      labelBgStyle: {
        fill: "#0f172a",
        fillOpacity: 0.9,
      },
    };
  });

  function handleNodesChange(changes: NodeChange<FlowAgentNode>[]) {
    const updated = applyNodeChanges(changes, flowNodes);
    onNodesChange(
      updated.map((n) => ({
        id: n.id,
        position: n.position,
        data: {
          label: n.data.label,
          role: n.data.role,
          modelTier: n.data.modelTier,
          promptTemplate: n.data.promptTemplate,
          maxTokens: n.data.maxTokens,
          timeoutMs: n.data.timeoutMs,
          temperature: n.data.temperature,
          status: n.data.status,
          lastOutput: n.data.lastOutput,
          lastLatencyMs: n.data.lastLatencyMs,
          lastTokensUsed: n.data.lastTokensUsed,
          guardrailWarnings: n.data.guardrailWarnings,
        },
      })),
    );
  }

  function handleEdgesChange(changes: EdgeChange<Edge>[]) {
    const updated = applyEdgeChanges<Edge>(changes, flowEdges);
    onEdgesChange(
      updated.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        conditionLabel: typeof e.label === "string" ? e.label : undefined,
        animated: e.animated,
      })),
    );
  }

  function handleConnect(connection: Connection) {
    if (!connection.source || !connection.target) return;
    const nextEdge: Edge = {
      id: `e-${connection.source}-${connection.target}-${Date.now().toString(36)}`,
      source: connection.source,
      target: connection.target,
      animated: true,
    };
    const updated = addEdge<Edge>(nextEdge, flowEdges);
    onEdgesChange(
      updated.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        conditionLabel: typeof e.label === "string" ? e.label : undefined,
        animated: e.animated,
      })),
    );
  }

  return (
    <div className="relative h-[540px] w-full rounded-2xl border border-slate-800 bg-[#080d1a] overflow-hidden">
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-950/90 p-1.5 backdrop-blur">
        {QUICK_ADD_ROLES.map((item) => (
          <button
            key={item.role}
            type="button"
            onClick={() => onAddNode(item.role)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 transition-colors cursor-pointer"
          >
            <Plus className="h-3 w-3 text-sky-400" />
            {item.label.replace("+ ", "")}
          </button>
        ))}

        <div className="mx-1 h-4 w-px bg-slate-800" />

        <button
          type="button"
          onClick={onAutoLayout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          Auto-Layout DAG
        </button>
      </div>

      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={NODE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={handleConnect}
        onNodeClick={(_evt, node) => onSelectNode(node.id)}
        onPaneClick={() => onSelectNode(null)}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#1e293b" />
        <Controls />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => {
            const data = n.data as FlowAgentNodeData | undefined;
            if (data?.status === "completed") return "#10b981";
            if (data?.status === "blocked" || data?.status === "failed") return "#f43f5e";
            if (data?.status === "running" || data?.status === "queued") return "#38bdf8";
            return "#475569";
          }}
        />
      </ReactFlow>
    </div>
  );
}
