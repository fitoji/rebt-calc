# Plan 009: Add optional names to premises and dwellings

**Status:** TODO · **Effort:** M · **Risk:** medium · **Baseline:** `822f352` (2026-12-03, plus in-progress stable row ID changes).

## Outcome

In the load forecast, allow the user to enter **Nombre (opcional)** for a specific premise or dwelling, following the existing room-naming interaction. Keep the numbered identifier: `Local 1 · Panadería`, `Local 2 · Bar`, `Vivienda 3 · Ático`. With no name, show only the numbered label. A name is descriptive metadata, not an electrical use, category, or calculation input.

## Before editing

1. Read `AGENTS.md`. Run `git status --short`, then compare the affected files with the baseline using `git diff 822f352 -- components/load-calculator.tsx lib/calculator-storage.mjs lib/project-model.mjs`. The working tree already had a separate stable-ID change in these files and their tests. Preserve it; do not reset, rewrite, or commit it as part of this task. If you cannot distinguish that work from the feature, stop and report the overlap.
2. Run `graphify query "optional room names housing local row derivation label persistence"` before new source exploration when the graph exists, and use CodeGraph as directed by the repo. Use the existing room-naming UI as the interaction reference, not as the storage schema for a different entity.

## Implementation

1. **Write regression tests first.** Extend `tests/project-model.test.mjs`, `tests/calculator-storage.test.mjs`, and the applicable JSON round-trip tests. Cover the examples below, including edits after DI generation. Use existing fixtures and add only the fields needed for each scenario.
2. **Add backwards-compatible storage.** Update the row types in `components/load-calculator.tsx` and the validators/types in `lib/calculator-storage.mjs`. Dwellings can be grouped: a housing row with `homes > 1` represents multiple individual dwellings. Store optional names per dwelling slot in the row, not one name shared by every dwelling. For premises, inspect and reuse the existing `name` field if it can represent a custom name without confusing legacy generated labels with user-entered names. Preserve existing non-default names. Missing, empty, and whitespace-only input all mean unnamed; trim for persistence/display, not on every keystroke. A restore or JSON import must accept projects saved before this feature. Define and test how shrinking and re-expanding a group handles inactive names; do not let names migrate to another dwelling.
3. **Expose the controls.** In `components/load-calculator.tsx`, use the existing field and label components and the same interaction as room naming. Keep the generated label visible even while editing. For a group, expose a field for each individual dwelling without making users split the calculation group. Editing, clearing, or duplicating a name must not affect IDs, quantity, or classification.
4. **Carry names into linked derivations.** In `lib/project-model.mjs`, the builder currently emits numbered dwelling labels and uses `row.name` for premises. Apply consistent fallback and formatting when generating linked derivations and when refreshing existing ones. Use the current stable row/slot linkage; never match by name or visible number. Preserve every electrical input and override. Inspect whether DI labels can be edited independently; if so, preserve that override rather than blindly rewriting it. Leave manual/unlinked derivations untouched. Prefer existing display paths; do not redesign document templates or change mandatory administrative fields.

## Acceptance and verification

| Case | Expected |
|---|---|
| Name premise 1 Panadería and premise 2 Bar | The two distinct labels appear with their numbers in forecast and linked DI. Classification and powers remain unchanged. |
| Name the second dwelling in a group of three | Only the second dwelling changes label; count, calculation group, and other labels stay unchanged. |
| Rename or clear an item after DI generation | The existing linked record shows the new label or numbered fallback; ID and electrical overrides stay the same. |
| Save/reopen and export/import JSON | Custom names survive. Legacy projects load and retain existing meaningful premise names. Empty names never render a trailing separator or a duplicated default label. |
| Remove or reorder unrelated rows | Names remain attached to their own units; names and numbering are not used as identity. |

Run `node --test tests/project-model.test.mjs tests/calculator-storage.test.mjs tests/import-json-project.test.mjs`, then `pnpm typecheck` and `pnpm test`. All must pass. If local Node is blocked by the macOS OpenSSL config, use the repo's established `OPENSSL_CONF=/dev/null NODE_OPTIONS=--openssl-config=/dev/null` environment. In the browser, verify the grouped dwelling case, edit after DI creation, and reload. Run `graphify update .` after code changes per repo policy.

**Out of scope:** changes to calculation formulas, regrouping of dwellings, identity migrations beyond preserving the current stable-ID work, export template redesign, commits, and pushes. Report test results and any blocked verification; don't claim success for unrun checks.
