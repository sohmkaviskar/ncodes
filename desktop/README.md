# Notes desktop app

Wraps the web app in Electron and packages it as a single executable.

    cd desktop
    npm install
    npm run dist        # Windows: release/Notes.exe (portable) + installer
    npm run dist:mac    # macOS .dmg
    npm run dist:linux  # Linux AppImage
    npm start           # run locally without packaging

Build on the target OS (Windows .exe is easiest to produce on Windows).
Notes are stored in the app's local storage on that machine.
Instrument Serif loads from Figma's font CDN, so the first launch needs internet access
(a serif fallback is used offline).
