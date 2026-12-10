---
title: Round-trip Markdown Front Matter - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Round-trip Markdown Front Matter - Plan

## Goal Capsule

Preserve the source URL and page title when readers import GlowNote Markdown into tools that parse YAML front matter. The worker delivers focused local commits and local test evidence. The orchestrator owns browser verification.

## Product Contract

### Problem Frame

The exporter inserts the URL directly into a quoted scalar. Its title escaping discards line feeds and leaves backslashes open to YAML interpretation. Both behaviors are present in `src/lib/export/markdown.ts` on `origin/master`.

### Requirements

- R1. Preserve quotes, backslashes, tabs, CRLF, and Unicode in both URL and title when decoding an empty or populated export.
- R2. Preserve field order and highlight block layout, including the empty export message.
- R3. Verify both paths through `exportPageMarkdown` with synthetic data and pin the ordinary populated output.

## Planning Contract

- KTD1. Use one encoder for both fields in both branches. JSON string escaping supplies YAML-compatible quoted syntax for line breaks, quotes, and backslashes using the standard library. Escape Unicode control characters and line separators that YAML may reject or fold when present literally.
- KTD2. Decode the two emitted scalars in the unit tests with `JSON.parse` and compare them to the original inputs. This checks the JSON-compatible subset without adding a parser dependency.

## Implementation Units

### U1. Preserve exported scalar values

**Goal** Satisfy R1–R3 through the existing export entry point.

**Files** Modify `tests/unit/markdown.test.ts` and `src/lib/export/markdown.ts`.

**Approach** Start with regression tests against the current exporter. Use KTD1 for serialization and preserve the remaining header and body templates. The existing `makeAnnotation` fixture exercises the Markdown generator directly.

**Test scenarios**

- Decode both fields from empty and populated exports using distinct synthetic values containing quotes, backslashes, whitespace escapes, and Unicode. Assert that each decoded value equals its original.
- Compare the complete ordinary populated export against a fixed example with a deterministic capture time, including a note and location.

**Verification** The new round-trip tests reproduce the defect and pass with the fix. The ordinary example passes before and after.

## Verification Contract

Prepare the WXT types with the existing offline dependencies. Run the focused Markdown Vitest command and the full documented `pnpm test` suite before committing. Compare failures with the base. Defer `pnpm e2e` to the host because the worker sandbox cannot launch Chromium.

## Definition of Done

The base failure and passing fix are recorded. Local commits contain the plan, exporter change, and regression tests. The untracked worker report records counts, exit statuses, and pending host verification.
