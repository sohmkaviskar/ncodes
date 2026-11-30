# Features

This document lists the implemented features, user workflows, and implementation status of **Ncodes** based on `src/App.tsx`, `src/markdown.ts`, `src/index.css`, and `desktop/main.cjs`.

## Completed Features

### 1. Notes Management
- **Create, Edit, and Delete Notes**: Users can create new notes (`New note` button or `Ctrl/Cmd + N`), edit the title, tags, and body inline, and soft-delete notes from the **Tools** sidebar.
- **Pinning**: Hovering or focusing a note in the note list reveals a **Pin / Unpin** button. Pinned notes are prefixed with `★` and sorted to the top of the list.
- **Word Count & Auto-Save**: The editor footer displays a live word count and confirms local persistence (`saved locally`), syncing all changes to `localStorage`.
- **Legacy Snippet Migration**: On initial load, any snippets stored without a `noteId` are automatically assigned to the first note so older data remains accessible.

### 2. Dual-Mode Note Editor (Write & Code View)
- **Write Mode (Rich Text)**: Uses a `contentEditable` surface styled by `.md` rules in `src/index.css`. `renderMarkdown()` renders headings (`h1`–`h3`), bulleted and numbered lists, blockquotes, fenced code blocks, inline code, bold, italic, strikethrough, underline (`<u>`), subscript (`<sub>`), superscript (`<sup>`), highlight (`<mark>`), custom font-size `<span>` tags, links, and images. Edits are serialized back to Markdown via `htmlToMd()`.
- **Code View (Raw Markdown)**: Toggles (`Write` / `Code view` switch or `Ctrl/Cmd + Shift + C`) to a monospace `<textarea>` for direct Markdown editing.
- **Code Block Navigation**: Inside Write mode, pressing `Escape`, `ArrowDown`/`ArrowRight` at the end of a `<pre>` block, pressing `Enter` twice at the end of a code block, or clicking the empty area below a trailing block exits the code block into a new paragraph.

### 3. Floating Selection & Formatting Toolbar
Selecting text in either **Write** mode or **Code view** opens a floating toolbar near the cursor with:
- **Inline & Block Formatting**: Bold (`B`), Italic (`I`), Underline (`U`), Strikethrough (`S`), Headings (`H1`, `H2`, `H3`), Subscript (`x₂`), Superscript (`x²`), Highlight (`Hi`), Blockquote (`“`), and Inline Code (`</>`).
- **Text Size Presets**: Five font-size buttons (`14px`, `20px`, `28px`, `36px`, `48px`).
- **Save Snippet**: Converts the currently selected text directly into a new snippet scoped to the active note.

### 4. Image Upload, Compression, and Resizing
- **Multiple Input Methods**: Images can be added via the **Image upload** button in Tools, pasted from the clipboard (`onPaste`), or dragged and dropped (`onDrop`) into the Write editor.
- **Client-Side Compression**: Non-GIF/SVG images wider than `1200px` are scaled down proportionally on an offscreen `<canvas>` and encoded as PNG or JPEG (`0.85` quality) before being stored in `localStorage['images']` under an `img:<id>` reference.
- **Interactive Image Toolbar**: Clicking an image in Write mode selects it and opens a floating toolbar with a width slider (`10%`–`100%`), quick presets (`25%`, `50%`, `100%`), and a **Remove** action.

