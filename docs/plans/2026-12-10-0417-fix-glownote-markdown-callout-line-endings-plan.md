---
title: Keep Multiline Highlights Inside Markdown Callouts
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Keep Multiline Highlights Inside Markdown Callouts

## Goal Capsule

Readers can export multiline highlights to Markdown and keep every line with its highlight. Use the exporter's shared blockquote formatter. The worker delivers local commits and test evidence. The orchestrator owns build and browser verification.

## Product Contract

### Summary

Normalize CRLF and lone CR in selected text, notes, and custom category labels when serializing highlight callouts.

### Problem Frame

The formatter on `origin/master` prefixes LF continuations in selected text and notes. It leaves carriage returns in those fields and inserts category labels directly, which can put their continuation lines outside the callout.

### Requirements

- R1. Emit one LF for each LF, CRLF, or lone CR and prefix each continuation with a blockquote marker, including empty content lines.
- R2. Preserve the separator between adjacent highlights and the exact output for ordinary one-line highlights.
- R3. Verify the full output with the existing fixed capture time and synthetic inputs.

## Planning Contract

- KTD1. Reuse the formatter in `src/lib/export/markdown.ts` for all three fields so they handle line breaks identically. Keep the existing callout separators and YAML scalar encoder.

## Implementation Units

### U1. Format multiline callout content

**Goal** Cover R1–R3 through `exportPageMarkdown`.

**Files** Modify `tests/unit/markdown.test.ts` and `src/lib/export/markdown.ts`.

**Approach** Add the exact-output regression first using the existing fixture and fixed clock. Then extend the formatter to handle all three newline sequences and use it on the resolved category label.

**Test scenarios**

- Export a highlight with mixed newline sequences in each field and a blank line in the selected text. Compare every output line, including the quoted blank line.
- Include a second highlight in the same export. Assert the unquoted separator, second callout header, and both location lines in the full expected output.
- Reuse the existing exact-output test for ordinary one-line highlights.

**Verification** The new regression fails against the base formatter and passes with the fix. The existing exact-output test passes in both runs.

## Verification Contract

Reuse the installed Node dependencies through temporary links inside a worktree-local `node_modules`. WXT and Vitest can then generate their cache files locally. Run the focused Markdown tests and the documented full `pnpm test` suite. Compare any failing checks against the base. The orchestrator runs `pnpm build` and `pnpm e2e` on the host.

## Definition of Done

Local commits contain the plan, regression, and formatter fix. The untracked worker report records test counts, exit statuses, and pending host gates. Remove the temporary dependency links and their worktree-local caches after verification.
