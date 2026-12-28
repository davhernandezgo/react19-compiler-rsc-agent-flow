import type { TopologyPlan, WorkflowBlueprint } from "@/domain/entities/WorkflowGraph";
import { analyzeWorkflowTopology } from "@/domain/services/DagTopologyPlanner";
import { evaluateGuardrail } from "@/domain/services/GuardrailPolicy";

export interface WorkflowValidationResult {
  isValid: boolean;
  topology: TopologyPlan;
  errors: string[];
  warnings: string[];
}

export class ValidateWorkflowUseCase {
  constructor(private readonly maxBudgetTokens = 32_000) {}

  execute(blueprint: Pick<WorkflowBlueprint, "nodes" | "edges">): WorkflowValidationResult {
    const topology = analyzeWorkflowTopology(blueprint.nodes, blueprint.edges);
    const errors = [...topology.errors];
    const warnings = [...topology.warnings];

    if (topology.estimatedTotalTokens > this.maxBudgetTokens) {
      errors.push(
        `Projected token budget (${topology.estimatedTotalTokens}) exceeds safe workflow cap (${this.maxBudgetTokens}).`,
      );
    }

    for (const node of blueprint.nodes) {
      const guard = evaluateGuardrail(node.data.promptTemplate);
      if (guard.decision === "blocked") {
        errors.push(
          `Node "${node.data.label}" (${node.id}) failed guardrail policy: ${guard.warnings.join(" ")}`,
        );
      } else if (guard.decision === "redacted") {
        warnings.push(
          `Node "${node.data.label}" (${node.id}) contains sensitive patterns: ${guard.warnings.join(" ")}`,
        );
      }
    }

    return {
      isValid: errors.length === 0,
      topology,
      errors,
      warnings,
    };
  }
}
