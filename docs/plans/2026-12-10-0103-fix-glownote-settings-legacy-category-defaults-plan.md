---
title: Merge GlowNote Settings Defaults by Category
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Merge GlowNote Settings Defaults by Category

## Goal Capsule

Keep existing custom labels visible after loading or syncing settings. Restore the six default labels when synced settings are removed. Deliver a local commit and verification evidence for the orchestrator.

## Product Contract

### Summary

Normalize the settings read from Chrome sync storage and delivered to settings subscribers.

### Problem Frame

On `origin/master` at `2e4f260`, a partial `categoryLabels` map replaces the whole default map. Removing `glownote_settings` skips the subscription callback, so consumers such as the background context menus can retain stale labels.

### Requirements

- R1. Preserve valid saved settings and fill missing or malformed fields from the defaults, including each color label independently.
- R2. Normalize both initial reads and sync changes. Notify subscribers when the settings entry is removed and ignore events that omit the settings key.
- R3. Give each read and subscriber a fresh settings object and label map.
- R4. Keep writes under the existing `glownote_settings` key with the existing settings shape.

## Planning Contract

- KTD1. Use one normalization helper seeded from fresh defaults. Validate modes, booleans, and color IDs against `GlowNoteSettings` and `COLOR_IDS`. Accept nonblank strings for the supported labels and preserve their original text. The category editor can save blank input, so normalization will use the default for that color.
- KTD2. Check for the settings key in the sync change record. Feed its new value through the same helper, including an absent new value on removal.

## Implementation Units

### U1. Normalize settings at the storage boundary

**Goal** Satisfy R1–R4 through the existing storage API.

**Dependencies** The Chrome storage double in `tests/setup.ts` and installed Node dependencies.

**Files** Add `tests/unit/settings.test.ts`. Update `src/lib/storage/settings.ts`.

**Approach** Apply KTD1 and KTD2 at the existing read and listener entry points. Drive both through the shared Chrome API double.

**Execution note** Run the new tests on the base implementation before editing production code.

**Test scenarios**

- Read absent and empty settings and receive all defaults.
- Read and receive changes for partial, complete custom, and malformed settings. Check every color and scalar field, including mixed valid and invalid labels and label maps of the wrong type.
- Remove the settings entry and receive fresh defaults. Ignore an unrelated storage change even if it has a new value.
- Mutate one read result or subscriber payload and verify that the next read or second subscriber receives intact settings.
- Save a complete settings object and verify the Chrome sync key and payload.

## Verification Contract

Run both requested Vitest files and the documented `pnpm test` with the installed dependencies. Compare failures with the base. The browser-based `pnpm e2e` gate runs on the orchestrator's host.

## Definition of Done

The new tests demonstrate the regressions on the base and pass with the fix. The plan, tests, and implementation are committed locally. The temporary dependency links are removed and the untracked worker report records the gates.
