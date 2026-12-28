"use server";

import type {
  TopologyPlan,
  WorkflowBlueprint,
  WorkflowExecutionReport,
} from "@/domain/entities/WorkflowGraph";
import { getAppContainer } from "@/infrastructure/container";
import {
  ExecuteWorkflowInputSchema,
  ValidateWorkflowInputSchema,
  WorkflowBlueprintSchema,
} from "@/infrastructure/schemas/WorkflowSchemas";

export interface ExecuteActionState {
  ok: boolean;
  report: WorkflowExecutionReport | null;
  error: string | null;
}

export async function executeWorkflowServerAction(
  _prevState: ExecuteActionState,
  payload: {
    blueprint: WorkflowBlueprint;
    inputPrompt: string;
    simulateFailureNodeId?: string;
  },
): Promise<ExecuteActionState> {
  const parsed = ExecuteWorkflowInputSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      report: null,
      error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    };
  }

  const container = getAppContainer();
  const report = await container.executeUseCase.execute({
    blueprint: parsed.data.blueprint,
    inputPrompt: parsed.data.inputPrompt,
    simulateFailureNodeId: parsed.data.simulateFailureNodeId,
  });

  return {
    ok: report.status === "succeeded",
    report,
    error: report.status === "succeeded" ? null : report.finalOutput,
  };
}

export async function validateWorkflowServerAction(payload: {
  nodes: WorkflowBlueprint["nodes"];
  edges: WorkflowBlueprint["edges"];
}): Promise<{
  isValid: boolean;
  topology: TopologyPlan | null;
  errors: string[];
  warnings: string[];
}> {
  const parsed = ValidateWorkflowInputSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      isValid: false,
      topology: null,
      errors: parsed.error.issues.map((i) => i.message),
      warnings: [],
    };
  }

  const container = getAppContainer();
  return container.validator.execute(parsed.data);
}

export async function saveBlueprintServerAction(blueprint: WorkflowBlueprint): Promise<{
  ok: boolean;
  blueprint: WorkflowBlueprint | null;
  error: string | null;
}> {
  const parsed = WorkflowBlueprintSchema.safeParse(blueprint);
  if (!parsed.success) {
    return {
      ok: false,
      blueprint: null,
      error: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const container = getAppContainer();
  const saved = await container.manageBlueprints.saveBlueprint(parsed.data);
  return {
    ok: true,
    blueprint: saved,
    error: null,
  };
}
