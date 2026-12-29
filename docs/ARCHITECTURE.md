# OBS Graphics Studio — Architecture

## Monorepo Layout
- `packages/shared`: Shared TypeScript types, 9 default church programs, 10 Lower Third templates, animation preset definitions, and resolution helpers.
- `packages/animation-engine`: Deterministic 5-state animation lifecycle machine (`HIDDEN → ENTERING → VISIBLE → EMPHASIZING → EXITING → HIDDEN`), Web Animations API keyframe compiler for all 24 entrance / 16 show / 15 exit presets, and timeline interpolation utilities.
- `packages/obs-integration`: Real `obs-websocket-js` v5 wrapper with exponential backoff auto-reconnect, scene/source discovery, scene switching, visibility control, Browser Source creation, and Presentation Frame transform mapping.
- `apps/server`: Node.js + Express + Socket.IO + SQLite (`sql.js`) backend handling REST CRUD, media uploads (validated via Multer), database migrations, backup/restore, OBS WebSocket bridging, and authoritative server-mediated output state sync.
- `apps/controller`: React + TypeScript + Vite + Tailwind CSS + Zustand studio UI **plus** the dedicated transparent `/output` route for OBS Browser Source.

## Key Architectural Decisions
1. **Server-mediated Socket.IO sync instead of `localStorage`/`BroadcastChannel`:** OBS Studio's embedded Browser Source runs in an isolated Chromium context. Routing all live triggers through Express + Socket.IO guarantees deterministic synchronization across reloads, reconnects, and LAN operator devices.
2. **Pure WASM SQLite (`sql.js`) with atomic disk flush:** Guarantees full SQL persistence, migrations, and offline operation on Windows without requiring Visual Studio C++ Build Tools.
3. **Preview vs. Program isolation:** Editor edits mutate the Zustand working layout and autosave to SQLite without ever emitting to `programOutputState` or `/output`. Changes go live only when the operator triggers `SHOW`, `TAKE LIVE`, `CUT`, or `FADE`.
4. **Separate transform wrapper for animations:** Element positioning (`x, y, width, height, rotation`) sits on the outer stage node while entrance/show/exit Web Animations run on the inner wrapper, preventing transform conflicts during live animation interruptions.
