# Vydexio Documentation

Single index for the planning phase. Read `docs/PROJECT_STATUS.md` first for the current state.

## Product

| File | Purpose |
|---|---|
| `product/PRODUCT_OVERVIEW.md` | Vision, users, MVP scope, non-goals, limitations |

## Design (Figma-derived)

| File | Purpose |
|---|---|
| `design/FIGMA_AUDIT.md` | Page-by-page audit of the real Figma file |
| `design/SCREEN_INVENTORY.md` | Every real screen/frame with IDs, plus missing/partial gaps |
| `design/DESIGN_SYSTEM.md` | Visual rules, layout grid, states |
| `design/DESIGN_TOKENS.md` | Exact color/type/space/radius tokens from Figma |
| `design/COMPONENT_CATALOG.md` | Component inventory, variants, responsibilities |

## Architecture

| File | Purpose |
|---|---|
| `architecture/TECH_STACK.md` | Technology evaluation and verdicts |
| `architecture/SYSTEM_ARCHITECTURE.md` | Process model, layers, responsibilities |
| `architecture/PROJECT_STRUCTURE.md` | Repository layout |
| `architecture/DATA_FLOW.md` | End-to-end flows for each operation |
| `architecture/INTEGRATION_CONTRACTS.md` | Tauri commands, Python JSON-RPC, TS interfaces |
| `architecture/DATABASE_DESIGN.md` | SQLite schema, migrations, indexing |
| `architecture/SECURITY.md` | Threat model, controls, compliance notes |

## Page specifications

Each screen has `SPECIFICATION.md`, `COMPONENTS.md`, `INTERACTIONS.md`, `ACCEPTANCE_CRITERIA.md`.

`01-overview` · `02-new-download` · `03-download-queue` · `04-download-history` ·
`05-media-library` · `06-settings` · `07-account-license` · `08-future-pricing`

## Delivery

| File | Purpose |
|---|---|
| `roadmap/IMPLEMENTATION_ROADMAP.md` | Milestones, scope, definition of done |
| `roadmap/SPRINT_PLAN.md` | 18 one-week sprints, capacity, cut lines, calendar projection |
| `PROJECT_STATUS.md` | Living status tracker |
| `DECISIONS.md` | ADR log |
| `CHANGELOG.md` | Documentation and code history |
| `IMPLEMENTATION_RULES.md` | Working rules |
| `templates/PAGE_IMPLEMENTATION_PROMPT.md` | Prompt template for one-page tasks |

## Design reference

- Figma file: `https://www.figma.com/design/B0NxWF7EMbXefskx9MrXlY/VYDEXIO` (file key `B0NxWF7EMbXefskx9MrXlY`)
- Access is read-only through the Figma MCP server (`https://mcp.figma.com/mcp`).
- Audit source: Figma MCP metadata/design-context/variable-defs. **No pixel screenshots were reviewable**
  in the audit session (model without image input) — see `PROJECT_STATUS.md` → Known limitations.
