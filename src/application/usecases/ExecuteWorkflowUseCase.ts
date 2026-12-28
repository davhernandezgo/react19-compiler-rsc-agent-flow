import type {
  NodeExecutionTrace,
  WorkflowBlueprint,
  WorkflowExecutionReport,
} from "@/domain/entities/WorkflowGraph";
import type { IAgentNodeExecutor, IWorkflowRepository } from "@/domain/ports/IWorkflowPorts";
import { evaluateGuardrail } from "@/domain/services/GuardrailPolicy";
import type { TokenBucketLimiter } from "@/infrastructure/resilience/Resilience";
import { ValidateWorkflowUseCase } from "./ValidateWorkflowUseCase";

export interface ExecuteWorkflowParams {
  blueprint: WorkflowBlueprint;
  inputPrompt: string;
  simulateFailureNodeId?: string;
}

export class ExecuteWorkflowUseCase {
  constructor(
    private readonly executor: IAgentNodeExecutor,
    private readonly repository: IWorkflowRepository,
    private readonly validator: ValidateWorkflowUseCase,
    private readonly rateLimiter?: TokenBucketLimiter,
  ) {}

  async execute(params: ExecuteWorkflowParams): Promise<WorkflowExecutionReport> {
    const executionId = `exec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const executedAt = new Date().toISOString();

    if (this.rateLimiter && !this.rateLimiter.tryConsume(1)) {
      const report: WorkflowExecutionReport = {
        executionId,
        blueprintId: params.blueprint.id,
        blueprintName: params.blueprint.name,
        inputPrompt: params.inputPrompt,
        status: "blocked",
        executedAt,
        totalDurationMs: 0,
        totalTokensUsed: 0,
        totalCostUsd: 0,
        waveCount: 0,
        criticalPathNodeIds: [],
        traces: [],
        finalOutput: "Execution rejected by TokenBucket rate limiter. Please retry shortly.",
        validationErrors: ["RATE_LIMIT_EXCEEDED"],
      };
      await this.repository.saveExecutionReport(report);
      return report;
    }

    const inputGuard = evaluateGuardrail(params.inputPrompt);
    if (inputGuard.decision === "blocked") {
      const report: WorkflowExecutionReport = {
        executionId,
        blueprintId: params.blueprint.id,
        blueprintName: params.blueprint.name,
        inputPrompt: params.inputPrompt,
        status: "blocked",
        executedAt,
        totalDurationMs: 2,
        totalTokensUsed: 0,
        totalCostUsd: 0,
        waveCount: 0,
        criticalPathNodeIds: [],
        traces: [],
        finalOutput: `Guardrail blocked input prompt: ${inputGuard.warnings.join(" ")}`,
        validationErrors: inputGuard.matchedRules,
      };
      await this.repository.saveExecutionReport(report);
      return report;
    }

    const validation = this.validator.execute(params.blueprint);
    if (!validation.isValid) {
      const report: WorkflowExecutionReport = {
        executionId,
        blueprintId: params.blueprint.id,
        blueprintName: params.blueprint.name,
        inputPrompt: inputGuard.sanitizedText,
        status: "failed",
        executedAt,
        totalDurationMs: 0,
        totalTokensUsed: 0,
        totalCostUsd: 0,
        waveCount: validation.topology.waves.length,
        criticalPathNodeIds: validation.topology.criticalPathNodeIds,
        traces: [],
        finalOutput: `Workflow topology validation failed: ${validation.errors.join(" | ")}`,
        validationErrors: validation.errors,
      };
      await this.repository.saveExecutionReport(report);
      return report;
    }

    const nodeMap = new Map(params.blueprint.nodes.map((n) => [n.id, n]));
    const incomingMap = new Map<string, string[]>();
    for (const node of params.blueprint.nodes) {
      incomingMap.set(node.id, []);
    }
    for (const edge of params.blueprint.edges) {
      incomingMap.get(edge.target)?.push(edge.source);
    }

    const orphanSet = new Set(validation.topology.orphanNodeIds);
    const completedOutputs = new Map<string, string>();
    const traces: NodeExecutionTrace[] = [];

    let abortedStatus: "blocked" | "failed" | null = null;
    let totalDurationMs = 0;
    let totalTokensUsed = 0;
    let totalCostUsd = 0;

    for (let waveIndex = 0; waveIndex < validation.topology.waves.length; waveIndex++) {
      const waveNodeIds = validation.topology.waves[waveIndex] ?? [];
      const runnableIds = waveNodeIds.filter((id) => !orphanSet.has(id));

      for (const orphanId of waveNodeIds.filter((id) => orphanSet.has(id))) {
        const orphanNode = nodeMap.get(orphanId);
        if (!orphanNode) continue;
        traces.push({
          nodeId: orphanId,
          label: orphanNode.data.label,
          role: orphanNode.data.role,
          modelTier: orphanNode.data.modelTier,
          waveIndex,
          status: "skipped",
          startedAtOffsetMs: totalDurationMs,
          durationMs: 0,
          tokensUsed: 0,
          costUsd: 0,
          outputSummary: "Skipped unreachable node (not connected to a Trigger).",
          guardrailDecision: "pass",
          warnings: ["Unreachable from workflow trigger."],
        });
      }

      if (runnableIds.length === 0) continue;

      if (abortedStatus !== null) {
        for (const skippedId of runnableIds) {
          const node = nodeMap.get(skippedId);
          if (!node) continue;
          traces.push({
            nodeId: skippedId,
            label: node.data.label,
            role: node.data.role,
            modelTier: node.data.modelTier,
            waveIndex,
            status: "skipped",
            startedAtOffsetMs: totalDurationMs,
            durationMs: 0,
            tokensUsed: 0,
            costUsd: 0,
            outputSummary: `Skipped due to upstream ${abortedStatus} state.`,
            guardrailDecision: "pass",
            warnings: [],
          });
        }
        continue;
      }

      const waveStartOffset = totalDurationMs;
      const waveResults = await Promise.all(
        runnableIds.map(async (nodeId) => {
          const node = nodeMap.get(nodeId)!;
          const upstreamOutputs: Record<string, string> = {};
          for (const parentId of incomingMap.get(nodeId) ?? []) {
            const parentOutput = completedOutputs.get(parentId);
            if (parentOutput !== undefined) {
              upstreamOutputs[parentId] = parentOutput;
            }
          }
          const trace = await this.executor.executeNode({
            node,
            waveIndex,
            workflowInput: inputGuard.sanitizedText,
            upstreamOutputs,
            simulateFailureNodeId: params.simulateFailureNodeId,
          });
          return {
            ...trace,
            startedAtOffsetMs: waveStartOffset,
          };
        }),
      );

      let waveMaxDuration = 0;
      for (const trace of waveResults) {
        traces.push(trace);
        waveMaxDuration = Math.max(waveMaxDuration, trace.durationMs);
        totalTokensUsed += trace.tokensUsed;
        totalCostUsd += trace.costUsd;

        if (trace.status === "completed") {
          completedOutputs.set(trace.nodeId, trace.outputSummary);
        } else if (trace.status === "blocked") {
          abortedStatus = "blocked";
        } else if (trace.status === "failed") {
          abortedStatus = "failed";
        }
      }
      totalDurationMs += waveMaxDuration;
    }

    const synthesizerNode = params.blueprint.nodes.find((n) => n.data.role === "synthesizer");
    const lastCompletedTrace = [...traces].reverse().find((t) => t.status === "completed");
    const finalOutput =
      abortedStatus === null
        ? (synthesizerNode ? completedOutputs.get(synthesizerNode.id) : undefined) ??
          lastCompletedTrace?.outputSummary ??
          "Workflow completed with no output."
        : traces.find((t) => t.status === abortedStatus)?.outputSummary ??
          "Workflow execution halted.";

    const report: WorkflowExecutionReport = {
      executionId,
      blueprintId: params.blueprint.id,
      blueprintName: params.blueprint.name,
      inputPrompt: inputGuard.sanitizedText,
      status: abortedStatus ?? "succeeded",
      executedAt,
      totalDurationMs,
      totalTokensUsed,
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      waveCount: validation.topology.waves.length,
      criticalPathNodeIds: validation.topology.criticalPathNodeIds,
      traces,
      finalOutput,
      validationErrors: inputGuard.warnings,
    };

    await this.repository.saveExecutionReport(report);
    return report;
  }
}
