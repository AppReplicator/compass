# Fork Customizations (`I-did-this/compass` vs `mongodb-js/compass`)

This document tracks all behavioral and UI customizations in this fork relative to `upstream/main` (`61fee174ef`, merged at `49963b1abb`), plus current local changes.

---

## Summary Table

| Area                                             | `upstream/main`                                                      | Fork (`origin/main`)                                                                           | Status                                                         |
| :----------------------------------------------- | :------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------- |
| **Update Document Modal**                        | Inline editing only                                                  | Dedicated wrench action + JSON/Tree modal with Find and Format/Fold toggle                     | Committed on `origin/main`                                     |
| **Projection-Safe Editing & Per-Field Wrench**   | Inline edit disabled or unsafe under projections                     | Inline edits save via field-level updates; per-field wrench opens modal scrolled to that field | Committed on `origin/main`                                     |
| **Icon Toolbar, Sticky Headers & In-Doc Search** | Dropdown menus; hover overlay actions; no per-doc search             | Icon toolbar + global Expand All; sticky headers on List/JSON cards; `Ctrl/Cmd+F` search       | Committed on `origin/main`                                     |
| **Preserve Per-Doc & Nested Field Expansion**    | Resets to collapsed on Find/Enter/refresh                            | Preserves individual document and nested object/array expansion across Find/Enter/save         | Uncommitted (working tree)                                     |
| **Copy Projected Document**                      | Copies visible (projected) doc                                       | Copies only the projected fields shown (`clone` still refetches full doc)                      | Uncommitted (working tree)                                     |
| **Per-Field Icon Reset in Query Bar**            | Single global `"Reset"` text button                                  | Separate icon-only `Undo` reset button per Query Bar field; global `"Reset"` text kept         | Uncommitted (working tree)                                     |
| **Scrollbars in Query Bar Fields**               | Scrollbars hidden (`showScroll={false}`)                             | Scrollbars shown on overflow (`showScroll={true}` with horizontal scrollbar height adjustment) | Uncommitted (working tree)                                     |
| **Windows Packaging & Dev Helpers**              | Fails signing without creds; waits on devtools before showing window | Conditional installer signing; non-blocking devtools + 2s show fallback; `run-compass-dev.bat` | Committed (`hadron-build`) / Uncommitted (`window-manager.ts`) |

---

## Detailed Changes

### 1. CRUD Documents & Expansion (`packages/compass-crud`)

- **Update Document Modal** (`091a8cf197`, `03e53b28ae`, `4f624341fe`, `0b77138da1`, `b62a3edd9d`, `c6b91cc6c7`):
  - `packages/compass-crud/src/components/update-document-modal.tsx`: Full-screen / compact modal with JSON (`CodemirrorMultilineEditor`) and Tree (`DocumentList.Document`) mode toggle, in-modal `DocumentFind`, combined Format + Expand/Collapse toggle, and per-field focus scrolling when opened from a projected field.
  - Updated imports in `update-document-modal.tsx` and `update-document-modal.spec.tsx` from `'hadron-document'` to `'@mongodb-js/hadron-document'` after syncing with `upstream/main`.
- **Projection-Safe Editing & Copy** (`4776c22dc7`, `d7fcfffb18`, + uncommitted):
  - `packages/compass-crud/src/stores/crud-store.ts`:
    - `updateDocument` and `replaceDocument` pass active projection to `findOneAndUpdate`/`findOneAndReplace` so returned documents keep only projected fields.
    - `openUpdateDocumentModal` and `openInsertDocumentDialog(..., clone=true)` fetch the full document via `fetchFullDocumentIfProjected` when a projection is active.
    - `copyToClipboard` copies only the visible projected `doc` (matching `upstream/main` behavior, overriding `4776c22dc7`).
  - `packages/compass-crud/src/components/editable-document.tsx` & `json-editor.tsx`:
    - Widened `copyToClipboard` prop return type to `void` for compatibility with `compass-aggregations`.
- **Preserve Document & Nested Field Expansion** (uncommitted):
  - `packages/compass-crud/src/stores/crud-store.ts`: Added `expandedStateByDocKey` (`captureDocumentExpansion` / `restoreDocumentExpansion`) so individually expanded documents and nested object/array paths remain expanded across `refreshDocuments()`, `getPage()`, `updateDocument()`, and `replaceDocument()`. `expandAllDocuments()` and `collapseAllDocuments()` clear per-document overrides.
