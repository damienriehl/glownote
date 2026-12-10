---
title: Find Annotations Across Equivalent Unicode Spellings - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Find Annotations Across Equivalent Unicode Spellings - Plan

## Goal Capsule

Readers can find a highlight or note even when the search term and the saved text use different Unicode representations of the same spelling.

## Product Contract

### Summary

Use canonical Unicode normalization for case-insensitive substring matching in annotation search.

### Problem Frame

The side panel and IndexedDB search both lowercase text before matching it. A composed character and its decomposed equivalent still compare as different strings.

### Requirements

- R1. Find canonical equivalents in selected text and notes, including substrings with different letter case.
- R2. Preserve distinctions between accents and keep ASCII substring matching.
- R3. Preserve the original spelling in stored annotations and Markdown exports.

## Planning Contract

- KTD1. Use NFC and lowercase casing in the shared predicate for `src/lib/storage/db.ts` and `src/entrypoints/sidepanel/App.svelte`. Prepare the query once for each filter and transform field values only for comparison.
- KTD2. Reuse the side panel's loaded annotations so search stays scoped to the current page and composes with the color filter.

## Implementation Units

### U1. Share Unicode-aware annotation matching

**Covers** R1–R3 and KTD1–KTD2.

**Files** Extend `tests/unit/storage.test.ts` and add a side panel component regression. Add `src/lib/annotation-search.ts` and use it from both search paths.

**Execution note** Run the regressions against the existing implementation before changing the matcher.

**Test scenarios**

- Find a decomposed selected word with a composed uppercase substring.
- Find a composed note with a decomposed uppercase substring.
- Exclude unaccented and differently accented spellings. Retain the ASCII search case.
- Verify Markdown exported from the matched rows contains the original Unicode spellings.
- Type a composed query in the side panel and verify the result displays the original decomposed text.

## Verification Contract

Run the affected tests with `pnpm test` and run the documented full `pnpm test` suite before each commit. Use the existing installation through worktree-local dependency links and compare any failure against the base. The orchestrator runs `pnpm build` and `pnpm e2e` on the host.

## Definition of Done

The local commits contain the plan, regressions, and fix. The untracked worker report records test counts, exit statuses, and pending host gates. Remove temporary dependency links and caches.
