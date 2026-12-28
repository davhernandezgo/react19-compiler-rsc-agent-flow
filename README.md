# React 19 & RSC Autonomous Workflow Designer

[![React 19](https://img.shields.io/badge/React-19.1_Compiler-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15.5_RSC-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React Flow](https://img.shields.io/badge/xyflow-React_Flow_12-FF0072?style=for-the-badge)](https://reactflow.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest_Coverage-2EA44F?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![CI Status](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)](https://github.com/davhernandezgo/react19-compiler-rsc-agent-flow/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

> **Diseñador Visual e Intérprete de Workflows Multi-Agente en DAG** impulsado por **React 19 Compiler** (memoización automática sin `useMemo`/`useCallback`), **Next.js 15 React Server Components (RSC)**, **Server Actions tipadas con Zod**, **`@xyflow/react`** y **Clean Architecture**.

---

## 📑 Tabla de Contenidos

- [🎯 Motivación Técnica & "¿Por qué React 19 Compiler + RSC?"](#-motivación-técnica--por-qué-react-19-compiler--rsc)
- [📊 Tabla Comparativa de Trade-Offs](#-tabla-comparativa-de-trade-offs)
- [📐 Arquitectura & Diagramas Mermaid](#-arquitectura--diagramas-mermaid)
  - [1. Clean Architecture & Frontera RSC / Client Compiler](#1-clean-architecture--frontera-rsc--client-compiler)
  - [2. Secuencia: RSC Seed, Optimistic Execution & Topological Waves](#2-secuencia-rsc-seed-optimistic-execution--topological-waves)
- [🔬 Deep-Dive: ¿Cómo se Hizo y Cómo Funciona por Dentro?](#-deep-dive-cómo-se-hizo-y-cómo-funciona-por-dentro)
- [📂 Estructura del Código](#-estructura-del-código)
- [🚀 Guía de Inicio Rápido (Paso a Paso)](#-guía-de-inicio-rápido-paso-a-paso)
- [🧪 Estrategia de Pruebas & Calidad](#-estrategia-de-pruebas--calidad)
- [👤 Autor y Contacto](#-autor-y-contacto)

---

## 🎯 Motivación Técnica & "¿Por qué React 19 Compiler + RSC?"

Construir diseñadores visuales de grafos para agentes autónomos (*Autonomous Agent Studios*) expone **tres problemas críticos** en aplicaciones React tradicionales:

1. **Cascadas de re-render en grafos interactivos (`O(N)` renders al arrastrar o editar un nodo)**: En editores basados en React Flow (`@xyflow/react`), editar el prompt de un nodo o actualizar su estado de ejecución suele invalidar referencias de callbacks y objetos, forzando a los equipos a llenar el código de `React.memo`, `useMemo` y `useCallback` frágiles donde una sola prop mal memorizada rompe el rendimiento.
2. **Waterfalls de carga inicial y endpoints REST redundantes**: Las SPAs tradicionales montan el lienzo vacío, muestran un *spinner*, descargan los blueprints por `fetch('/api/blueprints')` y recién calculan la topología DAG en el cliente.
3. **Orquestación insegura y sin control de ciclos o presupuesto**: Permitir conectar nodos libremente sin validación topológica previa (detección de ciclos y nodos huérfanos), sin límite de presupuesto de tokens ni *guardrails* deterministas contra *prompt injection* o fuga de PII expone la ejecución a bucles infinitos y fugas de secretos.

**`react19-compiler-rsc-agent-flow`** resuelve estos tres desafíos de raíz:

- **React 19 Compiler (`babel-plugin-react-compiler@1.0.0` + `experimental.reactCompiler: true`)**: El compilador analiza el grafo de flujo de datos en tiempo de compilación y memoiza automáticamente componentes (`AgentNodeCard`, `NodeInspectorPanel`, `ExecutionTelemetryPanel`) y expresiones derivadas sin escribir un solo `useMemo`, `useCallback` ni `React.memo`.
- **Next.js 15 RSC + Server Actions (`useActionState` + `useOptimistic`)**: `page.tsx` pre-carga los blueprints y reportes en el servidor sin *client waterfall*. Al pulsar **Execute DAG**, `useOptimistic` transiciona inmediatamente los nodos alcanzables a `running` (`0 ms`) mientras `executeWorkflowServerAction` valida el payload con `Zod` y ejecuta las olas topológicas en el servidor.
- **Planificador Topológico DAG + Guardrails + Resiliencia**: Kahn's algorithm agrupa ramas independientes en olas paralelas, calcula el camino crítico (`criticalPathNodeIds`), aplica `GuardrailPolicy` (reglas + entropía de Shannon $H(X)$ + redacción automática de PII) y protege cada nodo con `CircuitBreaker` y `TokenBucketLimiter`.

---

## 📊 Tabla Comparativa de Trade-Offs

| Dimensión Arquitectónica | React 18 SPA + Memoización Manual | Backend API REST + Cliente Desacoplado | **React 19 Compiler + Next.js 15 RSC + Server Actions (Este Proyecto)** |
| :--- | :--- | :--- | :--- |
| **Granularidad de re-renders en Canvas** | Manual (`useMemo` / `useCallback` / `React.memo`), propenso a bugs | Manual en cliente | **Automática en compilación vía React 19 Compiler (`eslint-plugin-react-compiler`)** |
| **Carga Inicial de Blueprints** | *Client fetch waterfall* tras hidratar el bundle | Múltiples roundtrips `/api/blueprints` + `/api/validate` | **Zero-waterfall SSR/RSC desde `page.tsx` directo al shell** |
| **Mutaciones y Estado Optimista** | `useState` + `try/catch` + sincronización manual | Hooks externos o estado duplicado | **Nativo en React 19: `useActionState` + `useOptimistic` + `useTransition`** |
| **Seguridad del Motor de Ejecución** | Lógica expuesta o duplicada en cliente | Contratos REST separados | **Server Actions (`"use server"`) con validación Zod en frontera** |
| **Trade-Off Principal** | Código verboso y difícil de mantener | Mayor boilerplate de red y tipos | **Exige pureza estricta en render (sin mutaciones in-place ni side effects en render)** |

---

## 📐 Arquitectura & Diagramas Mermaid

### 1. Clean Architecture & Frontera RSC / Client Compiler

```mermaid
flowchart TD
    subgraph Presentation ["Presentation Layer — Next.js 15 RSC & React 19 Compiler (src/app & src/components)"]
        RSC["app/page.tsx (Async RSC)<br/>Pre-carga blueprints + topología sin waterfall"]
        Actions["app/actions.ts ('use server')<br/>Server Actions validadas con Zod"]
        Shell["WorkflowDesignerShell.tsx ('use client')<br/>useActionState · useOptimistic · useTransition"]
        Canvas["AgentFlowCanvas.tsx & AgentNodeCard.tsx<br/>(@xyflow/react + Auto-memoización React Compiler)"]
        Panels["NodeInspectorPanel & ExecutionTelemetryPanel<br/>(Wave traces · Critical path · Costo USD)"]
    end

    subgraph Application ["Application Layer — Use Cases (src/application)"]
        ValidateUC["ValidateWorkflowUseCase<br/>(Topología + Budget Cap + Guardrails por nodo)"]
        ExecuteUC["ExecuteWorkflowUseCase<br/>(Ejecución paralela por olas topológicas)"]
        ManageUC["ManageBlueprintsUseCase<br/>(Versionado y catálogo de blueprints)"]
    end

    subgraph Domain ["Domain Layer — Pure TypeScript (src/domain · Zero Framework Deps)"]
        Entities["WorkflowBlueprint · WorkflowNode · TopologyPlan · Report"]
        Planner["DagTopologyPlanner<br/>(Kahn's Waves · Cycle Detection · Critical Path · Auto-Layout)"]
        Guardrail["GuardrailPolicy<br/>(Prompt Injection · PII Redaction · Shannon Entropy H(X))"]
        Estimator["CostAndTokenEstimator<br/>(Presupuesto y latencia por ModelTier)"]
        Ports["<<interface>> IAgentNodeExecutor<br/><<interface>> IWorkflowRepository"]
    end

    subgraph Infrastructure ["Infrastructure Layer — Adapters & Resilience (src/infrastructure)"]
        Schemas["WorkflowSchemas.ts (Zod Contracts)"]
        Executor["DeterministicAgentExecutor<br/>(Simulación multi-rol + Fault Injection)"]
        Repo["InMemoryWorkflowRepository<br/>(3 Blueprints Seed + Aislamiento structuredClone)"]
        Resilience["CircuitBreaker (3 estados) · TokenBucketLimiter"]
    end

    RSC --> ManageUC
    RSC --> ValidateUC
    RSC --> Shell
    Shell --> Canvas
    Shell --> Panels
    Shell --> Actions
    Actions --> Schemas
    Actions --> ExecuteUC
    Actions --> ValidateUC
    Actions --> ManageUC
    ExecuteUC --> Guardrail
    ExecuteUC --> ValidateUC
    ExecuteUC --> Ports
    ValidateUC --> Planner
    ValidateUC --> Guardrail
    Planner --> Estimator
    Executor -.implements.-> Ports
    Repo -.implements.-> Ports
    Executor --> Guardrail
    Executor --> Resilience
```

**Explicación por bloques:**
- **Presentation (`src/app`, `src/components`)**: `page.tsx` actúa como punto de entrada Async RSC sirviendo los blueprints iniciales y la topología calculada en el servidor. `WorkflowDesignerShell.tsx` orquesta la interacción con `useActionState` y `useOptimistic` mientras el React 19 Compiler optimiza `AgentFlowCanvas`, `AgentNodeCard`, `NodeInspectorPanel` y `ExecutionTelemetryPanel`.
- **Application (`src/application`)**: Implementa los casos de uso de validación (`ValidateWorkflowUseCase`), ejecución concurrente por olas (`ExecuteWorkflowUseCase`) y gestión versionada (`ManageBlueprintsUseCase`).
- **Domain (`src/domain`)**: 100% TypeScript puro sin dependencias de React ni Next.js. Contiene el algoritmo de Kahn por niveles, detección de ciclos y nodos huérfanos, camino crítico, políticas de seguridad por entropía de Shannon y modelo de costos.
- **Infrastructure (`src/infrastructure`)**: Contratos Zod, ejecutor multi-rol con inyección de fallos, repositorio con 3 blueprints productivos pre-cargados y primitivas `CircuitBreaker` + `TokenBucketLimiter`.

---

### 2. Secuencia: RSC Seed, Optimistic Execution & Topological Waves

```mermaid
sequenceDiagram
    autonumber
    actor User as Ingeniero / Usuario
    participant RSC as Next.js 15 RSC (page.tsx)
    participant UI as React 19 Client (useOptimistic + Compiler)
    participant SA as Server Action (actions.ts + Zod)
    participant Guard as GuardrailPolicy & TokenBucket
    participant DAG as ExecuteWorkflowUseCase (Kahn Waves)

    RSC-->>UI: HTML + Initial Blueprints & Topology (0ms client waterfall)
    User->>UI: Edita nodos en @xyflow/react y pulsa "Execute DAG"
    UI->>UI: setOptimisticNodes(running) sin esperar red
    UI->>SA: executeWorkflowServerAction(blueprint, inputPrompt)
    SA->>SA: ExecuteWorkflowInputSchema.safeParse()
    SA->>Guard: tryConsume() + evaluateGuardrail(inputPrompt)

    alt Prompt Injection / Alta Entropía / Rate Limit
        Guard-->>SA: decision = "blocked"
        SA-->>UI: WorkflowExecutionReport (status="blocked", 0 tokens)
    else Válido (o PII redactada)
        SA->>DAG: Ejecuta waves[0..k] secuencialmente, nodos internos en Promise.all()
        alt Nodo con Fault Injection o CircuitBreaker OPEN
            DAG-->>SA: Marca nodo "failed" y nodos posteriores "skipped"
        else Todas las olas completadas
            DAG-->>SA: Synthesized Report + latencia crítica + costo USD
        end
        SA-->>UI: Actualiza nodos, métricas y tabla de trazas
    end
```

---

## 🔬 Deep-Dive: ¿Cómo se Hizo y Cómo Funciona por Dentro?

### 1. React 19 Compiler en Next.js 15 sin Memoización Manual

En `next.config.ts` habilitamos el compilador oficial (`babel-plugin-react-compiler@1.0.0`) y en `eslint.config.mjs` activamos `"react-compiler/react-compiler": "error"`. Esto permite escribir componentes limpios en `src/components/` sin envolver cada callback en `useCallback` ni cada objeto derivado en `useMemo`:

```ts
// next.config.ts
const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    reactCompiler: true,
  },
};
```

El compilador transforma automáticamente `AgentNodeCard`, `AgentFlowCanvas` y `NodeInspectorPanel` para memorizar tanto los JSX subtrees como los handlers cuando el usuario selecciona o edita un único nodo.

### 2. Server Actions + `useActionState` + `useOptimistic` (React 19)

En `WorkflowDesignerShell.tsx`, la ejecución de un grafo combina tres primitivas nativas de React 19:
1. `useOptimistic` marca inmediatamente como `running` los nodos alcanzables y como `skipped` los nodos huérfanos en `0 ms`.
2. `useActionState` despacha `executeWorkflowServerAction` (`"use server"`), validado con `ExecuteWorkflowInputSchema` (`Zod`).
3. Al recibir el `WorkflowExecutionReport`, cada nodo del canvas refleja su latencia real, tokens consumidos y resumen de salida.

### 3. Planificador Topológico por Olas y Camino Crítico (`DagTopologyPlanner.ts`)

`analyzeWorkflowTopology` implementa el algoritmo de Kahn agrupando nodos por niveles de dependencia (`waves: string[][]`). Las ramas independientes dentro de la misma ola (por ejemplo, *Telemetry Log Retriever* y *Runbook Vector Search*) se ejecutan concurrentemente con `Promise.all(...)`:

```ts
// src/domain/services/DagTopologyPlanner.ts
while (currentWave.length > 0) {
  waves.push(currentWave);
  const nextWave: string[] = [];
  for (const nodeId of currentWave) {
    processed.add(nodeId);
    for (const targetId of adjacency.get(nodeId) ?? []) {
      const nextDeg = (workingInDegree.get(targetId) ?? 0) - 1;
      workingInDegree.set(targetId, nextDeg);
      if (nextDeg === 0) nextWave.push(targetId);
    }
  }
  currentWave = nextWave;
}
```

Además detecta ciclos exactos (`cycleNodes`), nodos inalcanzables desde `trigger` (`orphanNodeIds`), camino crítico ponderado por latencia (`criticalPathNodeIds`) y genera coordenadas sin solapamiento para el botón **Auto-Layout DAG** (`computeAutoLayoutPositions`).

### 4. Guardrails Deterministas + Entropía de Shannon $H(X)$ (`GuardrailPolicy.ts`)

Antes de consumir tokens o ejecutar agentes, `evaluateGuardrail` aplica tres barreras deterministas:
- **Reglas de inyección y comandos destructivos** (`ignore previous instructions`, `reveal system prompt`, `rm -rf /`, `<script>`, `DROP TABLE`).
- **Detector de ofuscación por entropía de Shannon** $H(X) = -\sum p_i \log_2(p_i)$: bloquea payloads de $\ge 48$ caracteres con $H(X) > 4.85$ bits/carácter y densidad simbólica $\ge 0.28$.
- **Redacción automática de PII y secretos** (`sk-*`, `AKIA*`, SSN, correos electrónicos) devolviendo `decision: "redacted"` y propagando únicamente `sanitizedText` hacia los agentes posteriores.

---

## 📂 Estructura del Código

```text
react19-compiler-rsc-agent-flow/
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md               # Checklist estándar de PR
│   └── workflows/ci.yml                       # CI: lint, typecheck, Vitest coverage, Next build & Docker
├── public/
│   └── favicon.svg
├── src/
│   ├── domain/                                # Núcleo puro (0 dependencias de React/Next)
│   │   ├── entities/WorkflowGraph.ts          # Entidades DAG, roles, trazas y reportes
│   │   ├── ports/IWorkflowPorts.ts            # Puertos IAgentNodeExecutor e IWorkflowRepository
│   │   └── services/
│   │       ├── CostAndTokenEstimator.ts       # Modelo de costos y latencia por ModelTier
│   │       ├── DagTopologyPlanner.ts          # Kahn waves, ciclos, camino crítico y auto-layout
│   │       └── GuardrailPolicy.ts             # Anti-inyección, PII scrubbing y entropía H(X)
│   ├── application/
│   │   └── usecases/
│   │       ├── ExecuteWorkflowUseCase.ts      # Ejecución DAG wave-by-wave con rate limit y abort
│   │       ├── ManageBlueprintsUseCase.ts     # Catálogo y versionado de blueprints
│   │       └── ValidateWorkflowUseCase.ts     # Validación de topología, presupuesto y políticas
│   ├── infrastructure/
│   │   ├── agents/DeterministicAgentExecutor.ts # Ejecutor multi-rol + CircuitBreaker + Fault Injection
│   │   ├── repository/InMemoryWorkflowRepository.ts # 3 blueprints seed + aislamiento structuredClone
│   │   ├── resilience/Resilience.ts           # CircuitBreaker (3 estados) y TokenBucketLimiter
│   │   ├── schemas/WorkflowSchemas.ts         # Contratos estrictos con Zod
│   │   └── container.ts                       # Composition Root singleton (globalThis)
│   ├── app/
│   │   ├── actions.ts                         # Next.js 15 Server Actions ("use server")
│   │   ├── globals.css                        # Tailwind CSS v4 + estilos @xyflow/react
│   │   ├── layout.tsx                         # Root Layout oscuro
│   │   └── page.tsx                           # Async RSC entry point (zero client waterfall)
│   └── components/
│       ├── AgentFlowCanvas.tsx                # Canvas interactivo @xyflow/react + Auto-Layout
│       ├── AgentNodeCard.tsx                  # Nodo custom compilado por React 19 Compiler
│       ├── ExecutionTelemetryPanel.tsx        # Métricas, camino crítico y trazas por ola
│       ├── NodeInspectorPanel.tsx             # Inspector y editor en vivo de nodos
│       └── WorkflowDesignerShell.tsx          # Shell React 19 (useActionState + useOptimistic)
├── tests/
│   ├── application/workflowUseCases.test.ts   # Pruebas de casos de uso, olas, PII y fault injection
│   ├── domain/dagTopologyPlanner.test.ts      # Kahn waves, ciclos, self-loops, huérfanos y layout
│   ├── domain/guardrailPolicy.test.ts         # Inyección, redacción PII y entropía de Shannon
│   └── infrastructure/resilienceAndSchemas.test.ts # CircuitBreaker, TokenBucket, Zod y Repo
├── Dockerfile                                 # Multi-stage Node 22 Alpine (Next.js standalone)
├── eslint.config.mjs                          # ESLint 9 + Next Core Web Vitals + React Compiler
├── next.config.ts                             # Next.js 15 con experimental.reactCompiler: true
├── package.json
├── tsconfig.json                              # TypeScript 5.8 estricto
└── vitest.config.ts                           # Vitest + @vitest/coverage-v8 con umbrales
```

---

## 🚀 Guía de Inicio Rápido (Paso a Paso)

### Prerrequisitos
- **Node.js** `>= 20.3` (recomendado `22 LTS`)
- **npm** `>= 10`
- *(Opcional)* **Docker** para validar el build productivo `standalone`

### 1. Clonar e instalar dependencias

```bash
git clone git@github.com:davhernandezgo/react19-compiler-rsc-agent-flow.git
cd react19-compiler-rsc-agent-flow
cp .env.example .env
npm install
```

### 2. Ejecutar en modo desarrollo

```bash
npm run dev
```

Abre `http://localhost:3000`. Desde la interfaz puedes:
- Cambiar entre los 3 blueprints pre-cargados por RSC (*Autonomous Incident Triage DAG*, *RAG Citation & Hallucination Auditor*, *CI/CD Security Patch & PR Verifier*).
- Añadir nodos (`Planner`, `Retriever`, `Tool`, `Guardrail`, `Critic`), conectar aristas, editar parámetros y pulsar **Auto-Layout DAG**.
- Probar los presets **Normal SRE Incident**, **PII Redaction Gate**, **Test Guardrail Injection** o seleccionar un nodo en **Fault Injection** para observar el aislamiento de fallos y omisión de olas posteriores.

### 3. Verificación de calidad, tests y build de producción

```bash
# Lint (ESLint + reglas de React 19 Compiler & Next.js) + TypeScript estricto
npm run lint
npm run typecheck

# Suite de pruebas unitarias e integración con reporte de cobertura
npm run test:coverage

# Build productivo RSC + React Compiler (standalone)
npm run build
npm run start
```

### 4. Variables de entorno (`.env.example`)

```dotenv
NODE_ENV=development
PORT=3000
WORKFLOW_RATE_LIMIT_RPS=6
WORKFLOW_RATE_LIMIT_BURST=12
WORKFLOW_MAX_TOKEN_BUDGET=32000
```

### 5. Ejecución con Docker

```bash
docker build -t react19-compiler-rsc-agent-flow .
docker run -p 3000:3000 react19-compiler-rsc-agent-flow
```

---

## 🧪 Estrategia de Pruebas & Calidad

La suite de **Vitest** (`vitest.config.ts`) valida las capas de Dominio, Aplicación e Infraestructura con reporte de cobertura `v8` y umbrales mínimos configurados (`lines >= 85%`, `functions >= 85%`, `branches >= 80%`):

- **Dominio (`tests/domain/`)**:
  - `dagTopologyPlanner.test.ts`: agrupación por olas paralelas de Kahn, detección exacta de nodos en ciclo, rechazo de *self-loops* y ausencia de `Trigger`, advertencia de nodos huérfanos inalcanzables, cálculo de camino crítico y coordenadas de `computeAutoLayoutPositions`.
  - `guardrailPolicy.test.ts`: prompts válidos, payloads vacíos o sobredimensionados (`> 4000`), inyección de prompts / comandos destructivos / XSS+SQLi, redacción automática de PII (`sk-*`, `AKIA*`, emails) y payloads ofuscados de alta entropía de Shannon ($H(X) > 4.85$).
- **Aplicación (`tests/application/`)**:
  - `workflowUseCases.test.ts`: validación de los 3 blueprints seed, límite de presupuesto de tokens, ejecución paralela multi-ola con propagación de redacción PII, bloqueo temprano ante inyección (`0` tokens consumidos), inyección de fallos omitiendo olas descendientes, agotamiento de `TokenBucketLimiter` y versionado al guardar blueprints.
- **Infraestructura (`tests/infrastructure/`)**:
  - `resilienceAndSchemas.test.ts`: transiciones completas de `CircuitBreaker` (`CLOSED → OPEN → HALF_OPEN → CLOSED`), recarga determinista de `TokenBucketLimiter`, validación contractual Zod y aislamiento por clonado profundo en `InMemoryWorkflowRepository`.

---

## 👤 Autor y Contacto

**David E. Hernandez G.** — Senior Backend & Distributed Systems Engineer

- **GitHub**: [@davhernandezgo](https://github.com/davhernandezgo)
- **LinkedIn**: [linkedin.com/in/davhernandezgo](https://www.linkedin.com/in/davhernandezgo/)
- **Email**: `sordost2001@gmail.com`

---

<sub>Proyecto desarrollado como parte del laboratorio semanal **Weekly Deep Tech & AI Lab (Week 7)** bajo licencia [MIT](LICENSE).</sub>
