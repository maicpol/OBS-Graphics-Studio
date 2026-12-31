import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import type { Express } from 'express';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { GraphicElement } from '@ogs/shared';
import type { StudioDatabase } from '../db.js';

export const DEFAULT_CHURCH_STYLE = {
  backgroundColor: '#090e1a',
  backgroundGradientEnd: '#04060c',
  showElements: true,
  syncDetailsFromMain: true,
  presentationFullscreen: true,
  bibleFullscreen: true,
  bibleBackdropOpacity: 0.92,
  elementsScale: 1.0,
  elementsOffsetY: 0,
  elementsTheme: 'sanctuary_gold',
  bibleFontSize: 72,
  bibleTextColor: '#ffffff',
  bibleAccentColor: '#facc15',
  bibleShowQuotes: true,
  hymnalFontSize: 78,
  hymnalTextColor: '#ffffff',
  hymnalAccentColor: '#facc15',
  hymnalShowTitle: true,
};

/**
 * Isolated Church Display Module — owns /church-output elements, styles,
 * SQLite persistence, direct projector launcher, and Socket.IO sync.
 */
export function createChurchModule(
  app: Express,
  io: SocketIOServer,
  db: StudioDatabase
) {
  let churchElements: GraphicElement[] = db.getKv<GraphicElement[]>('church_elements') ?? [];
  let churchStyle: Record<string, unknown> = {
    ...DEFAULT_CHURCH_STYLE,
    ...(db.getKv<Record<string, unknown>>('church_style') ?? {}),
  };

  app.post('/api/church/open-projector', (_req, res) => {
    const port = Number(process.env.PORT ?? 3000);
    const url = `http://127.0.0.1:${port}/church-output`;
    if (process.platform !== 'win32') {
      res.json({ ok: false, url, message: 'Direct projector launch is available on Windows.' });
      return;
    }
    const candidates = [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ];
    const exe = candidates.find((c) => fs.existsSync(c));
    if (!exe) {
      res.json({ ok: false, url, message: 'Open this URL in your browser and press F11.' });
      return;
    }
    try {
      execFile(exe, [`--app=${url}`, '--start-fullscreen', '--new-window'], { windowsHide: false }, () => {});
      res.json({ ok: true, url, browser: path.basename(exe) });
    } catch (err) {
      res.json({ ok: false, url, message: String(err) });
    }
  });

  app.get('/api/church/elements', (_req, res) => {
    res.json({ elements: churchElements });
  });

  app.post('/api/church/elements', (req, res) => {
    const { elements } = req.body as { elements?: GraphicElement[] };
    if (Array.isArray(elements)) {
      churchElements = elements;
      db.setKv('church_elements', churchElements);
      io.emit('church:elements', churchElements);
    }
    res.json({ elements: churchElements });
  });

  app.get('/api/church/state', (_req, res) => {
    res.json(churchStyle);
  });

  app.post('/api/church/control', (req, res) => {
    const { action, style } = req.body as { action?: string; style?: Record<string, unknown> };
    if (action === 'reset') {
      churchStyle = { ...DEFAULT_CHURCH_STYLE };
    } else if (style) {
      churchStyle = { ...churchStyle, ...style };
    }
    db.setKv('church_style', churchStyle);
    io.emit('church:sync', churchStyle);
    res.json(churchStyle);
  });

  function attachSocket(socket: Socket): void {
    socket.emit('church:sync', churchStyle);
    socket.emit('church:elements', churchElements);

    socket.on('church:setElements', (elements: GraphicElement[]) => {
      if (Array.isArray(elements)) {
        churchElements = elements;
        db.setKv('church_elements', churchElements);
        io.emit('church:elements', churchElements);
      }
    });

    socket.on('church:control', (payload: { action: string; style?: Record<string, unknown> }) => {
      if (payload?.action === 'reset') {
        churchStyle = { ...DEFAULT_CHURCH_STYLE };
      } else if (payload?.style) {
        churchStyle = { ...churchStyle, ...payload.style };
      }
      db.setKv('church_style', churchStyle);
      io.emit('church:sync', churchStyle);
    });
  }

  return { attachSocket };
}
