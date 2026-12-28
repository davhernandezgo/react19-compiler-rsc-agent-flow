import type { WorkflowBlueprint, WorkflowExecutionReport } from "@/domain/entities/WorkflowGraph";
import type { IWorkflowRepository } from "@/domain/ports/IWorkflowPorts";

export function createSeedBlueprints(): WorkflowBlueprint[] {
  const now = "2026-12-27T09:00:00.000Z";

  return [
    {
      id: "bp-incident-triage",
      name: "Autonomous Incident Triage DAG",
      slug: "incident-triage-dag",
      description:
        "Parallel log telemetry + runbook vector retrieval gated by PII guardrail scrubbing and formal root-cause critic verification.",
      category: "incident-ops",
      version: 1,
      updatedAt: now,
      nodes: [
        {
          id: "trigger-1",
          position: { x: 40, y: 220 },
          data: {
            label: "Alert Webhook Trigger",
            role: "trigger",
            modelTier: "deterministic",
            promptTemplate: "Normalize PagerDuty alert payload and extract service SLO context.",
            maxTokens: 256,
            timeoutMs: 1500,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "retriever-logs",
          position: { x: 340, y: 110 },
          data: {
            label: "Telemetry Log Retriever",
            role: "retriever",
            modelTier: "edge-slm",
            promptTemplate: "Fetch correlated p99 latency spikes and recent container restarts.",
            maxTokens: 1024,
            timeoutMs: 4000,
            temperature: 0.1,
            status: "idle",
          },
        },
        {
          id: "retriever-runbook",
          position: { x: 340, y: 330 },
          data: {
            label: "Runbook Vector Search",
            role: "retriever",
            modelTier: "edge-slm",
            promptTemplate: "Retrieve top matching SRE postmortems and rollback playbooks.",
            maxTokens: 1024,
            timeoutMs: 4000,
            temperature: 0.1,
            status: "idle",
          },
        },
        {
          id: "guardrail-pii",
          position: { x: 650, y: 220 },
          data: {
            label: "PII & Secret Gate",
            role: "guardrail",
            modelTier: "deterministic",
            promptTemplate: "Scrub API tokens, emails, and validate Shannon entropy bounds.",
            maxTokens: 256,
            timeoutMs: 1000,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "critic-rca",
          position: { x: 950, y: 220 },
          data: {
            label: "Root-Cause Critic",
            role: "critic",
            modelTier: "reasoning-llm",
            promptTemplate: "Verify causal link between deployment diff and error budget burn.",
            maxTokens: 2048,
            timeoutMs: 8000,
            temperature: 0.2,
            status: "idle",
          },
        },
        {
          id: "synth-incident",
          position: { x: 1260, y: 220 },
          data: {
            label: "SRE Action Synthesizer",
            role: "synthesizer",
            modelTier: "balanced-llm",
            promptTemplate: "Produce executive mitigation plan with rollback commands and owners.",
            maxTokens: 1536,
            timeoutMs: 6000,
            temperature: 0.2,
            status: "idle",
          },
        },
      ],
      edges: [
        { id: "e-t1-logs", source: "trigger-1", target: "retriever-logs", animated: true },
        { id: "e-t1-rb", source: "trigger-1", target: "retriever-runbook", animated: true },
        { id: "e-logs-guard", source: "retriever-logs", target: "guardrail-pii" },
        { id: "e-rb-guard", source: "retriever-runbook", target: "guardrail-pii" },
        { id: "e-guard-critic", source: "guardrail-pii", target: "critic-rca", conditionLabel: "clean" },
        { id: "e-critic-synth", source: "critic-rca", target: "synth-incident", conditionLabel: "verified" },
      ],
    },
    {
      id: "bp-rag-auditor",
      name: "RAG Citation & Hallucination Auditor",
      slug: "rag-citation-auditor",
      description:
        "Decomposes complex architectural questions, executes parallel retrieval + AST schema verification, and enforces citation grounding.",
      category: "rag-verification",
      version: 1,
      updatedAt: now,
      nodes: [
        {
          id: "trigger-rag",
          position: { x: 40, y: 220 },
          data: {
            label: "User Query Ingress",
            role: "trigger",
            modelTier: "deterministic",
            promptTemplate: "Validate query length, intent classification, and tenant scope.",
            maxTokens: 256,
            timeoutMs: 1200,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "planner-rag",
          position: { x: 330, y: 220 },
          data: {
            label: "Sub-Query Planner",
            role: "planner",
            modelTier: "balanced-llm",
            promptTemplate: "Split prompt into atomic verifiable sub-questions.",
            maxTokens: 1024,
            timeoutMs: 4000,
            temperature: 0.2,
            status: "idle",
          },
        },
        {
          id: "retriever-docs",
          position: { x: 640, y: 110 },
          data: {
            label: "Dense Vector Store",
            role: "retriever",
            modelTier: "edge-slm",
            promptTemplate: "Fetch primary documentation chunks with source URI metadata.",
            maxTokens: 1280,
            timeoutMs: 4000,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "tool-schema",
          position: { x: 640, y: 330 },
          data: {
            label: "Contract Schema Tool",
            role: "tool_executor",
            modelTier: "deterministic",
            promptTemplate: "Verify API symbols and version compatibility against lockfile.",
            maxTokens: 512,
            timeoutMs: 2500,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "critic-grounding",
          position: { x: 950, y: 220 },
          data: {
            label: "Citation Grounding Critic",
            role: "critic",
            modelTier: "reasoning-llm",
            promptTemplate: "Reject any unsupported claim lacking explicit chunk citation.",
            maxTokens: 1536,
            timeoutMs: 7000,
            temperature: 0.1,
            status: "idle",
          },
        },
        {
          id: "synth-rag",
          position: { x: 1250, y: 220 },
          data: {
            label: "Cited Answer Synthesizer",
            role: "synthesizer",
            modelTier: "balanced-llm",
            promptTemplate: "Assemble concise technical answer with inline source citations.",
            maxTokens: 1536,
            timeoutMs: 5000,
            temperature: 0.2,
            status: "idle",
          },
        },
      ],
      edges: [
        { id: "e-rag-1", source: "trigger-rag", target: "planner-rag", animated: true },
        { id: "e-rag-2", source: "planner-rag", target: "retriever-docs" },
        { id: "e-rag-3", source: "planner-rag", target: "tool-schema" },
        { id: "e-rag-4", source: "retriever-docs", target: "critic-grounding" },
        { id: "e-rag-5", source: "tool-schema", target: "critic-grounding" },
        { id: "e-rag-6", source: "critic-grounding", target: "synth-rag", conditionLabel: "grounded" },
      ],
    },
    {
      id: "bp-secops-ci",
      name: "CI/CD Security Patch & PR Verifier",
      slug: "secops-patch-pipeline",
      description:
        "Audits dependency CVEs, synthesizes minimal patch plans, enforces policy guardrails, and validates test coverage invariants.",
      category: "secops-ci",
      version: 1,
      updatedAt: now,
      nodes: [
        {
          id: "trigger-pr",
          position: { x: 40, y: 220 },
          data: {
            label: "PR Diff Event",
            role: "trigger",
            modelTier: "deterministic",
            promptTemplate: "Parse changed lockfiles and affected workspace packages.",
            maxTokens: 256,
            timeoutMs: 1200,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "tool-cve",
          position: { x: 340, y: 220 },
          data: {
            label: "OSV / CVE Sandbox Tool",
            role: "tool_executor",
            modelTier: "deterministic",
            promptTemplate: "Check transitive dependencies against OSV advisory database.",
            maxTokens: 512,
            timeoutMs: 3000,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "planner-patch",
          position: { x: 640, y: 220 },
          data: {
            label: "Minimal Patch Planner",
            role: "planner",
            modelTier: "balanced-llm",
            promptTemplate: "Compute semver-safe upgrade path avoiding breaking API changes.",
            maxTokens: 1280,
            timeoutMs: 5000,
            temperature: 0.1,
            status: "idle",
          },
        },
        {
          id: "guard-secops",
          position: { x: 940, y: 220 },
          data: {
            label: "Supply-Chain Guardrail",
            role: "guardrail",
            modelTier: "deterministic",
            promptTemplate: "Block postinstall scripts, unpinned hashes, or shell injection.",
            maxTokens: 256,
            timeoutMs: 1500,
            temperature: 0,
            status: "idle",
          },
        },
        {
          id: "synth-pr",
          position: { x: 1240, y: 220 },
          data: {
            label: "PR Audit Summary",
            role: "synthesizer",
            modelTier: "edge-slm",
            promptTemplate: "Emit Markdown PR checklist and automated verification verdict.",
            maxTokens: 1024,
            timeoutMs: 4000,
            temperature: 0.1,
            status: "idle",
          },
        },
      ],
      edges: [
        { id: "e-sec-1", source: "trigger-pr", target: "tool-cve", animated: true },
        { id: "e-sec-2", source: "tool-cve", target: "planner-patch" },
        { id: "e-sec-3", source: "planner-patch", target: "guard-secops" },
        { id: "e-sec-4", source: "guard-secops", target: "synth-pr", conditionLabel: "safe" },
      ],
    },
  ];
}

export class InMemoryWorkflowRepository implements IWorkflowRepository {
  private readonly blueprints = new Map<string, WorkflowBlueprint>();
  private readonly reports: WorkflowExecutionReport[] = [];

  constructor(seedBlueprints: WorkflowBlueprint[] = createSeedBlueprints()) {
    for (const bp of seedBlueprints) {
      this.blueprints.set(bp.id, structuredClone(bp));
    }
  }

  async listBlueprints(): Promise<WorkflowBlueprint[]> {
    return Array.from(this.blueprints.values()).map((bp) => structuredClone(bp));
  }

  async getBlueprintById(id: string): Promise<WorkflowBlueprint | null> {
    const found = this.blueprints.get(id);
    return found ? structuredClone(found) : null;
  }

  async saveBlueprint(blueprint: WorkflowBlueprint): Promise<WorkflowBlueprint> {
    const copy = structuredClone(blueprint);
    this.blueprints.set(copy.id, copy);
    return structuredClone(copy);
  }

  async listExecutionReports(limit = 10): Promise<WorkflowExecutionReport[]> {
    return this.reports.slice(0, limit).map((r) => structuredClone(r));
  }

  async saveExecutionReport(report: WorkflowExecutionReport): Promise<void> {
    this.reports.unshift(structuredClone(report));
    if (this.reports.length > 50) {
      this.reports.length = 50;
    }
  }
}
