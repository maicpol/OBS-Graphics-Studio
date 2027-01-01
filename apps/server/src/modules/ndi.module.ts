import fs from 'node:fs';
import { spawn } from 'node:child_process';
import type { Express } from 'express';

const WEBCAM_CANDIDATES = [
  'C:\\Program Files\\NDI\\NDI 6 Tools\\Webcam\\Webcam.exe',
  'C:\\Program Files\\NDI\\NDI 5 Tools\\Webcam\\Webcam.exe',
  'C:\\Program Files\\NewTek\\NDI 4 Tools\\Virtual Input\\Application.Network.WebCam.x64.exe',
];

const MONITOR_CANDIDATES = [
  'C:\\Program Files\\NDI\\NDI 6 Tools\\Studio Monitor\\Application.Network.StudioMonitor.x64.exe',
  'C:\\Program Files\\NDI\\NDI 5 Tools\\Studio Monitor\\Application.Network.StudioMonitor.x64.exe',
];

function findExisting(paths: string[]): string | null {
  for (const p of paths) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Isolated NDI Capture Integration Module.
 * Detects installed NDI Runtime & NDI Tools (Webcam Input / Studio Monitor),
 * launches them on demand, and keeps Portable builds 100% crash-free
 * (no mandatory native C++ addon).
 */
export function createNdiModule(app: Express) {
  function getStatus() {
    const runtimeDir =
      process.env.NDI_RUNTIME_DIR_V6 ||
      process.env.NDI_RUNTIME_DIR_V5 ||
      process.env.NDI_RUNTIME_DIR_V4 ||
      null;
    const webcamExe = process.platform === 'win32' ? findExisting(WEBCAM_CANDIDATES) : null;
    const studioMonitorExe = process.platform === 'win32' ? findExisting(MONITOR_CANDIDATES) : null;
    return {
      platform: process.platform,
      runtimeInstalled: Boolean(runtimeDir && fs.existsSync(runtimeDir)),
      runtimeDir,
      webcamExe,
      studioMonitorExe,
      available: Boolean(webcamExe || studioMonitorExe || runtimeDir),
      mode: 'webcam_input' as const,
    };
  }

  app.get('/api/ndi/status', (_req, res) => {
    res.json(getStatus());
  });

  app.post('/api/ndi/launch-webcam', (_req, res) => {
    const st = getStatus();
    if (!st.webcamExe) {
      res.status(404).json({ error: 'NDI Webcam Input not found on this PC.' });
      return;
    }
    try {
      const child = spawn(st.webcamExe, [], { detached: true, stdio: 'ignore' });
      child.unref();
      res.json({ ok: true, launched: st.webcamExe });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/ndi/launch-monitor', (_req, res) => {
    const st = getStatus();
    if (!st.studioMonitorExe) {
      res.status(404).json({ error: 'NDI Studio Monitor not found on this PC.' });
      return;
    }
    try {
      const child = spawn(st.studioMonitorExe, [], { detached: true, stdio: 'ignore' });
      child.unref();
      res.json({ ok: true, launched: st.studioMonitorExe });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  return { getStatus };
}
