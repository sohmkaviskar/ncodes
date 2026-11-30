// Builds the web app with relative asset paths and copies it to desktop/app.
const { execSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
execSync('npx vite build', { cwd: root, stdio: 'inherit', env: { ...process.env, FIGMA_PUBLIC_URL: '.' } })
const out = path.join(__dirname, 'app')
fs.rmSync(out, { recursive: true, force: true })
fs.cpSync(path.join(root, 'dist'), out, { recursive: true })
