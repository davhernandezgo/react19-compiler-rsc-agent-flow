export type AgentNodeRole =
  | "trigger"
  | "planner"
  | "retriever"
  | "tool_executor"
  | "guardrail"
  | "critic"
  | "synthesizer";

export type ModelTier =
  | "deterministic"
  | "edge-slm"
  | "balanced-llm"
  | "reasoning-llm";

export type NodeExecutionStatus =
  | "idle"
  | "queued"
  | "running"
  | "completed"
  | "blocked"
  | "failed"
  | "skipped";

export interface WorkflowNodeData {
  label: string;
  role: AgentNodeRole;
  modelTier: ModelTier;
  promptTemplate: string;
  maxTokens: number;
  timeoutMs: number;
  temperature: number;
  status: NodeExecutionStatus;
  lastOutput?: string;
  lastLatencyMs?: number;
  lastTokensUsed?: number;
  guardrailWarnings?: string[];
}

export interface WorkflowNode {
  id: string;
  position: {
    x: number;
    y: number;
  };
  data: WorkflowNodeData;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  conditionLabel?: string;
  animated?: boolean;
}

export interface WorkflowBlueprint {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: "incident-ops" | "rag-verification" | "secops-ci" | "custom";
  version: number;
  updatedAt: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface TopologyPlan {
  isValid: boolean;
  hasCycle: boolean;
  waves: string[][];
  cycleNodes: string[];
  orphanNodeIds: string[];
  triggerNodeIds: string[];
  sinkNodeIds: string[];
  criticalPathNodeIds: string[];
  estimatedTotalLatencyMs: number;
  estimatedTotalTokens: number;
  estimatedCostUsd: number;
  errors: string[];
  warnings: string[];
}

export interface NodeExecutionTrace {
  nodeId: string;
  label: string;
  role: AgentNodeRole;
  modelTier: ModelTier;
  waveIndex: number;
  status: NodeExecutionStatus;
  startedAtOffsetMs: number;
  durationMs: number;
  tokensUsed: number;
  costUsd: number;
  outputSummary: string;
  guardrailDecision: "pass" | "redacted" | "blocked";
  warnings: string[];
}

export interface WorkflowExecutionReport {
  executionId: string;
  blueprintId: string;
  blueprintName: string;
  inputPrompt: string;
  status: "succeeded" | "blocked" | "failed";
  executedAt: string;
  totalDurationMs: number;
  totalTokensUsed: number;
  totalCostUsd: number;
  waveCount: number;
  criticalPathNodeIds: string[];
  traces: NodeExecutionTrace[];
  finalOutput: string;
  validationErrors: string[];
}
