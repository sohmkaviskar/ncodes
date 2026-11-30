# Technology Stack

This document details all verified languages, frameworks, libraries, browser APIs, and build tools used in **Ncodes**.

## Programming Languages

| Language | Usage |
| :--- | :--- |
| **TypeScript** (`~5.7.0`) | Primary application logic, React components, state management, and Markdown/HTML conversion (`src/App.tsx`, `src/markdown.ts`, `src/main.tsx`, `vite.config.ts`). |
| **JavaScript (CommonJS)** | Electron main process (`desktop/main.cjs`) and desktop build helper scripts (`desktop/build-web.cjs`, `desktop/convert-icon.cjs`). |
| **CSS** | Global styles, `@font-face` declarations, Tailwind v4 `@theme` tokens, and `.md` / syntax-highlighting classes (`src/index.css`). |
| **HTML** | Minimal Vite entry shell (`index.html`). |

## Frameworks & Core Runtime

| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **React** | `^19.0.0` | Component-based UI rendering and state/effect hooks (`react`, `react-dom`). |
| **Vite** | `^8.0.5` | Development server (default port `8443`), HMR, and production bundling. |
| **Tailwind CSS** | `^4.0.0` | Utility-first styling via `@tailwindcss/vite` (`@import 'tailwindcss';` and `@theme` tokens). |
| **Electron** | `^33.0.0` | Desktop runtime wrapping the static Vite build in a native OS window (`desktop/package.json`). |

## Libraries & Build Tooling

| Package | Version | Purpose |
| :--- | :--- | :--- |
| `@vitejs/plugin-react` | `^6.0.0` | React JSX transform and Fast Refresh integration for Vite. |
| `@tailwindcss/vite` | `^4.0.0` | First-party Vite plugin for Tailwind CSS v4 (no separate PostCSS or Tailwind config file needed). |
| `electron-builder` | `^25.0.0` | Packages the Electron app into Windows portable (`Notes.exe`) and NSIS installer (`Notes-Setup.exe`) targets, with scripts for macOS and Linux. |
| `png-to-ico` | `^3.0.2` | Converts root `icon.png` into `desktop/build-resources/icon.ico` for Windows packaging (`desktop/convert-icon.cjs`). |
| `oxfmt` | `^0.2.0` | Code formatter invoked via `pnpm format`. |
| `@types/react`, `@types/react-dom`, `@types/node` | `^19.0.0` / `^22.0.0` | TypeScript type definitions for React 19 and Node.js APIs. |

## Toolchain Configuration

- **Node.js `22`** and **pnpm `10.34.3`** are specified in `.mise.toml`.

## Browser APIs & Integrations

Ncodes has **no backend server, external database, or AI model integration**. All persistence and media processing happen locally using standard Web APIs:

| API / Service | Purpose |
| :--- | :--- |
| **`localStorage`** | Persists `notes`, `snips`, `toolsOpen`, `trash`, and the `images` dictionary (`img:<id>` -> data URL). |
| **`contentEditable` & `Selection` / `Range` / `document.execCommand`** | Powers **Write** mode rich-text editing, caret preservation, block exiting, and inline/block formatting. |
| **`FileReader` & `HTMLCanvasElement`** | Reads uploaded/pasted/dropped images and resizes non-GIF/SVG images to a max width of `1200px` (`0.85` JPEG/PNG data URL). |
| **`Blob` & `URL.createObjectURL`** | Generates client-side `.md` file downloads for note and snippet exports. |
| **`navigator.clipboard`** | Copies snippet code and raw note Markdown to the system clipboard. |
| **Figma Font CDN** (`https://static.figma.com/font/InstrumentSerif-Regular_1`, `InstrumentSerif-Italic_1`) | Loads `Instrument Serif` (`woff2`) in `src/index.css`; falls back to the system `serif` font when offline. |
| **Electron APIs** (`app`, `BrowserWindow`, `shell`, `Menu`) | Creates the desktop window (`contextIsolation: true`, `sandbox: true`), hides the default menu bar, and opens external links in the OS browser. |
