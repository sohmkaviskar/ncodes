# Architecture

This document describes the directory structure, key modules, component hierarchy, data flow, and technical decisions in **Ncodes**.

## Directory Structure

```text
Nocdes/
├── index.html                  # Vite HTML entry shell (#root)
├── package.json                # Web app scripts and dependencies (name: figma-make-app)
├── tsconfig.json               # TypeScript compiler configuration (@/* -> ./src/*)
├── vite.config.ts              # Vite + React + Tailwind v4 + Figma Make site config
├── .mise.toml                  # Node.js 22 and pnpm 10.34.3 toolchain pins
├── icon.png                    # Source application icon
├── public/
│   └── favicon.svg             # Web app favicon
├── Screenshots/
│   └── Notes and Code Workspace -.png
├── src/
│   ├── main.tsx                # React 19 entrypoint; mounts <App /> and imports index.css
│   ├── index.css               # Tailwind v4 import, Instrument Serif @font-face, .md & token styles
│   ├── App.tsx                 # Main workspace UI, state management, and subcomponents
│   ├── markdown.ts             # Markdown/HTML converters, image store, and syntax highlighter
│   └── vite-env.d.ts           # Vite client type reference
└── desktop/
    ├── package.json            # Electron wrapper config (productName: Notes)
    ├── main.cjs                # Electron BrowserWindow entrypoint
    ├── build-web.cjs           # Runs `vite build` with FIGMA_PUBLIC_URL=. and copies dist/ -> app/
    ├── convert-icon.cjs        # Converts ../icon.png to build-resources/icon.ico
    ├── README.md               # Desktop build instructions
    ├── app/                    # Built static web assets bundled into Electron
    ├── build-resources/        # Windows icon.ico
    └── release/                # Packaged Windows executables (Notes.exe, Notes-Setup.exe)
```

## Important Files and Modules

- **`src/main.tsx`**: Mounts `<App />` inside `React.StrictMode` on `#root` and loads `src/index.css`.
- **`src/App.tsx`**: Houses all application state, keyboard shortcuts, editor synchronization, and UI components:
  - `App`: Top-level three-column layout (**Notes**, **Code Snippets**, collapsible **Tools**), floating selection/image toolbars, file-input handlers, and toast notifications.
  - `Group`: Sidebar section wrapper used in the **Tools** panel.
  - `CodeBlock`: Renders line-numbered, syntax-highlighted code previews (truncated to 6 lines in cards, full length in the modal).
  - `Modal`: Accessible dialog (`role="dialog"`, `aria-modal="true"`) used for full code view, keyboard shortcuts, and Trash management.
  - `SnippetEditor`: Inline card editor for snippet title, language, code, annotation, tags, and line-number visibility.
  - `SnippetSaved`: Read-only snippet card with hover/focus action pill (**Edit**, **Copy**, **Insert**, **Pin**, **Delete**) and double-click modal trigger.
- **`src/markdown.ts`**: Pure TypeScript utility module containing:
  - Data interfaces (`Note`, `Snippet`) and `uid()` generator.
  - Image side-store (`images`, `addImage`, `embedImages`, `adoptImages`).
  - `renderMarkdown()` (Markdown → HTML for Write mode) and `htmlToMd()` (DOM → Markdown on `contentEditable` input).
  - `notesToMd()`, `mdToNotes()`, `snippetsToMd()`, `mdToSnippets()` for `.md` import/export.
  - `highlight()` for regex-based syntax highlighting (`tk-c`, `tk-s`, `tk-n`, `tk-k` classes).
- **`src/index.css`**: Configures Tailwind v4 `@theme` colors (`--color-canvas: #252525`, `--color-panel: #141414`), `Instrument Serif` font faces, scrollbar styling, `.md` typography, and syntax-highlighting token colors.
- **`desktop/main.cjs` & `desktop/build-web.cjs`**: Packages the web app into an offline-capable Electron desktop window loading `desktop/app/index.html`.

## Data Flow

```text
localStorage ('notes', 'snips', 'toolsOpen', 'trash', 'images')
       │  ▲
  load │  │ useEffect sync on state change
       ▼  │
   App State (notes, snips, activeId, codeView, query, tagFilter, trash)
       │
       ├──► Notes Panel
       │      ├── Write Mode: Note.body ─► renderMarkdown() ─► contentEditable DOM
       │      │             contentEditable onInput ─► htmlToMd() ─► patch({ body })
       │      └── Code View:  Note.body ◄─► <textarea>
       │
       ├──► Code Snippets Panel (filtered by noteId === activeId, sorted by pinned)
       │      ├── SnippetSaved ─► highlight(code, lang)
       │      └── SnippetEditor ─► updates Snippet in snips[]
       │
       └──► Tools Sidebar
              ├── Export: embedImages() / notesToMd() / snippetsToMd() ─► Blob download
              └── Import: File.text() ─► mdToNotes() / mdToSnippets() ─► state
```

## API Communication

There is **no backend API or network sync**. The only external network request made by the application is loading the `Instrument Serif` `woff2` font files from `https://static.figma.com/font/...` in `src/index.css` (with a local `serif` fallback if offline). External links inside notes open in a new tab (`target="_blank" rel="noreferrer"`) in the browser or via `shell.openExternal(url)` in Electron.

## Important Technical Decisions

1. **Zero-Dependency Markdown & Syntax Highlighting**: Instead of pulling in heavy third-party editors or Markdown/highlighting libraries (e.g., CodeMirror, Marked, Prism), `src/markdown.ts` implements a compact, custom Markdown parser, DOM-to-Markdown serializer, and regex highlighter. This keeps the bundle small (~226 KB JS in `desktop/app/assets/`) and easy to maintain.
2. **Image Side-Store (`img:<id>`)**: Uploaded images are compressed to a max width of `1200px` and stored in `localStorage['images']` separately from note bodies. Notes reference `![alt](img:<id>)` so raw Markdown in **Code view** remains readable, while `embedImages()` resolves those IDs back to `data:image/...` URLs when exporting `.md` files.
3. **Per-Note Snippet Scoping**: Snippets store a `noteId` field so each note maintains its own focused snippet list. On startup, `App.tsx` migrates any legacy snippets lacking `noteId` to the first available note.
4. **Relative Asset Base for Electron**: `desktop/build-web.cjs` sets `FIGMA_PUBLIC_URL=.` during `vite build` so `vite.config.ts` emits `./` relative paths, allowing Electron's `win.loadFile()` to load `desktop/app/index.html` from the local filesystem without a local HTTP server.
