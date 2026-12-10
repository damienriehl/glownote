---
title: Report Clipboard Fallback Refusals - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Report Clipboard Fallback Refusals - Plan

## Goal Capsule

GlowNote callers can tell when the browser declines to copy exported text. The worker verifies and commits the change locally. The orchestrator owns build and browser verification.

## Product Contract

### Summary

Return the browser's copy result from the clipboard fallback.

### Problem Frame

The fallback currently treats any call to the legacy copy command that completes without throwing as a success. The browser can return `false` when it refuses the copy.

### Requirements

- R1. Resolve `copyToClipboard` to the legacy command's boolean result when the primary clipboard write rejects.
- R2. Resolve to `true` after a successful primary write and to `false` after a legacy command exception.
- R3. Remove the temporary textarea after every legacy command outcome.

## Planning Contract

- KTD1. Return the command result within the existing `try` in `src/lib/export/clipboard.ts`. Its `catch` handles exceptions and its `finally` removes the textarea.

## Implementation Units

### U1. Pass the legacy result to clipboard callers

Covers R1–R3 and KTD1. Add `tests/unit/clipboard.test.ts` and update `src/lib/export/clipboard.ts`.

Exercise the exported helper in the jsdom environment set by `vitest.config.ts`. Stub the clipboard write and legacy command to control their outcomes while observing textarea cleanup in the simulated DOM.

Run the new tests against the base helper before editing the implementation. The refusal case should fail because the helper returns `true`.

- A successful primary write receives the supplied text and resolves to `true` without calling the legacy command.
- A rejected primary write followed by legacy success copies the textarea content, resolves to `true`, and removes the textarea.
- A rejected primary write followed by legacy refusal resolves to `false` and removes the textarea.
- A rejected primary write followed by a legacy exception resolves to `false` and removes the textarea.

## Verification Contract

Run `scout_js glownote tests/unit/clipboard.test.ts tests/unit/markdown.test.ts` when available. Run `pnpm test tests/unit/clipboard.test.ts tests/unit/markdown.test.ts` for focused verification using symlinks to the installed dependencies. Run the full Vitest suite with `pnpm exec vitest run` after WXT preparation and before each commit. Compare failures with the base. The orchestrator runs `pnpm build` and `pnpm e2e` on the host.

## Definition of Done

The local commits contain the plan, fix, and four regression cases. The untracked worker report records the test counts, exit statuses, and host commands. Remove the dependency symlink before handoff.
