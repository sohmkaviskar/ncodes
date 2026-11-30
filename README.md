# Ncodes (Notes & Code Workspace)

Ncodes is a local-first, dark-themed workspace that combines rich-text/Markdown note-taking with per-note code snippet management and Markdown import/export utilities. It runs as a browser-based React application and is also packaged as a cross-platform Electron desktop application (titled **Notes** in the desktop wrapper).

![Ncodes Workspace](Screenshots/Notes%20and%20Code%20Workspace%20-.png)

## Problem It Solves

Developers and technical writers often split their workflow across separate note-taking apps, code snippet managers, and Markdown editors. Copying code between notes and a separate snippet tool breaks context, and many note apps either lock content behind proprietary formats or require cloud accounts for basic organization.

## Solution

Ncodes provides a unified three-panel workspace where each note has its own scoped collection of syntax-highlighted code snippets, paired with a collapsible tools sidebar for Markdown portability and quick insertions:

- **Dual-mode note editor**: Edit in a live rich-text **Write** view (`contentEditable`) or switch to **Code view** for raw Markdown editing, with both modes synchronized through a custom Markdown/HTML converter.
- **Per-note Code Snippets**: Store, edit, annotate, tag, pin, copy, and insert code blocks directly into the active note.
- **Local-first storage & Markdown portability**: All notes, snippets, images, trash items, and UI preferences persist in `localStorage`, while notes and snippets can be exported to or imported from standard `.md` files (with uploaded images embedded as data URLs on export).

## Main Features

- **Notes Management**: Create, search, tag, pin, edit, and soft-delete notes with undoable trash recovery.
- **Rich Text & Raw Markdown Modes**: Toggle between **Write** mode and **Code view** (`Ctrl/Cmd + Shift + C`), with a floating selection toolbar for formatting and saving selections as snippets.
- **Inline Image Support**: Paste, drag-and-drop, or upload images (automatically resized/compressed client-side up to 1200px wide) with an interactive width-adjustment toolbar.
- **Per-Note Code Snippets**: Create, edit, and preview snippets with language tags, line-number toggles, annotations, pinning, and a full-code modal view.
- **Tools Sidebar**: Collapsible utility panel (`Ctrl/Cmd + \`) for single/bulk `.md` export and import, quick insertions (date/time, image, code block, checklist), Markdown copying, JSON formatting, Trash management, and keyboard shortcut reference.
- **Desktop Packaging**: Electron wrapper (`desktop/`) with prebuilt Windows portable (`Notes.exe`) and NSIS installer (`Notes-Setup.exe`) outputs.

For the full feature breakdown, see [FEATURES.md](FEATURES.md).

## Technology Stack

- **Frontend**: React 19, TypeScript 5.7, Tailwind CSS v4, Vite 8
- **Desktop Wrapper**: Electron 33, `electron-builder` 25, `png-to-ico`
- **Persistence & Parsing**: Browser `localStorage`, custom Markdown/HTML parser and regex syntax highlighter (`src/markdown.ts`)
- **Tooling**: pnpm 10.34.3, Node.js 22 (`.mise.toml`), `oxfmt`

For detailed technology rationale, see [TECH-STACK.md](TECH-STACK.md).

## How the Application Works

1. On startup, `src/App.tsx` loads `notes`, `snips`, `toolsOpen`, and `trash` from `localStorage` (falling back to a built-in Welcome note on first run).
2. Selecting a note in the left sidebar loads its title, tags, and body into the central editor and filters the **Code Snippets** panel to snippets matching that note's `noteId`.
3. In **Write** mode, `renderMarkdown()` converts Markdown into HTML inside a `contentEditable` container; edits are converted back to Markdown via `htmlToMd()` on input. In **Code view**, a `<textarea>` edits `note.body` directly.
4. Uploaded images are compressed via `<canvas>` and stored in `localStorage['images']` under `img:<id>` keys so note bodies remain lightweight while `embedImages()` inlines them as data URLs upon `.md` export.
5. Every state change is persisted to `localStorage` via `useEffect` hooks.

## Architecture Overview

The application uses a single-page React architecture (`src/App.tsx`) backed by a dedicated Markdown, image-store, and syntax-highlighting module (`src/markdown.ts`) and Tailwind CSS v4 styling (`src/index.css`). The `desktop/` directory wraps the Vite production build (`desktop/app/`) in a sandboxed Electron `BrowserWindow` (`desktop/main.cjs`).

For directory layout, component breakdown, and data flow details, see [ARCHITECTURE.md](ARCHITECTURE.md).

## Installation and Setup

### Prerequisites

- **Node.js**: v22 (specified in `.mise.toml`)
- **pnpm**: v10.34.3 (or `npm` for the `desktop/` subproject)

### Web Application

```bash
# Install dependencies
pnpm install

# Start the Vite development server (default port 8443)
pnpm dev

# Build for production (outputs to dist/)
pnpm build

# Preview the production build
pnpm preview

# Format source files
pnpm format
```

### Desktop Application (Electron)

From the `desktop/` directory:

```bash
cd desktop
npm install

# Build web assets with relative paths and launch Electron locally
npm start

# Build distributables for the current OS
npm run dist        # Windows: release/Notes.exe (portable) + release/Notes-Setup.exe (NSIS)
npm run dist:mac    # macOS .dmg
npm run dist:linux  # Linux AppImage
```

> **Note**: The **Instrument Serif** font is loaded from Figma's font CDN (`https://static.figma.com/font/...`) in `src/index.css`. An internet connection is required on first load to cache the font; otherwise, the browser/OS serif fallback is used.

## Current Development Status

**Implemented & Packaged**: The core web application, Markdown/rich-text editor, per-note snippet manager, image handling, trash/restore system, and Windows Electron desktop builds (`desktop/release/Notes.exe` and `desktop/release/Notes-Setup.exe`) are implemented and present in the repository. No automated test suite is configured in `package.json`.
