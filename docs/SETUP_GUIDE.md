# OBS Graphics Studio — Setup Guide (Windows / macOS / Linux)

## Prerequisites
- **Node.js 18.x or 20.x LTS** (https://nodejs.org)
- **OBS Studio 28+** (built-in WebSocket v5 server)

No C++ Build Tools or Visual Studio dependencies are required because SQLite persistence uses `sql.js` (WebAssembly SQLite backed by atomic disk writes).

## 1. Install Dependencies
```bash
cd obs-graphics-studio
npm install
```

## 2. Start Development Mode
Runs the Express/Socket.IO server (`http://127.0.0.1:3000`) and Vite frontend (`http://localhost:5173`) concurrently:
```bash
npm run dev
```

## 3. Build for Production (Single-Port Mode)
Compiles all packages, builds the React controller & transparent `/output` renderer into `apps/server/public`, and compiles the backend server:
```bash
npm run build
npm start
```
Then open:
- **Controller UI:** `http://localhost:3000`
- **Transparent OBS Browser Source:** `http://localhost:3000/output`

## 4. Run Automated Tests
```bash
npm test
```

## 5. Local Network Control (Optional)
By default the server binds safely to `127.0.0.1`. To allow a tablet or secondary operator PC on your church LAN to control graphics:
```powershell
# PowerShell on Windows
$env:HOST="0.0.0.0"
npm start
```
Then open `http://<YOUR-PC-LAN-IP>:3000` on the controller device.
