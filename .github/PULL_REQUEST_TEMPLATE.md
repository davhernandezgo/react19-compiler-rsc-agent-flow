## Summary

<!-- Concise summary of the React 19 Compiler optimization, RSC Server Action workflow feature, DAG execution engine change, or CI/CD improvement. -->

## Scope

- [ ] Domain core (`src/domain/`) — workflow DAG entities, topological planner, guardrails, cost/latency estimator
- [ ] Application use cases (`src/application/`) — workflow execution engine, validation, template catalog
- [ ] Infrastructure adapters (`src/infrastructure/`) — repositories, resilience (Circuit Breaker / Token Bucket), telemetry
- [ ] Next.js 15 App Router / RSC / React 19 UI (`src/app/`, `src/components/`) — Server Components, Server Actions, `@xyflow/react` canvas
- [ ] Automated tests & coverage (`tests/`)
- [ ] CI/CD, Docker, or documentation (`README.md`)

## Verification Checklist

- [ ] `npm run lint` (ESLint + React Compiler / Next.js rules) passes with 0 errors
- [ ] `npm run typecheck` (`tsc --noEmit` strict) passes with 0 errors
- [ ] `npm run test:coverage` (Vitest) passes and meets coverage thresholds
- [ ] `npm run build` (Next.js 15 production RSC + React Compiler build) succeeds
- [ ] `docker build` succeeds cleanly (when `Dockerfile` is present)