- **Icon Toolbar, Sticky Action Headers & In-Document Search** (`9109f251f6`, `590f3e75b9`, `4776c22dc7`):
  - `packages/compass-crud/src/components/crud-toolbar.tsx`, `add-data-actions.tsx`, `bulk-actions.tsx`, `toolbar-icon-button.tsx`: Icon-based toolbar with global `allDocumentsExpanded` toggle.
  - `packages/compass-crud/src/components/document-find.tsx`, `utils/dom-text-search.ts`, `utils/document-search-focus.ts`: In-document search for List and JSON views.
  - `packages/compass-components/src/components/document-list/`: Sticky `DocumentActionsGroup`, `element.tsx` per-field wrench (`onOpenFieldUpdateModal`), and `document-edit-actions-footer.tsx` `primaryActionLabel`.

### 2. Query Bar (`packages/compass-query-bar`)

- **Per-Field Icon-Only Reset** (uncommitted):
  - `packages/compass-query-bar/src/stores/query-bar-reducer.ts`: Added `QueryBarActions.ResetField` / `resetField(name)` to clear a single query field synchronously without touching other fields.
  - `packages/compass-query-bar/src/components/query-option.tsx`: Added an icon-only `IconButton` (`Undo` glyph, `data-testid="query-bar-option-${name}-reset-button"`) next to every Query Bar field (`filter`, `project`, `sort`, `maxTimeMS`, `collation`, `skip`, `limit`, `hint`), disabled when empty.
  - Global `"Reset"` text button in `packages/compass-query-bar/src/components/query-bar.tsx` is kept unchanged.

### 3. Editor (`packages/compass-editor`)

- **Query Bar Field Scrollbars** (uncommitted):
  - `packages/compass-editor/src/editor.tsx`: Changed `CodemirrorInlineEditor` (`InlineEditor`) from `showScroll={false}` to `showScroll={true}` and measured horizontal scrollbar height (`view.scrollDOM.offsetHeight - view.scrollDOM.clientHeight`) so vertical and horizontal scrollbars render cleanly when Query Bar inputs overflow.
- **In-Editor Search Helpers** (`091a8cf197`, `4776c22dc7`):
  - `packages/compass-editor/src/codemirror/search-util.ts`: Programmatic `find`, `findNext`, `findPrevious`, `clearSearch`, and `scrollSelectionToTop` exposed on `EditorRef`.

### 4. Desktop Shell, Build & E2E (`packages/compass`, `packages/hadron-build`, `packages/compass-e2e-tests`)

- **Window Manager Dev Startup** (uncommitted):
  - `packages/compass/src/main/window-manager.ts`: Adds a 2-second fallback timer in `showWindowWhenReady` and runs `installDevtools` asynchronously with a 3-second timeout so slow DevTools installation does not block window creation.
- **Windows Build & E2E** (`c893c0ea11`, `f8fbe73828`, `5149a37e14`, `5b0b9d19a7`, `336ec42ee6`, + local):
  - `packages/hadron-build/src/lib/target.ts` & `src/commands/release.ts`: Makes Windows installer signing conditional on signing credentials, and supports skipping `.msi` generation via `HADRON_SKIP_MSI=true` / `--skip_msi` (desktop builds only need `.exe`; `.msi` and `.msix` are not required).
  - `packages/hadron-build/src/lib/patch-yauzl.ts`, `src/cli.ts` & `src/index.ts`: Works around a Node 26 `fd-slicer` stall during `electron-packager` zip extraction (`yauzl.fromBuffer` for archives <= 512 MiB) and awaits `yargsInstance.parseAsync()` in the CLI.
  - `packages/compass-e2e-tests/`: Added `tests/update-document-modal.test.ts` and Windows shell `npm compile` fix in `helpers/compass.ts`.
- **Local Dev Untracked Files**:
  - `run-compass-dev.bat`: Convenience batch script to launch Electron dev mode on Windows (`HADRON_DISTRIBUTION=compass`).
