import type { ModelTier } from "../entities/WorkflowGraph";

export interface TierCostProfile {
  costPer1kTokensUsd: number;
  baseLatencyMs: number;
  label: string;
}

const MODEL_TIER_PROFILES: Record<ModelTier, TierCostProfile> = {
  deterministic: {
    costPer1kTokensUsd: 0,
    baseLatencyMs: 18,
    label: "Deterministic Engine",
  },
  "edge-slm": {
    costPer1kTokensUsd: 0.00015,
    baseLatencyMs: 85,
    label: "Edge SLM (3B-8B)",
  },
  "balanced-llm": {
    costPer1kTokensUsd: 0.0025,
    baseLatencyMs: 320,
    label: "Balanced LLM",
  },
  "reasoning-llm": {
    costPer1kTokensUsd: 0.012,
    baseLatencyMs: 780,
    label: "Deep Reasoning LLM",
  },
};

export function getTierCostProfile(tier: ModelTier): TierCostProfile {
  return MODEL_TIER_PROFILES[tier];
}

export function estimateNodeTokens(maxTokens: number, promptTemplate: string): number {
  const promptTokens = Math.max(24, Math.ceil(promptTemplate.length / 4));
  const projectedCompletion = Math.round(maxTokens * 0.55);
  return promptTokens + projectedCompletion;
}

export function calculateTokenCostUsd(tier: ModelTier, tokens: number): number {
  if (tokens <= 0) {
    return 0;
  }
  const profile = getTierCostProfile(tier);
  const raw = (tokens / 1000) * profile.costPer1kTokensUsd;
  return Number(raw.toFixed(6));
}

export function estimateNodeLatencyMs(tier: ModelTier, maxTokens: number): number {
  const profile = getTierCostProfile(tier);
  const generationOverhead = Math.round(maxTokens * (tier === "deterministic" ? 0.005 : 0.08));
  return profile.baseLatencyMs + generationOverhead;
}
