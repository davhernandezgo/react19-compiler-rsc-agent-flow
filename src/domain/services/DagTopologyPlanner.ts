import type { TopologyPlan, WorkflowEdge, WorkflowNode } from "../entities/WorkflowGraph";
import {
  calculateTokenCostUsd,
  estimateNodeLatencyMs,
  estimateNodeTokens,
} from "./CostAndTokenEstimator";

export interface LayoutPosition {
  x: number;
  y: number;
}

/**
 * Analyzes a multi-agent workflow graph using Kahn's topological layering,
 * cycle detection, reachability from trigger nodes, and critical-path latency estimation.
 */
export function analyzeWorkflowTopology(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
): TopologyPlan {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (nodes.length === 0) {
    return {
      isValid: false,
      hasCycle: false,
      waves: [],
      cycleNodes: [],
      orphanNodeIds: [],
      triggerNodeIds: [],
      sinkNodeIds: [],
      criticalPathNodeIds: [],
      estimatedTotalLatencyMs: 0,
      estimatedTotalTokens: 0,
      estimatedCostUsd: 0,
      errors: ["Workflow must contain at least one node."],
      warnings: [],
    };
  }

  const nodeMap = new Map<string, WorkflowNode>();
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const node of nodes) {
    nodeMap.set(node.id, node);
    adjacency.set(node.id, []);
    inDegree.set(node.id, 0);
  }

  const validEdges: WorkflowEdge[] = [];
  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) {
      errors.push(`Edge "${edge.id}" references missing source or target node.`);
      continue;
    }
    if (edge.source === edge.target) {
      errors.push(`Self-loop detected on node "${edge.source}".`);
      continue;
    }
    const targets = adjacency.get(edge.source);
    if (targets && !targets.includes(edge.target)) {
      targets.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
      validEdges.push(edge);
    }
  }

  const triggerNodeIds = nodes
    .filter((node) => node.data.role === "trigger")
    .map((node) => node.id);

  if (triggerNodeIds.length === 0) {
    errors.push("Workflow requires at least one Trigger node as entry point.");
  }

  const hasSynthesizer = nodes.some((node) => node.data.role === "synthesizer");
  if (!hasSynthesizer) {
    warnings.push("No Synthesizer node configured; final response will use the last sink node.");
  }

  // Kahn's topological sort grouped by concurrent execution waves
  const workingInDegree = new Map(inDegree);
  let currentWave = nodes
    .filter((node) => (workingInDegree.get(node.id) ?? 0) === 0)
    .map((node) => node.id);

  const waves: string[][] = [];
  const processed = new Set<string>();

  while (currentWave.length > 0) {
    waves.push(currentWave);
    const nextWave: string[] = [];
    for (const nodeId of currentWave) {
      processed.add(nodeId);
      const neighbors = adjacency.get(nodeId) ?? [];
      for (const targetId of neighbors) {
        const nextDeg = (workingInDegree.get(targetId) ?? 0) - 1;
        workingInDegree.set(targetId, nextDeg);
        if (nextDeg === 0) {
          nextWave.push(targetId);
        }
      }
    }
    currentWave = nextWave;
  }

  const cycleNodes = nodes
    .filter((node) => !processed.has(node.id))
    .map((node) => node.id);
  const hasCycle = cycleNodes.length > 0 || errors.some((e) => e.startsWith("Self-loop"));

  if (cycleNodes.length > 0) {
    errors.push(
      `Cycle detected involving nodes: ${cycleNodes.join(", ")}. Agent workflows must be acyclic (DAG).`,
    );
  }

  // Reachability check from triggers (if any)
  const reachable = new Set<string>();
  const queue = [...triggerNodeIds];
  while (queue.length > 0) {
    const id = queue.shift();
    if (!id || reachable.has(id)) continue;
    reachable.add(id);
    for (const nextId of adjacency.get(id) ?? []) {
      if (!reachable.has(nextId)) {
        queue.push(nextId);
      }
    }
  }

  const orphanNodeIds =
    triggerNodeIds.length > 0
      ? nodes.filter((n) => !reachable.has(n.id)).map((n) => n.id)
      : [];

  if (orphanNodeIds.length > 0) {
    warnings.push(
      `Unreachable nodes from trigger: ${orphanNodeIds.join(", ")}. They will be skipped during execution.`,
    );
  }

  const sinkNodeIds = nodes
    .filter((node) => (adjacency.get(node.id)?.length ?? 0) === 0)
    .map((node) => node.id);

  // Critical path & cost estimation over topological waves
  let estimatedTotalTokens = 0;
  let estimatedCostUsd = 0;

  const nodeLatency = new Map<string, number>();
  for (const node of nodes) {
    const tokens = estimateNodeTokens(node.data.maxTokens, node.data.promptTemplate);
    estimatedTotalTokens += tokens;
    estimatedCostUsd += calculateTokenCostUsd(node.data.modelTier, tokens);
    nodeLatency.set(node.id, estimateNodeLatencyMs(node.data.modelTier, node.data.maxTokens));
  }

  const dist = new Map<string, number>();
  const predecessor = new Map<string, string | null>();
  for (const wave of waves) {
    for (const nodeId of wave) {
      const ownLatency = nodeLatency.get(nodeId) ?? 0;
      if (!dist.has(nodeId)) {
        dist.set(nodeId, ownLatency);
        predecessor.set(nodeId, null);
      }
      const currentDist = dist.get(nodeId) ?? ownLatency;
      for (const nextId of adjacency.get(nodeId) ?? []) {
        const candidateDist = currentDist + (nodeLatency.get(nextId) ?? 0);
        if (candidateDist > (dist.get(nextId) ?? -1)) {
          dist.set(nextId, candidateDist);
          predecessor.set(nextId, nodeId);
        }
      }
    }
  }

  let endNode: string | null = null;
  let maxLatency = 0;
  for (const [nodeId, totalLat] of dist.entries()) {
    if (totalLat >= maxLatency) {
      maxLatency = totalLat;
      endNode = nodeId;
    }
  }

  const criticalPathNodeIds: string[] = [];
  let cursor = endNode;
  while (cursor) {
    criticalPathNodeIds.unshift(cursor);
    cursor = predecessor.get(cursor) ?? null;
  }

  return {
    isValid: errors.length === 0,
    hasCycle,
    waves,
    cycleNodes,
    orphanNodeIds,
    triggerNodeIds,
    sinkNodeIds,
    criticalPathNodeIds,
    estimatedTotalLatencyMs: maxLatency,
    estimatedTotalTokens,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
    errors,
    warnings,
  };
}

/**
 * Computes deterministic non-overlapping horizontal DAG coordinates grouped by topological wave.
 */
export function computeAutoLayoutPositions(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
): Record<string, LayoutPosition> {
  const plan = analyzeWorkflowTopology(nodes, edges);
  const positions: Record<string, LayoutPosition> = {};

  const horizontalGap = 310;
  const verticalGap = 175;
  const startX = 60;
  const centerY = 260;

  const placed = new Set<string>();
  plan.waves.forEach((wave, waveIndex) => {
    const waveHeight = (wave.length - 1) * verticalGap;
    wave.forEach((nodeId, idx) => {
      positions[nodeId] = {
        x: startX + waveIndex * horizontalGap,
        y: Math.round(centerY - waveHeight / 2 + idx * verticalGap),
      };
      placed.add(nodeId);
    });
  });

  // Fallback for cyclic or unplaced nodes so they remain visible on canvas
  let fallbackIdx = 0;
  for (const node of nodes) {
    if (!placed.has(node.id)) {
      positions[node.id] = {
        x: startX + plan.waves.length * horizontalGap,
        y: 80 + fallbackIdx * verticalGap,
      };
      fallbackIdx += 1;
    }
  }

  return positions;
}
