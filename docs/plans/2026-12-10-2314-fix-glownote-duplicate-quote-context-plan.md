---
title: Re-anchor repeated highlights using saved context
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Re-anchor repeated highlights using saved context

## Goal Capsule

Restore a saved highlight to the intended occurrence when a page edit moves repeated text. The task specification and existing selector behavior govern the change. Deliver one local change set for host verification.

## Product Contract

### Summary

Use the saved prefix and suffix to distinguish repeated quotations on web pages and PDF text layers.

### Problem Frame

On `origin/master` at `94ae101`, `resolveSelectors` accepts an old offset as soon as its text matches. Inserting content can shift a different occurrence to that offset and bypass the context scoring already used by the quote resolver.

### Requirements

- R1. Prefer the repeated occurrence with stronger saved context, including quotations across inline DOM nodes and PDF text spans.
- R2. Return the saved range immediately when its text and all available context match.
- R3. Keep a text-matching saved position when context supplies no better occurrence. Preserve quote fallback when the saved position fails to match the text.

## Planning Contract

- KTD1. Apply the existing exact and partial context scoring to both the saved offset and alternative occurrences. Give the saved offset priority on a tie and otherwise preserve first-match ordering. This keeps ambiguous legacy highlights stable.
- KTD2. Use the existing flattened body text and DOM range mapping. The web and PDF re-anchor paths already share `resolveSelectors`.

## Implementation Units

### U1. Reproduce stale offsets

In `tests/unit/anchoring.test.ts`, capture real DOM selectors, then insert text that puts a different copy at the saved offset. Cover paragraph text, an inline-spanning quotation, and repeated PDF-style page layers. Assert the resolved containers and the exact text. Cover valid saved positions with matching or inconclusive context and a quote-only fallback with empty context. Run the fixtures against the existing resolver first.

### U2. Validate context before accepting a saved range

In `src/lib/highlight/anchoring.ts`, keep the position fast path and share context scoring with quote search when the position is uncertain. Run U1 and the full suite to verify R1–R3.

## Verification Contract

Prepare WXT types with installed dependencies. Run the focused anchoring tests and the documented Vitest suite, including integration and component tests. Compare failures against `94ae101`. The host runs the documented in-extension browser gate.

## Definition of Done

The regression cases fail on the old resolver and pass with the fix. Local commits contain the plan, fixtures, and resolver change. Record test counts, exit statuses, and pending host checks in the worker report, and remove the temporary dependency symlink.
