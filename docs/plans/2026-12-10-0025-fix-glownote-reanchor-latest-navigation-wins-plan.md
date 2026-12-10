---
title: Keep GlowNote Highlights on the Current Page
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Keep GlowNote Highlights on the Current Page

## Goal Capsule

Keep rendered highlights and orphaned annotations consistent when navigation and DOM updates overlap. Verify through the existing content script and deliver local commits for the orchestrator.

## Product Contract

### Problem Frame

On `origin/master` at `ad618e543`, `reanchorPage()` captures the URL before its IndexedDB read. Every successful read then clears and replaces the shared highlight state, even if the URL or request has changed. The content script starts re-anchors from both the DOM observer and the SPA poller, and either background callback can leave a rejected storage promise unhandled.

### Requirements

- R1. Apply a storage response only when its request is still the newest and its URL still matches the page.
- R2. A failed background read preserves the last applied highlight IDs and orphan list, and subsequent background requests can still update them.
- R3. Exercise the existing content-script path with controlled storage promises and real jsdom mutations, checking both outcomes together.

## Planning Contract

- KTD1. Capture a request sequence and URL before awaiting storage. Check both immediately before clearing highlights or changing the orphan list. A superseded invocation reports zero items processed.
- KTD2. Handle rejected promises where the DOM observer and SPA watcher invoke the re-anchor in the background. Keep the storage read ahead of render mutations so failures preserve the last applied state.

## Implementation Units

### U1. Apply only the current re-anchor result

**Goal** Satisfy R1–R3 with the existing anchoring and highlight registry.

**Dependencies** None.

**Files** Add `tests/integration/re-anchor-navigation.test.ts`. Update `src/lib/highlight/re-anchor.ts` and `src/entrypoints/glownote.content/index.ts`.

**Approach** Use the extension test doubles in `tests/setup.ts` and control the completion order of reads. Apply KTD1 and KTD2 at the existing entry points.

**Execution note** Run the new regression tests against the base code before changing production files.

**Test scenarios**

- Complete the newer navigation read first, then the older read. Assert the newer rendered IDs and orphan IDs after both completions.
- Change the URL before the next poll while a read is pending. Assert that the previous URL's response leaves the rendered and orphaned IDs alone.
- Trigger two DOM re-anchors on the same URL and resolve the newer read first. Assert that the older read changes neither set of IDs.
- Reject background reads triggered by a DOM mutation and by the SPA poller. Assert both sets of IDs are preserved and a later successful read replaces both.

## Verification Contract

Prepare WXT with the installed offline dependencies. Run the targeted Vitest suite covering highlight flow, anchoring, and re-anchor navigation. Run the full documented `pnpm test` before each commit and compare any failure with the base. The orchestrator runs `pnpm e2e` on a host with Chrome for Testing.

## Definition of Done

The regressions reproduce the race and rejection on the base and pass with the fix. Focused local commits contain this plan, the implementation, and the tests. The untracked worker report records test outcomes and pending host verification.
