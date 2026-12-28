import { describe, expect, it } from "vitest";
import type { WorkflowEdge, WorkflowNode } from "@/domain/entities/WorkflowGraph";
import {
  analyzeWorkflowTopology,
  computeAutoLayoutPositions,
} from "@/domain/services/DagTopologyPlanner";

function makeNode(
  id: string,
  role: WorkflowNode["data"]["role"],
  modelTier: WorkflowNode["data"]["modelTier"] = "balanced-llm",
): WorkflowNode {
  return {
    id,
    position: { x: 0, y: 0 },
    data: {
      label: id,
      role,
      modelTier,
      promptTemplate: "Analyze incoming telemetry and emit structured JSON.",
      maxTokens: 512,
      timeoutMs: 3000,
      temperature: 0.1,
      status: "idle",
    },
  };
}

describe("DagTopologyPlanner", () => {
  it("groups independent parallel branches into the same topological wave and finds critical path", () => {
    const nodes: WorkflowNode[] = [
      makeNode("t1", "trigger", "deterministic"),
      makeNode("fast-branch", "retriever", "edge-slm"),
      makeNode("slow-branch", "critic", "reasoning-llm"),
      makeNode("synth", "synthesizer", "balanced-llm"),
    ];
    const edges: WorkflowEdge[] = [
      { id: "e1", source: "t1", target: "fast-branch" },
      { id: "e2", source: "t1", target: "slow-branch" },
      { id: "e3", source: "fast-branch", target: "synth" },
      { id: "e4", source: "slow-branch", target: "synth" },
    ];

    const plan = analyzeWorkflowTopology(nodes, edges);

    expect(plan.isValid).toBe(true);
    expect(plan.hasCycle).toBe(false);
    expect(plan.waves).toEqual([
      ["t1"],
      ["fast-branch", "slow-branch"],
      ["synth"],
    ]);
    expect(plan.criticalPathNodeIds).toEqual(["t1", "slow-branch", "synth"]);
    expect(plan.orphanNodeIds).toEqual([]);
  });

  it("detects cycles and reports the exact cyclic nodes", () => {
    const nodes: WorkflowNode[] = [
      makeNode("t1", "trigger", "deterministic"),
      makeNode("a", "planner"),
      makeNode("b", "critic"),
    ];
    const edges: WorkflowEdge[] = [
      { id: "e1", source: "t1", target: "a" },
      { id: "e2", source: "a", target: "b" },
      { id: "e3", source: "b", target: "a" },
    ];

    const plan = analyzeWorkflowTopology(nodes, edges);

    expect(plan.isValid).toBe(false);
    expect(plan.hasCycle).toBe(true);
    expect(plan.cycleNodes).toEqual(["a", "b"]);
  });

  it("rejects missing trigger and self-loops, and warns on orphan nodes", () => {
    const nodes: WorkflowNode[] = [
      makeNode("p1", "planner"),
      makeNode("orphan", "tool_executor"),
    ];
    const edges: WorkflowEdge[] = [{ id: "self", source: "p1", target: "p1" }];

    const plan = analyzeWorkflowTopology(nodes, edges);

    expect(plan.isValid).toBe(false);
    expect(plan.errors.some((e) => e.includes("Self-loop"))).toBe(true);
    expect(plan.errors.some((e) => e.includes("Trigger"))).toBe(true);
  });

  it("flags unreachable nodes when a trigger exists", () => {
    const nodes: WorkflowNode[] = [
      makeNode("t1", "trigger", "deterministic"),
      makeNode("s1", "synthesizer"),
      makeNode("orphan", "retriever"),
    ];
    const edges: WorkflowEdge[] = [{ id: "e1", source: "t1", target: "s1" }];

    const plan = analyzeWorkflowTopology(nodes, edges);

    expect(plan.isValid).toBe(true);
    expect(plan.orphanNodeIds).toEqual(["orphan"]);
    expect(plan.warnings.some((w) => w.includes("Unreachable nodes"))).toBe(true);
  });

  it("computes non-overlapping auto-layout positions by topological wave", () => {
    const nodes: WorkflowNode[] = [
      makeNode("t1", "trigger", "deterministic"),
      makeNode("b1", "retriever"),
      makeNode("b2", "tool_executor"),
      makeNode("s1", "synthesizer"),
    ];
    const edges: WorkflowEdge[] = [
      { id: "e1", source: "t1", target: "b1" },
      { id: "e2", source: "t1", target: "b2" },
      { id: "e3", source: "b1", target: "s1" },
      { id: "e4", source: "b2", target: "s1" },
    ];

    const coords = computeAutoLayoutPositions(nodes, edges);

    expect(coords["t1"]!.x).toBeLessThan(coords["b1"]!.x);
    expect(coords["b1"]!.x).toBe(coords["b2"]!.x);
    expect(coords["b1"]!.y).not.toBe(coords["b2"]!.y);
    expect(coords["b1"]!.x).toBeLessThan(coords["s1"]!.x);
  });
});
