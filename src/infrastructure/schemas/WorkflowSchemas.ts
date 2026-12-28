import { z } from "zod";

export const AgentNodeRoleSchema = z.enum([
  "trigger",
  "planner",
  "retriever",
  "tool_executor",
  "guardrail",
  "critic",
  "synthesizer",
]);

export const ModelTierSchema = z.enum([
  "deterministic",
  "edge-slm",
  "balanced-llm",
  "reasoning-llm",
]);

export const NodeExecutionStatusSchema = z.enum([
  "idle",
  "queued",
  "running",
  "completed",
  "blocked",
  "failed",
  "skipped",
]);

export const WorkflowNodeDataSchema = z.object({
  label: z.string().trim().min(1).max(80),
  role: AgentNodeRoleSchema,
  modelTier: ModelTierSchema,
  promptTemplate: z.string().trim().min(1).max(2000),
  maxTokens: z.number().int().min(32).max(16000),
  timeoutMs: z.number().int().min(100).max(60000),
  temperature: z.number().min(0).max(1.5),
  status: NodeExecutionStatusSchema,
  lastOutput: z.string().optional(),
  lastLatencyMs: z.number().optional(),
  lastTokensUsed: z.number().optional(),
  guardrailWarnings: z.array(z.string()).optional(),
});

export const WorkflowNodeSchema = z.object({
  id: z.string().trim().min(1).max(64),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  data: WorkflowNodeDataSchema,
});

export const WorkflowEdgeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  source: z.string().trim().min(1).max(64),
  target: z.string().trim().min(1).max(64),
  conditionLabel: z.string().max(48).optional(),
  animated: z.boolean().optional(),
});

export const WorkflowBlueprintSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(80),
  description: z.string().trim().min(4).max(400),
  category: z.enum(["incident-ops", "rag-verification", "secops-ci", "custom"]),
  version: z.number().int().min(1),
  updatedAt: z.string(),
  nodes: z.array(WorkflowNodeSchema).min(1).max(32),
  edges: z.array(WorkflowEdgeSchema).max(64),
});

export const ExecuteWorkflowInputSchema = z.object({
  blueprint: WorkflowBlueprintSchema,
  inputPrompt: z.string().trim().min(1).max(4000),
  simulateFailureNodeId: z.string().trim().optional(),
});

export const ValidateWorkflowInputSchema = z.object({
  nodes: z.array(WorkflowNodeSchema),
  edges: z.array(WorkflowEdgeSchema),
});
