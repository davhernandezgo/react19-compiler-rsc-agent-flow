import { ExecuteWorkflowUseCase } from "@/application/usecases/ExecuteWorkflowUseCase";
import { ManageBlueprintsUseCase } from "@/application/usecases/ManageBlueprintsUseCase";
import { ValidateWorkflowUseCase } from "@/application/usecases/ValidateWorkflowUseCase";
import { DeterministicAgentExecutor } from "@/infrastructure/agents/DeterministicAgentExecutor";
import { InMemoryWorkflowRepository } from "@/infrastructure/repository/InMemoryWorkflowRepository";
import { CircuitBreaker, TokenBucketLimiter } from "@/infrastructure/resilience/Resilience";

interface AppContainer {
  repository: InMemoryWorkflowRepository;
  validator: ValidateWorkflowUseCase;
  executeUseCase: ExecuteWorkflowUseCase;
  manageBlueprints: ManageBlueprintsUseCase;
}

const globalForApp = globalThis as typeof globalThis & {
  __agentFlowContainer?: AppContainer;
};

export function getAppContainer(): AppContainer {
  if (globalForApp.__agentFlowContainer) {
    return globalForApp.__agentFlowContainer;
  }

  const maxTokens = Number(process.env.WORKFLOW_MAX_TOKEN_BUDGET ?? 32_000);
  const rps = Number(process.env.WORKFLOW_RATE_LIMIT_RPS ?? 6);
  const burst = Number(process.env.WORKFLOW_RATE_LIMIT_BURST ?? 12);

  const repository = new InMemoryWorkflowRepository();
  const circuitBreaker = new CircuitBreaker({ failureThreshold: 3, cooldownMs: 15_000 });
  const rateLimiter = new TokenBucketLimiter(burst, rps);
  const executor = new DeterministicAgentExecutor(circuitBreaker, 8);
  const validator = new ValidateWorkflowUseCase(maxTokens);
  const executeUseCase = new ExecuteWorkflowUseCase(
    executor,
    repository,
    validator,
    rateLimiter,
  );
  const manageBlueprints = new ManageBlueprintsUseCase(repository);

  const container: AppContainer = {
    repository,
    validator,
    executeUseCase,
    manageBlueprints,
  };

  globalForApp.__agentFlowContainer = container;
  return container;
}
