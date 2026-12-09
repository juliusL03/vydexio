# Page Implementation Prompt Template

Copy this into a new session. Fill the bracketed fields. One page per session.

---

## Task

Implement **`<NN>-<screen-name>`** (`docs/pages/<NN>-<screen-name>/`) in the existing Vydexio codebase.

## Read first (in this order)

1. `AGENTS.md`
2. `docs/PROJECT_STATUS.md`
3. `docs/IMPLEMENTATION_RULES.md`
4. `docs/pages/<NN>-<screen-name>/SPECIFICATION.md`
5. `docs/pages/<NN>-<screen-name>/COMPONENTS.md`
6. `docs/pages/<NN>-<screen-name>/INTERACTIONS.md`
7. `docs/pages/<NN>-<screen-name>/ACCEPTANCE_CRITERIA.md`
8. `docs/design/COMPONENT_CATALOG.md` and `docs/design/DESIGN_TOKENS.md`
9. `docs/architecture/INTEGRATION_CONTRACTS.md` (only the sections this page uses)

## Figma reference (read-only)

- File key: `B0NxWF7EMbXefskx9MrXlY`
- Page: `<figma page name>`
- Frame: `<frame name>` — node `<e.g. 3:281>`
- State frames: `<node IDs, if this page has documented states>`

Rules: call `create_session` first; inspect **only** these nodes with `get_metadata` / `get_design_context`;
never write to Figma; never rename or delete components; no `use_figma` / `generate_figma_design`.

## Constraints

- Touch only this page's route, its page-specific components, and shared components listed in `COMPONENTS.md`.
- Reuse components from `COMPONENT_CATALOG.md`. If something is genuinely missing, add it to the catalog and
  implement it once — do not fork a variant.
- Use tokens from `DESIGN_TOKENS.md`. No hardcoded hex colors, no magic px outside the documented scale.
- No new dependencies without justification.
- No blocking work in the renderer; no shell access; no filesystem writes outside the command layer.

## Definition of done

- [ ] All states in `SPECIFICATION.md` implemented (initial, loading, empty, error, processing, success, disabled).
- [ ] Interactions in `INTERACTIONS.md` wired, including keyboard and focus behavior.
- [ ] Every item in `ACCEPTANCE_CRITERIA.md` verified, with the verification method stated.
- [ ] Component tests for states; integration test for the page's Tauri calls.
- [ ] `docs/PROJECT_STATUS.md` and `docs/CHANGELOG.md` updated.
- [ ] Screenshot comparison against the Figma frame (human or image-capable model) recorded.

## Report back

Changed files · commands run and their output · anything in the spec that was wrong or missing ·
what remains unverified.
