---
title: Keep supplementary Unicode letters intact when snapping highlights - Plan
type: fix
date: 2026-12-10
product_contract_source: ce-plan-bootstrap
---

# Keep supplementary Unicode letters intact when snapping highlights - Plan

## Goal Capsule

GlowNote users can expand a selection to the full word even when the word includes a supplementary Unicode letter or spans inline elements. Deliver the plan and fix as local commits in the assigned worktree. The orchestrator owns the browser gate and delivery.

## Product Contract

### Summary

Both highlight boundaries recognize the same Unicode letters, marks, and numbers regardless of how many UTF-16 code units encode them.

### Problem Frame

In `src/lib/highlight/word-snap.ts`, the Unicode regex receives individual UTF-16 code units during both scans and at neighboring text node boundaries. A supplementary letter appears to be a separator because each half is classified on its own. The helper returns offsets that may leave a DOM range inside a surrogate pair.

### Requirements

- R1. Snap both endpoints using whole code points and return UTF-16 offsets. If an endpoint starts inside a pair, move it outward to preserve the whole character.
- R2. Handle words split across adjacent inline text nodes, including supplementary letters at the join.
- R3. Keep emoji as separators under the existing letter, mark, and number rule. Preserve accent, punctuation, and unchanged-range behavior.

## Planning Contract

### Key Technical Decisions

- KTD1. Advance or retreat through each text node by the width of the full code point, including when checking the first and last characters at node boundaries. Keep the existing DOM traversal and range construction so callers in the content script and PDF viewer use the same contract.
- KTD2. When a range endpoint lands within a pair, snap outward. Classify the enclosing character so a separator at an interior endpoint still prevents scanning into the adjacent word.

## Implementation Units

### U1. Cover code points in both snapping directions

**Goal** Reproduce partial selections in jsdom and make both scans handle whole code points.

**Requirements** R1–R3.

**Files**

- `tests/unit/word-snap.test.ts`
- `src/lib/highlight/word-snap.ts`

**Approach** Add failing tests before changing the scans. Apply KTD1 and KTD2 in the existing helpers and use their jsdom tests to verify the returned nodes, offsets, and selected text.

**Test scenarios**

- Snap from both sides of a Deseret letter mixed with BMP letters and assert the full word and correct UTF-16 offsets.
- Snap both ways across inline nodes whose touching edges are supplementary letters.
- Set a range endpoint between the two code units of a supplementary letter and assert the expanded range preserves the entire word.
- Snap the words on both sides of an emoji and verify they stay separate. Set endpoints inside the emoji and verify outward snapping preserves only that character.

**Verification** The added cases expose the bug with the base implementation and pass after the fix. The existing tests continue to pass.

## Verification Contract

Run the focused suite with `npm test -- tests/unit/word-snap.test.ts` and the full documented offline suite with `pnpm test`. Run the documented `pnpm e2e` browser gate on the host.

## Definition of Done

Regression coverage and the fix pass the offline suite, temporary dependency links are removed, and the worker report records the local commits and the host gate.