### 5. Per-Note Code Snippets
- **Scoped Snippet List**: The middle panel displays snippets belonging to the active note (`noteId === activeId`), with pinned snippets sorted first.
- **Inline Snippet Editor (`SnippetEditor`)**: Allows editing the snippet title, language badge, code body, italic annotation, comma-separated tags, and toggling line numbers (`Show/Hide numbers`).
- **Snippet Card Actions (`SnippetSaved`)**: Hovering or focusing a snippet card reveals quick actions: **Edit**, **Copy** (to clipboard), **Insert** (inserts a fenced code block into the active note), **Pin/Unpin**, and **Delete**.
- **Full Code Modal**: Double-clicking a snippet card opens a modal dialog with full-length syntax-highlighted code, metadata, and **Copy**, **Insert**, and **Edit** buttons.
- **Syntax Highlighting**: `highlight()` in `src/markdown.ts` provides token highlighting for comments, strings, numbers, and common keywords across `js`, `jsx`, `ts`, `tsx`, `javascript`, `typescript`, `json`, `css`, `html`, `xml`, `py`, `python`, `sh`, `bash`, `yaml`, `yml`, `sql`, `rb`, `ruby`, `go`, `rs`, `java`, `c`, and `cpp`.

### 6. Search, Tag Filtering, and Keyboard Shortcuts
- **Unified Search**: The search input (`Ctrl/Cmd + K`) filters both notes (title, body, tags) and the active note's snippets (title, code, annotation, tags).
- **Tag Filtering**: Clicking any `#tag` on a note or snippet filters both panels to items with that tag; an active `#tag ×` chip in the header clears the filter.
- **Keyboard Shortcuts Modal**: Accessible from Tools → **Shortcuts**, documenting `Ctrl/Cmd + N`, `Ctrl/Cmd + K`, `Ctrl/Cmd + \`, `Ctrl/Cmd + Shift + C`, `Ctrl/Cmd + B / I` (in Code view), double-click snippet, and `Esc`.

### 7. Tools Sidebar & Markdown Import/Export
- **Collapsible Sidebar**: Toggleable via **Hide tools / Show tools** or `Ctrl/Cmd + \`.
- **Notes Export/Import**:
  - **Export note**: Downloads `<title>.md` with `embedImages()` replacing `img:<id>` references with data URLs.
  - **Export all**: Downloads `notes.md` containing all notes separated by `---` and tags headers.
  - **Import .md**: Imports one or more `.md` files, splitting notes on top-level `# ` headings and adopting embedded `data:image/...` URLs into the local image store.
- **Snippets Export/Import**:
  - **Export .md**: Downloads `snippets.md` formatted as `## Title`, fenced code block, optional `> annotation`, and `Tags: ...`.
  - **Import .md**: Parses `## Title` + fenced code blocks into snippets attached to the active note.
- **Quick Inserts & Utilities**: Insert **Date & time**, **Image upload**, **Code block** (` ```js `), or **Checklist** (`- [ ] `); **Copy markdown** to clipboard; **Format JSON** to pretty-print a note body containing valid JSON.

### 8. Trash & Undo Recovery
- Deleting a note or snippet moves it to `trash` (capped at the 50 most recent items) and shows a 5-second toast with an **Undo** button.
- The **Trash** modal lets users **Restore** individual items, permanently **Delete** them, or **Empty trash**.

### 9. Desktop Application (Electron)
- Wraps the built web app in a `1440×900` (minimum `900×600`) frameless-menu Electron window (`desktop/main.cjs`) with `contextIsolation: true` and `sandbox: true`, opening external links in the system browser.

## Partially Implemented Features

- **Checklist Rendering**: The Tools → **Checklist** button inserts `- [ ] ` into the note, but `renderMarkdown()` in `src/markdown.ts` parses lines matching `/^\s*[-*]\s+(.*)/` as standard `<ul><li>` bullets rather than interactive checkboxes.
- **Image Storage Quota Handling**: In `src/markdown.ts` (`addImage`), if `localStorage.setItem('images', ...)` throws a quota error, the image remains usable in memory for the current session only and will not persist across reloads.
- **macOS and Linux Desktop Builds**: `desktop/package.json` defines `dist:mac` and `dist:linux` scripts, but only Windows build configuration (`win`, `portable`, `nsis`) and Windows release artifacts (`desktop/release/Notes.exe`, `Notes-Setup.exe`) are present in the repository.

## Planned Features

No planned features or roadmap items are documented in the existing repository files (`AGENTS.md`, `desktop/README.md`).
