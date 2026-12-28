import { describe, expect, it } from "vitest";
import {
  createSeedBlueprints,
  InMemoryWorkflowRepository,
} from "@/infrastructure/repository/InMemoryWorkflowRepository";
import { CircuitBreaker, TokenBucketLimiter } from "@/infrastructure/resilience/Resilience";
import {
  ExecuteWorkflowInputSchema,
  WorkflowBlueprintSchema,
} from "@/infrastructure/schemas/WorkflowSchemas";

describe("Resilience, Schemas & Repository", () => {
  it("transitions CircuitBreaker through CLOSED -> OPEN -> HALF_OPEN -> CLOSED", () => {
    let now = 1000;
    const cb = new CircuitBreaker({ failureThreshold: 2, cooldownMs: 5000 }, () => now);

    expect(cb.getState()).toBe("CLOSED");
    expect(cb.canExecute()).toBe(true);

    cb.recordFailure();
    expect(cb.getState()).toBe("CLOSED");

    cb.recordFailure();
    expect(cb.getState()).toBe("OPEN");
    expect(cb.canExecute()).toBe(false);

    now += 5000;
    expect(cb.getState()).toBe("HALF_OPEN");
    expect(cb.canExecute()).toBe(true);

    cb.recordSuccess();
    expect(cb.getState()).toBe("CLOSED");
  });

  it("refills TokenBucketLimiter deterministically over time", () => {
    let now = 0;
    const limiter = new TokenBucketLimiter(2, 1, () => now);

    expect(limiter.tryConsume(1)).toBe(true);
    expect(limiter.tryConsume(1)).toBe(true);
    expect(limiter.tryConsume(1)).toBe(false);

    now += 1500;
    expect(limiter.availableTokens()).toBe(1.5);
    expect(limiter.tryConsume(1)).toBe(true);
  });

  it("validates blueprints and Server Action payloads with Zod", () => {
    const bp = createSeedBlueprints()[0]!;
    expect(WorkflowBlueprintSchema.safeParse(bp).success).toBe(true);
    expect(
      ExecuteWorkflowInputSchema.safeParse({
        blueprint: bp,
        inputPrompt: "Valid audit query",
      }).success,
    ).toBe(true);

    expect(
      ExecuteWorkflowInputSchema.safeParse({
        blueprint: bp,
        inputPrompt: "",
      }).success,
    ).toBe(false);
  });

  it("isolates repository state via deep cloning", async () => {
    const repo = new InMemoryWorkflowRepository();
    const list = await repo.listBlueprints();
    list[0]!.name = "Mutated externally";

    const fetched = await repo.getBlueprintById(list[0]!.id);
    expect(fetched?.name).not.toBe("Mutated externally");
  });
});
