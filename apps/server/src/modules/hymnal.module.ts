import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import type { Express } from 'express';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { StudioDatabase } from '../db.js';
import { HymnalService } from '../hymnal-service.js';

/**
 * Isolated Hymnal / Live Lyrics Module — owns HymnalService state, SQLite persistence,
 * /api/hymnal/* routes (including folder browser), hymnal:sync emit, and hymnal:control handler.
 */
export function createHymnalModule(
  app: Express,
  io: SocketIOServer,
  db: StudioDatabase,
  onShow?: () => void
) {
  const savedHymnal = db.getKv<Record<string, unknown>>('hymnal_config') ?? undefined;
  const service = new HymnalService((hymnalState) => {
    io.emit('hymnal:sync', hymnalState);
    db.setKv('hymnal_config', {
      folderPath: hymnalState.folderPath,
      rootPath: hymnalState.rootPath,
      linesToDisplay: hymnalState.linesToDisplay,
      filterMetadataLines: hymnalState.filterMetadataLines,
      repeatScope: hymnalState.repeatScope ?? 'stanza',
      syncLegacyCaptionFile: hymnalState.syncLegacyCaptionFile,
      style: hymnalState.style,
    });
  }, savedHymnal as any);

  app.get('/api/hymnal/state', (_req, res) => {
    res.json(service.getState());
  });

  app.get('/api/hymnal/files', (_req, res) => {
    res.json({ files: service.listFiles() });
  });

  app.get('/api/hymnal/browse-dirs', (req, res) => {
    const rawDir = String(req.query.path ?? '').trim();
    const fallback = service.getState().folderPath || 'D:\\';
    const targetDir = rawDir || fallback;

    if (process.platform === 'win32' && targetDir === '__DRIVES__') {
      const drives: string[] = [];
      for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
        const d = `${letter}:\\`;
        try {
          if (fs.existsSync(d)) drives.push(d);
        } catch {
          // ignore inaccessible drive
        }
      }
      res.json({ path: '__DRIVES__', parent: null, dirs: drives.map((d) => ({ name: d, path: d })) });
      return;
    }

    try {
      if (!fs.existsSync(targetDir)) {
        res.status(404).json({ error: 'Folder not found', path: targetDir });
        return;
      }
      const entries = fs
        .readdirSync(targetDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => ({ name: e.name, path: path.join(targetDir, e.name) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const parent = path.dirname(targetDir);
      res.json({
        path: targetDir,
        parent: parent !== targetDir ? parent : '__DRIVES__',
        dirs: entries,
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/hymnal/browse-folder', (_req, res) => {
    if (process.platform !== 'win32') {
      res.status(400).json({ error: 'Native folder picker is only available on Windows.' });
      return;
    }
    const psScript = `
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = 'Select your Hymn / Lyrics folder (.txt files)'
$dlg.ShowNewFolderButton = $false
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  Write-Output $dlg.SelectedPath
}
`;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-STA', '-Command', psScript],
      { timeout: 60000 },
      (err, stdout) => {
        if (err) {
          res.status(500).json({ error: err.message });
          return;
        }
        const selected = stdout.trim();
        res.json({ path: selected || null });
      }
    );
  });

  app.post('/api/hymnal/control', (req, res) => {
    const { action, ...rest } = req.body as { action: string; [key: string]: unknown };
    const state = service.control(action, rest);
    if (state.displayEnabled) onShow?.();
    res.json(state);
  });

  function attachSocket(socket: Socket): void {
    socket.emit('hymnal:sync', service.getState());
    socket.on('hymnal:control', (payload: { action: string; [key: string]: unknown }) => {
      const { action, ...rest } = payload;
      const next = service.control(action, rest);
      if (next.displayEnabled) onShow?.();
    });
  }

  return { service, attachSocket };
}
