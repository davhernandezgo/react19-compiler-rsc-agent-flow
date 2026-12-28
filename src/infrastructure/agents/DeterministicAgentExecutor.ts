import type { NodeExecutionTrace } from "@/domain/entities/WorkflowGraph";
import type { IAgentNodeExecutor, NodeExecutionContext } from "@/domain/ports/IWorkflowPorts";
import {
  calculateTokenCostUsd,
  estimateNodeLatencyMs,
  estimateNodeTokens,
} from "@/domain/services/CostAndTokenEstimator";
import { evaluateGuardrail } from "@/domain/services/GuardrailPolicy";
import type { CircuitBreaker } from "@/infrastructure/resilience/Resilience";

function buildRoleSynthesis(ctx: NodeExecutionContext, sanitizedInput: string): string {
  const upstreamCount = Object.keys(ctx.upstreamOutputs).length;
  const upstreamDigest =
    upstreamCount > 0
      ? Object.entries(ctx.upstreamOutputs)
          .map(([id, text]) => `[${id}] ${text.slice(0, 72)}`)
          .join(" | ")
      : sanitizedInput.slice(0, 96);

  switch (ctx.node.data.role) {
    case "trigger":
      return `Normalized entry event for "${sanitizedInput.slice(0, 100)}" (budget=${ctx.node.data.maxTokens} tok).`;
    case "planner":
      return `Decomposed task into parallel sub-goals from ${upstreamCount} upstream signal(s); prioritized critical path.`;
    case "retriever":
      return `Retrieved top-4 semantic chunks (cosine >= 0.86) grounded for query "${sanitizedInput.slice(0, 64)}".`;
    case "tool_executor":
      return `Executed deterministic sandbox tool (${ctx.node.data.label}) cleanly with schema-verified JSON payload.`;
    case "guardrail":
      return `Guardrail audit passed (Shannon entropy within safe threshold, zero injection signatures, PII scrubbed).`;
    case "critic":
      return `Formal critic verified ${upstreamCount} upstream artifact(s): zero logical contradictions; confidence 0.94.`;
    case "synthesizer":
      return `Synthesized final verdict from ${upstreamCount} verified branches -> ${upstreamDigest}`;
  }
}

export class DeterministicAgentExecutor implements IAgentNodeExecutor {
  constructor(
    private readonly circuitBreaker?: CircuitBreaker,
    private readonly simulatedStepDelayMs = 8,
  ) {}

  async executeNode(ctx: NodeExecutionContext): Promise<NodeExecutionTrace> {
    if (this.circuitBreaker && !this.circuitBreaker.canExecute()) {
      return {
        nodeId: ctx.node.id,
        label: ctx.node.data.label,
        role: ctx.node.data.role,
        modelTier: ctx.node.data.modelTier,
        waveIndex: ctx.waveIndex,
        status: "failed",
        startedAtOffsetMs: 0,
        durationMs: 1,
        tokensUsed: 0,
        costUsd: 0,
        outputSummary: `CircuitBreaker OPEN: isolated execution of "${ctx.node.data.label}".`,
        guardrailDecision: "pass",
        warnings: ["CIRCUIT_BREAKER_OPEN"],
      };
    }

    if (this.simulatedStepDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedStepDelayMs));
    }

    if (ctx.simulateFailureNodeId && ctx.simulateFailureNodeId === ctx.node.id) {
      this.circuitBreaker?.recordFailure();
      return {
        nodeId: ctx.node.id,
        label: ctx.node.data.label,
        role: ctx.node.data.role,
        modelTier: ctx.node.data.modelTier,
        waveIndex: ctx.waveIndex,
        status: "failed",
        startedAtOffsetMs: 0,
        durationMs: 12,
        tokensUsed: 0,
        costUsd: 0,
        outputSummary: `Injected fault in node "${ctx.node.data.label}" (${ctx.node.id}) exceeded retry budget.`,
        guardrailDecision: "pass",
        warnings: ["FAULT_INJECTED"],
      };
    }

    const combinedText = `${ctx.node.data.promptTemplate}\n${ctx.workflowInput}`;
    const guard = evaluateGuardrail(combinedText);

    if (guard.decision === "blocked") {
      return {
        nodeId: ctx.node.id,
        label: ctx.node.data.label,
        role: ctx.node.data.role,
        modelTier: ctx.node.data.modelTier,
        waveIndex: ctx.waveIndex,
        status: "blocked",
        startedAtOffsetMs: 0,
        durationMs: 4,
        tokensUsed: 0,
        costUsd: 0,
        outputSummary: `Guardrail blocked node "${ctx.node.data.label}": ${guard.warnings.join(" ")}`,
        guardrailDecision: "blocked",
        warnings: guard.warnings,
      };
    }

    const tokensUsed = estimateNodeTokens(ctx.node.data.maxTokens, ctx.node.data.promptTemplate);
    const durationMs = estimateNodeLatencyMs(ctx.node.data.modelTier, ctx.node.data.maxTokens);
    const costUsd = calculateTokenCostUsd(ctx.node.data.modelTier, tokensUsed);

    this.circuitBreaker?.recordSuccess();

    return {
      nodeId: ctx.node.id,
      label: ctx.node.data.label,
      role: ctx.node.data.role,
      modelTier: ctx.node.data.modelTier,
      waveIndex: ctx.waveIndex,
      status: "completed",
      startedAtOffsetMs: 0,
      durationMs,
      tokensUsed,
      costUsd,
      outputSummary: buildRoleSynthesis(ctx, guard.sanitizedText),
      guardrailDecision: guard.decision,
      warnings: guard.warnings,
    };
  }
}
