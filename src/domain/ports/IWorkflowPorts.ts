import type {
  NodeExecutionTrace,
  WorkflowBlueprint,
  WorkflowExecutionReport,
  WorkflowNode,
} from "../entities/WorkflowGraph";

export interface NodeExecutionContext {
  node: WorkflowNode;
  waveIndex: number;
  workflowInput: string;
  upstreamOutputs: Record<string, string>;
  simulateFailureNodeId?: string;
}

export interface IAgentNodeExecutor {
  executeNode(ctx: NodeExecutionContext): Promise<NodeExecutionTrace>;
}

export interface IWorkflowRepository {
  listBlueprints(): Promise<WorkflowBlueprint[]>;
  getBlueprintById(id: string): Promise<WorkflowBlueprint | null>;
  saveBlueprint(blueprint: WorkflowBlueprint): Promise<WorkflowBlueprint>;
  listExecutionReports(limit?: number): Promise<WorkflowExecutionReport[]>;
  saveExecutionReport(report: WorkflowExecutionReport): Promise<void>;
}
