import type { WorkflowBlueprint, WorkflowExecutionReport } from "@/domain/entities/WorkflowGraph";
import type { IWorkflowRepository } from "@/domain/ports/IWorkflowPorts";

export class ManageBlueprintsUseCase {
  constructor(private readonly repository: IWorkflowRepository) {}

  async listBlueprints(): Promise<WorkflowBlueprint[]> {
    return this.repository.listBlueprints();
  }

  async getBlueprint(id: string): Promise<WorkflowBlueprint | null> {
    return this.repository.getBlueprintById(id);
  }

  async saveBlueprint(blueprint: WorkflowBlueprint): Promise<WorkflowBlueprint> {
    const updated: WorkflowBlueprint = {
      ...blueprint,
      version: blueprint.version + 1,
      updatedAt: new Date().toISOString(),
    };
    return this.repository.saveBlueprint(updated);
  }

  async listRecentReports(limit = 10): Promise<WorkflowExecutionReport[]> {
    return this.repository.listExecutionReports(limit);
  }
}
