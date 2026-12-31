import type { Express } from 'express';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { StudioDatabase } from '../db.js';
import { BibleService, type BibleVersionId } from '../bible-service.js';

/**
 * Isolated Bible Module — owns BibleService state, SQLite persistence,
 * /api/bible/* routes, bible:sync emit, and bible:control socket handler.
 */
export function createBibleModule(
  app: Express,
  io: SocketIOServer,
  db: StudioDatabase,
  onShow?: () => void
) {
  const savedBible = db.getKv<Record<string, unknown>>('bible_config') ?? undefined;
  const service = new BibleService((bibleState) => {
    io.emit('bible:sync', bibleState);
    db.setKv('bible_config', {
      folderPath: bibleState.folderPath,
      version: bibleState.version,
      style: bibleState.style,
    });
  }, savedBible as any);

  app.get('/api/bible/state', (_req, res) => {
    res.json(service.getState());
  });

  app.get('/api/bible/versions', (_req, res) => {
    res.json({ versions: service.scanAvailableVersions() });
  });

  app.post('/api/bible/lookup', async (req, res) => {
    const { reference, version } = req.body as { reference?: string; version?: BibleVersionId };
    const state = await service.lookup(reference ?? '', version);
    res.json(state);
  });

  app.post('/api/bible/control', (req, res) => {
    const { action, ...rest } = req.body as { action: string; [key: string]: unknown };
    const state = service.control(action, rest);
    if (state.displayEnabled) onShow?.();
    res.json(state);
  });

  function attachSocket(socket: Socket): void {
    socket.emit('bible:sync', service.getState());
    socket.on('bible:control', (payload: { action: string; [key: string]: unknown }) => {
      const { action, ...rest } = payload;
      const next = service.control(action, rest);
      if (next.displayEnabled) onShow?.();
    });
  }

  return { service, attachSocket };
}
