# AGENTS.md — `lab2-vscode-svg` (Part 1: VSCode Extension)

> **Read this file before modifying any code.** Single source of truth for all AI agents working on the Lab2 Part 1 VSCode extension.

## 1. Scope & Required Features

Build a TypeScript VSCode extension with two core features + analysis docs:
1. **A.1 SVG File Badge (`FileDecorationProvider`)**:
   - Display `[]` next to `.svg` files in VSCode Explorer.
   - UI-only decoration: **NEVER** modify actual filenames or file contents.
   - Non-`.svg` files and directories MUST NOT receive the badge.
2. **A.2 SVG Outline (`DocumentSymbolProvider`)**:
   - Show nested SVG element hierarchy (root, containers, leaves) in VSCode's native Outline view.
   - Label format: `<tag>#<id>` when `id` exists; `<tag>` when `id` is absent.
   - Clicking an outline node jumps to its exact source range; editing the SVG refreshes the outline.
   - **Malformed XML resilience**: Incomplete/broken XML during editing may temporarily return an empty outline (`[]`), but **MUST NEVER throw unhandled exceptions or crash the extension**.
3. **A.3 Docs & Evidence**:
   - Include install/launch steps, sample `.svg` files, screenshots of both features, and analysis of: (a) VSCode vs plugin responsibilities & registration/callback flow, (b) `FileDecorationProvider` vs classic Decorator/Adapter patterns, (c) reuse evaluation of Phase 1 (`lab1_Phase1_SVG`) parser/model/traversal code.

## 2. Commands

```bash
npm run compile   # or npm run build (compile TypeScript to dist/ or out/)
npm test          # run unit/parser/outline tests
```
*(Update this section immediately if script names change in `package.json`.)*

## 3. Guardrails (DO / DON'T)

- **Keep parser/outline logic pure & testable**: Separate SVG XML-to-symbol parsing from `vscode` host APIs so unit tests can run fast in Node without launching a full VSCode host.
- **Required test coverage**: Nested `<g>` groups, elements without `id`, live edit updates, and malformed/incomplete XML (must not throw).
- **NEVER** edit compiled output (`dist/` or `out/`) manually.
- **NEVER** use `any`, `@ts-ignore`, or `test.skip`.
- **NEVER** commit directly to `main` or run `git push --force`. Use `feat/<scope>`, `fix/<scope>`, `docs/<scope>`.

## 4. Living Rules & AI Audit Log

- **Self-healing**: If a human catches an AI mistake caused by missing context, update this `AGENTS.md` in the same PR so no teammate's agent repeats it.
- **Course AI Log**: Record every human-corrected AI mistake in `doc/ai-log.md`:
  ```markdown
  ### [YYYY-MM-DD] <Short Title> (Author: <Name>)
  - **AI original proposal/code**: ...
  - **Issue caught in review**: ...
  - **Fix & verification**: ...
  ```
