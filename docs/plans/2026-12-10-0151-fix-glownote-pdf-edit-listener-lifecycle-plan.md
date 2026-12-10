---
title: Dispose GlowNote PDF Edit Listeners - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Dispose GlowNote PDF Edit Listeners - Plan

## Goal Capsule

Keep document handlers and temporary PDF edit controls tied to the edit that created them. Deliver the plan and verified change as local commits for the orchestrator.

## Product Contract

On `origin/master` at `5ee6cf4`, a zero-delay callback can attach the outside-click handler after its edit has closed. Viewer teardown also leaves active drag handlers attached to the document.

### Requirements

- R1. Dismiss, replace, or unmount an edit and clear its pending callbacks, listeners, and controls.
- R2. Preserve ordinary outside-click dismissal and resize persistence on mouseup.
- R3. Exercise the lifecycle through the mounted viewer in jsdom with fake timers, PDF.js and Chrome stubs, synthetic range geometry, and a fake highlighter.

## Planning Contract

- KTD1. Extend the existing edit disposer to own the outside-click timer, the drag and control handlers, and the edit DOM. Invoke it from viewer teardown as well as existing exit paths.
- KTD2. Cancel deferred viewer mouseup work when the viewer exits an edit or unmounts. Tie async deletion completion to the edit that initiated it.

### High-Level Technical Design

```mermaid
stateDiagram-v2
    [*] --> PendingOutsideClick: Open edit
    PendingOutsideClick --> Listening: Delay elapses
    Listening --> Listening: Drag and release
    PendingOutsideClick --> [*]: Dismiss, replace, or unmount
    Listening --> [*]: Dismiss, replace, or unmount
```

## Implementation Units

### U1. Dispose PDF edit sessions

**Files** Update `src/pdf/PdfViewer.svelte` and add `tests/component/pdf-edit-lifecycle.svelte.test.ts`.

**Approach** Apply KTD1 and KTD2. Follow the mounted component tests and use the shared Chrome fixture in `tests/setup.ts`.

**Execution note** Run the new tests against the base viewer before changing production code.

**Test scenarios**

- Cancel before the timer runs and verify that no outside-click listener attaches.
- Replace an edit before the timer runs and verify that only the new edit handles outside clicks.
- Unmount during a drag and verify that subsequent mouse events neither hit-test nor persist a resize.
- Click inside the active toolbar, then outside it, and verify dismissal happens only on the outside click.
- Unmount before deferred mouseup work runs and verify that it cannot open an edit.
- Resolve a pending deletion after opening another edit and verify that the newer edit stays open.

## Verification Contract

Run `scout_modules glownote && scout_node npm test -- --maxWorkers=2` with the installed Node 22 toolchain, or invoke the same npm command directly if the scout helpers are unavailable. Run the documented `pnpm test` before each commit. The orchestrator runs `pnpm e2e` on the host where Chrome for Testing is available.

## Definition of Done

The new component tests reproduce the lifecycle failures on the base and pass with the fix. The documented offline suite passes and the report records counts, exit codes, and the pending browser gate. Remove the temporary dependency link before handoff.
