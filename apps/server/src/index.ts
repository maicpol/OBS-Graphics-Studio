import path from 'node:path';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import { ObsStudioClient } from '@ogs/obs-integration';
import type {
  BroadcastSyncMessage,
  GraphicElement,
  LiveTriggerPayload,
  MediaAsset,
  OutputState,
  Resolution,
} from '@ogs/shared';
import { StudioDatabase } from './db.js';
import { HymnalService } from './hymnal-service.js';
import { BibleService, type BibleVersionId } from './bible-service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.OGS_DATA_DIR ?? path.resolve(__dirname, '../data');
const uploadsDir = path.join(dataDir, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const db = new StudioDatabase(dataDir);
await db.init();

const obsClient = new ObsStudioClient();
const settings = db.getSettings();
const savedHymnal = db.getKv<Record<string, unknown>>('hymnal_config') ?? undefined;
const hymnalService = new HymnalService((hymnalState) => {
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

const DEFAULT_CHURCH_STYLE = {
  backgroundColor: '#090e1a',
  backgroundGradientEnd: '#04060c',
  showElements: true,
  syncDetailsFromMain: true,
  presentationFullscreen: true,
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
let churchElements: GraphicElement[] = db.getKv<GraphicElement[]>('church_elements') ?? [];
let churchStyle: Record<string, unknown> = {
  ...DEFAULT_CHURCH_STYLE,
  ...(db.getKv<Record<string, unknown>>('church_style') ?? {}),
};

const savedBible = db.getKv<Record<string, unknown>>('bible_config') ?? undefined;
const bibleService = new BibleService((bibleState) => {
  io.emit('bible:sync', bibleState);
  db.setKv('bible_config', {
    folderPath: bibleState.folderPath,
    version: bibleState.version,
    style: bibleState.style,
  });
}, savedBible as any);

// Authoritative server-side Program output state (shared across controllers & isolated OBS Browser Source)
let programOutputState: OutputState = {
  resolution: settings.resolution,
  elements: [],
  activeStates: {},
  transition: { type: 'fade', duration: 0.5 },
  updatedAt: Date.now(),
};

let seqCounter = 0;
const activeCaptureFrames = new Map<string, string>(); // frameId -> ownerSocketId
const autoTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearAutoTimer(key: string): void {
  const t = autoTimers.get(key);
  if (t) {
    clearTimeout(t);
    autoTimers.delete(key);
  }
}

function scheduleAutoShow(
  el: GraphicElement,
  transition?: { type: 'cut' | 'fade' | 'move' | 'custom'; duration: number; moveDirection?: 'left' | 'right' | 'top' | 'bottom' | 'center' },
  includeExitDuration = false
): void {
  const lt = el.lowerThird;
  if (!lt || !lt.autoShowEnabled) return;
  const showKey = `show:${el.id}`;
  clearAutoTimer(showKey);
  const exitSec = includeExitDuration && el.animation.exit.enabled ? el.animation.exit.duration : 0;
  const showDelayMs = Math.max(
    includeExitDuration ? 1000 : 100,
    ((lt.autoShowDelay ?? 1) + exitSec) * 1000
  );
  autoTimers.set(
    showKey,
    setTimeout(() => {
      autoTimers.delete(showKey);
      const liveEl = programOutputState.elements.find((e) => e.id === el.id) ?? el;
      applyLiveTrigger({
        elementId: liveEl.id,
        action: 'SHOW',
        element: liveEl,
        transition,
      });
    }, showDelayMs)
  );
}

function scheduleAutoTiming(el: GraphicElement, transition?: { type: 'cut' | 'fade' | 'move' | 'custom'; duration: number; moveDirection?: 'left' | 'right' | 'top' | 'bottom' | 'center' }): void {
  const lt = el.lowerThird;
  if (!lt) return;

  if (lt.autoHideEnabled && (lt.autoHideDuration ?? 0) > 0) {
    const hideKey = `hide:${el.id}`;
    clearAutoTimer(hideKey);
    const delayMs = Math.max(500, ((lt.autoHideDuration ?? 6) + (el.animation.entrance.enabled ? el.animation.entrance.duration : 0)) * 1000);
    autoTimers.set(
      hideKey,
      setTimeout(() => {
        autoTimers.delete(hideKey);
        applyLiveTrigger(
          {
            elementId: el.id,
            action: 'HIDE',
            transition,
          },
          { fromAutoTimer: true }
        );
      }, delayMs)
    );
  }
}
function nextSeq(): number {
  seqCounter += 1;
  return seqCounter;
}

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));

// Static uploaded media files
app.use('/uploads', (_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(uploadsDir));

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'video/mp4',
  'video/webm',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').toLowerCase();
    const safeBase = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
      return;
    }
    cb(null, true);
  },
});

const server = http.createServer(app);
server.on('connection', (sock) => {
  sock.setNoDelay(true);
});
const io = new SocketIOServer(server, {
  cors: { origin: true, credentials: true },
  perMessageDeflate: false,
  httpCompression: false,
  pingInterval: 10000,
  pingTimeout: 5000,
});

function broadcastSync(msg: BroadcastSyncMessage): void {
  io.emit('broadcast:sync', msg);
}

// Forward OBS status changes live to all controllers
obsClient.subscribe((obsStatus) => {
  io.emit('obs:status', obsStatus);
});

io.on('connection', (socket) => {
  // Deterministic sync whenever OBS Browser Source or Controller connects/reconnects
  socket.emit('broadcast:sync', {
    type: 'FULL_STATE',
    state: programOutputState,
    timestamp: Date.now(),
  } satisfies BroadcastSyncMessage);

  socket.emit('obs:status', obsClient.getStatus());
  socket.emit('hymnal:sync', hymnalService.getState());
  socket.emit('bible:sync', bibleService.getState());
  socket.emit('church:sync', churchStyle);
  socket.emit('church:elements', churchElements);
  // Inform newly connected /output or controller of currently live direct capture streams
  socket.emit('capture:activeList', Array.from(activeCaptureFrames.keys()));

  socket.on('capture:available', (payload: { frameId: string }) => {
    if (!payload?.frameId) return;
    activeCaptureFrames.set(payload.frameId, socket.id);
    socket.broadcast.emit('capture:available', { frameId: payload.frameId, ownerSocketId: socket.id });
  });

  socket.on('capture:stopped', (payload: { frameId: string }) => {
    if (!payload?.frameId) return;
    activeCaptureFrames.delete(payload.frameId);
    socket.broadcast.emit('capture:stopped', { frameId: payload.frameId });
  });

  socket.on('capture:request', (payload: { frameId: string }) => {
    const ownerId = activeCaptureFrames.get(payload?.frameId);
    if (ownerId) {
      io.to(ownerId).emit('capture:request', { frameId: payload.frameId, viewerSocketId: socket.id });
    }
  });

  socket.on('capture:offer', (payload: { frameId: string; viewerSocketId: string; sdp: unknown }) => {
    if (!payload?.viewerSocketId) return;
    io.to(payload.viewerSocketId).emit('capture:offer', {
      frameId: payload.frameId,
      ownerSocketId: socket.id,
      sdp: payload.sdp,
    });
  });

  socket.on('capture:answer', (payload: { frameId: string; ownerSocketId: string; sdp: unknown }) => {
    if (!payload?.ownerSocketId) return;
    io.to(payload.ownerSocketId).emit('capture:answer', {
      frameId: payload.frameId,
      viewerSocketId: socket.id,
      sdp: payload.sdp,
    });
  });

  socket.on('capture:ice', (payload: { frameId: string; targetSocketId: string; candidate: unknown }) => {
    if (!payload?.targetSocketId) return;
    io.to(payload.targetSocketId).emit('capture:ice', {
      frameId: payload.frameId,
      fromSocketId: socket.id,
      candidate: payload.candidate,
    });
  });

  socket.on('disconnect', () => {
    for (const [frameId, ownerId] of Array.from(activeCaptureFrames.entries())) {
      if (ownerId === socket.id) {
        activeCaptureFrames.delete(frameId);
        socket.broadcast.emit('capture:stopped', { frameId });
      }
    }
  });

  socket.on('hymnal:control', (payload: { action: string; [key: string]: unknown }) => {
    const { action, ...rest } = payload;
    const nextHymn = hymnalService.control(action, rest);
    if (nextHymn.displayEnabled && bibleService.getState().displayEnabled) {
      bibleService.control('hide');
    }
  });

  socket.on('bible:control', (payload: { action: string; [key: string]: unknown }) => {
    const { action, ...rest } = payload;
    const nextBible = bibleService.control(action, rest);
    if (nextBible.displayEnabled && hymnalService.getState().displayEnabled) {
      hymnalService.control('setDisplay', { enabled: false });
    }
  });

  socket.on('output:requestSync', () => {
    socket.emit('broadcast:sync', {
      type: 'FULL_STATE',
      state: programOutputState,
      timestamp: Date.now(),
    } satisfies BroadcastSyncMessage);
  });

  socket.on('live:trigger', (payload: LiveTriggerPayload) => {
    applyLiveTrigger(payload);
  });

  socket.on('live:takeLayout', (payload: {
    elements: GraphicElement[];
    programId?: string;
    layoutId?: string;
    transition?: { type: 'cut' | 'fade' | 'move' | 'custom'; duration: number; moveDirection?: 'left' | 'right' | 'top' | 'bottom' | 'center' };
    showVisibleOnly?: boolean;
  }) => {
    const now = Date.now();
    const activeStates: OutputState['activeStates'] = {};
    // Clear previous layout auto timers
    for (const key of Array.from(autoTimers.keys())) {
      clearAutoTimer(key);
    }

    for (const el of payload.elements) {
      const hasAutoShow = Boolean(el.lowerThird?.autoShowEnabled && (el.lowerThird?.autoShowDelay ?? 0) > 0);
      const initialTarget: 'VISIBLE' | 'HIDDEN' = hasAutoShow ? 'HIDDEN' : el.visible ? 'VISIBLE' : 'HIDDEN';

      activeStates[el.id] = {
        target: initialTarget,
        seq: nextSeq(),
        updatedAt: now,
        transition: payload.transition,
      };

      if (hasAutoShow) {
        scheduleAutoShow(el, payload.transition, false);
      } else if (initialTarget === 'VISIBLE') {
        scheduleAutoTiming(el, payload.transition);
      }
    }

    programOutputState = {
      ...programOutputState,
      elements: payload.elements,
      activeStates,
      activeProgramId: payload.programId,
      activeLayoutId: payload.layoutId,
      transition: payload.transition ?? programOutputState.transition,
      updatedAt: now,
    };
    broadcastSync({
      type: 'FULL_STATE',
      state: programOutputState,
      timestamp: now,
    });
  });

  socket.on('live:clearAll', (payload?: { forceImmediate?: boolean }) => {
    const now = Date.now();
    for (const key of Array.from(autoTimers.keys())) {
      clearAutoTimer(key);
    }
    const updatedStates: OutputState['activeStates'] = {};
    for (const el of programOutputState.elements) {
      updatedStates[el.id] = {
        target: 'HIDDEN',
        seq: nextSeq(),
        updatedAt: now,
        forceImmediate: payload?.forceImmediate,
      };
    }
    programOutputState = {
      ...programOutputState,
      activeStates: updatedStates,
      updatedAt: now,
    };
    broadcastSync({
      type: 'CLEAR_ALL',
      state: programOutputState,
      timestamp: now,
    });
  });

  socket.on('live:setResolution', (resolution: Resolution) => {
    programOutputState = {
      ...programOutputState,
      resolution,
      updatedAt: Date.now(),
    };
    broadcastSync({
      type: 'RESOLUTION_CHANGE',
      resolution,
      state: programOutputState,
      timestamp: Date.now(),
    });
  });
});

function applyLiveTrigger(payload: LiveTriggerPayload, options?: { fromAutoTimer?: boolean }): void {
  const now = Date.now();
  const nextElements = [...programOutputState.elements];
  if (payload.element) {
    const idx = nextElements.findIndex((e) => e.id === payload.element!.id);
    if (idx >= 0) nextElements[idx] = payload.element;
    else nextElements.push(payload.element);
  }
  const target: 'VISIBLE' | 'HIDDEN' =
    payload.action === 'SHOW' || payload.action === 'TAKE_LIVE' ? 'VISIBLE' : 'HIDDEN';

  if (target === 'HIDDEN') {
    clearAutoTimer(`show:${payload.elementId}`);
    clearAutoTimer(`hide:${payload.elementId}`);
    if (options?.fromAutoTimer) {
      const hiddenEl = nextElements.find((e) => e.id === payload.elementId);
      if (
        hiddenEl?.lowerThird?.autoLoopEnabled &&
        hiddenEl.lowerThird.autoShowEnabled &&
        hiddenEl.lowerThird.autoHideEnabled
      ) {
        scheduleAutoShow(hiddenEl, payload.transition, true);
      }
    }
  } else {
    const shownEl = nextElements.find((e) => e.id === payload.elementId);
    if (shownEl) scheduleAutoTiming(shownEl, payload.transition);
  }

  programOutputState = {
    ...programOutputState,
    elements: nextElements,
    activeStates: {
      ...programOutputState.activeStates,
      [payload.elementId]: {
        target,
        seq: nextSeq(),
        updatedAt: now,
        forceImmediate: payload.action === 'FORCE_HIDE',
        transition: payload.transition,
      },
    },
    updatedAt: now,
  };

  broadcastSync({
    type: 'ELEMENT_TRIGGER',
    trigger: payload,
    state: programOutputState,
    timestamp: now,
  });

  // Synchronize bound OBS capture source visibility if connected
  const el = nextElements.find((e) => e.id === payload.elementId);
  if (
    el &&
    (el.type === 'presentation_frame' || el.type === 'slideshow_frame') &&
    el.obsBinding?.sceneName &&
    el.obsBinding?.sourceName &&
    el.obsBinding.syncVisibility &&
    obsClient.getStatus().connected
  ) {
    obsClient
      .syncPresentationFrame({
        sceneName: el.obsBinding.sceneName,
        sourceName: el.obsBinding.sourceName,
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        cropLeft: el.obsBinding.cropLeft,
        cropRight: el.obsBinding.cropRight,
        cropTop: el.obsBinding.cropTop,
        cropBottom: el.obsBinding.cropBottom,
        visible: target === 'VISIBLE',
      })
      .catch((err) => { console.warn('[OBS sync-frame]', err instanceof Error ? err.message : String(err)); });
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'obs-graphics-studio-server',
    obsConnected: obsClient.getStatus().connected,
    connectedClients: io.engine.clientsCount,
  });
});

// Programs CRUD
app.get('/api/programs', (_req, res) => {
  res.json(db.listPrograms());
});

app.post('/api/programs', (req, res) => {
  try {
    const saved = db.saveProgram(req.body);
    res.json(saved);
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

app.put('/api/programs/:id', (req, res) => {
  try {
    const saved = db.saveProgram({ ...req.body, id: req.params.id });
    res.json(saved);
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

app.delete('/api/programs/:id', (req, res) => {
  db.deleteProgram(req.params.id);
  res.json({ ok: true });
});

// Templates CRUD
app.get('/api/templates', (_req, res) => {
  res.json(db.listTemplates());
});

app.post('/api/templates', (req, res) => {
  try {
    res.json(db.saveTemplate(req.body));
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

app.delete('/api/templates/:id', (req, res) => {
  db.deleteTemplate(req.params.id);
  res.json({ ok: true });
});

// Animation Presets CRUD
app.get('/api/animation-presets', (_req, res) => {
  res.json(db.listAnimationPresets());
});

app.post('/api/animation-presets', (req, res) => {
  try {
    res.json(db.saveAnimationPreset(req.body));
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

app.delete('/api/animation-presets/:id', (req, res) => {
  db.deleteAnimationPreset(req.params.id);
  res.json({ ok: true });
});

// Media Library CRUD
app.get('/api/media', (_req, res) => {
  res.json(db.listMedia());
});

app.post('/api/media/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No valid file uploaded' });
    return;
  }
  const category = (req.body.category ?? 'Uncategorized') as MediaAsset['category'];
  const tagsRaw = typeof req.body.tags === 'string' ? req.body.tags : '';
  const tags = tagsRaw
    .split(',')
    .map((t: string) => t.trim())
    .filter(Boolean);

  const asset: MediaAsset = {
    id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    url: `/uploads/${req.file.filename}`,
    category,
    tags,
    createdAt: new Date().toISOString(),
  };
  res.json(db.saveMedia(asset));
});

app.put('/api/media/:id', (req, res) => {
  const existing = db.getMedia(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Media asset not found' });
    return;
  }
  const updated: MediaAsset = {
    ...existing,
    originalName: req.body.originalName ?? existing.originalName,
    category: req.body.category ?? existing.category,
    tags: Array.isArray(req.body.tags) ? req.body.tags : existing.tags,
  };
  res.json(db.saveMedia(updated));
});

app.delete('/api/media/:id', (req, res) => {
  const existing = db.getMedia(req.params.id);
  if (existing) {
    const filePath = path.join(uploadsDir, path.basename(existing.filename));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    db.deleteMedia(req.params.id);
  }
  res.json({ ok: true });
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json(db.getSettings());
});

app.put('/api/settings', (req, res) => {
  const saved = db.saveSettings(req.body);
  if (saved.resolution) {
    programOutputState = { ...programOutputState, resolution: saved.resolution, updatedAt: Date.now() };
    broadcastSync({
      type: 'RESOLUTION_CHANGE',
      resolution: saved.resolution,
      state: programOutputState,
      timestamp: Date.now(),
    });
  }
  res.json(saved);
});

// Live output state inspection & REST trigger
app.get('/api/output/state', (_req, res) => {
  res.json(programOutputState);
});

app.post('/api/output/trigger', (req, res) => {
  applyLiveTrigger(req.body as LiveTriggerPayload);
  res.json({ ok: true, state: programOutputState });
});

// Backup / Restore
app.get('/api/backup/export', (_req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="obs-graphics-studio-backup.json"');
  res.json(db.exportBackup());
});

app.post('/api/backup/import', (req, res) => {
  try {
    db.importBackup(req.body);
    res.json({ ok: true, programs: db.listPrograms(), templates: db.listTemplates() });
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

// OBS WebSocket Control API (never exposes raw password)
const obsConnectSchema = z.object({
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  password: z.string().optional(),
  autoConnect: z.boolean().optional(),
  autoReconnect: z.boolean().optional(),
});

app.get('/api/obs/config', (_req, res) => {
  const cfg = db.getObsConfig();
  res.json({ ...cfg, password: '', hasPassword: Boolean(cfg.password) });
});

app.get('/api/obs/status', (_req, res) => {
  res.json(obsClient.getStatus());
});

app.post('/api/obs/connect', async (req, res) => {
  try {
    const parsed = obsConnectSchema.parse(req.body);
    const savedPrev = db.getObsConfig();
    const password =
      parsed.password && parsed.password.length > 0 ? parsed.password : savedPrev.password;
    const config = {
      host: parsed.host,
      port: parsed.port,
      password,
      autoConnect: parsed.autoConnect ?? savedPrev.autoConnect,
      autoReconnect: parsed.autoReconnect ?? savedPrev.autoReconnect,
    };
    db.saveObsConfig(config);
    const status = await obsClient.connect(config);
    res.json(status);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/disconnect', async (_req, res) => {
  const status = await obsClient.disconnect();
  res.json(status);
});

app.post('/api/obs/scene', async (req, res) => {
  try {
    await obsClient.setCurrentScene(String(req.body.sceneName));
    res.json({ ok: true, status: obsClient.getStatus() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/scene-items', async (req, res) => {
  try {
    const items = await obsClient.refreshSceneItems(String(req.body.sceneName));
    res.json(items);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/scene-item-visibility', async (req, res) => {
  try {
    await obsClient.setSceneItemVisible(
      String(req.body.sceneName),
      Number(req.body.sceneItemId),
      Boolean(req.body.visible)
    );
    res.json({ ok: true, status: obsClient.getStatus() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/obs/screenshot', async (req, res) => {
  try {
    const sourceName = String(req.query.sourceName ?? '').trim();
    if (!sourceName) {
      res.status(400).json({ error: 'sourceName is required' });
      return;
    }
    const width = Number(req.query.width ?? 960);
    const height = Number(req.query.height ?? 540);
    const imageData = await obsClient.getSourceScreenshot(sourceName, width, height);
    res.json({ ok: true, imageData });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/sync-frame', async (req, res) => {
  try {
    await obsClient.syncPresentationFrame(req.body);
    res.json({ ok: true, status: obsClient.getStatus() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/obs/browser-source', async (req, res) => {
  try {
    const { sceneName, sourceName, url, width, height } = req.body;
    await obsClient.createOrUpdateBrowserSource(
      String(sceneName),
      String(sourceName),
      String(url),
      Number(width || 1920),
      Number(height || 1080)
    );
    res.json({ ok: true, status: obsClient.getStatus() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Hymnal / Live Lyrics Integration (D:\liveStream\OBS_Hymnal)

app.post('/api/church/open-projector', (_req, res) => {
  const port = Number(process.env.PORT ?? 3000);
  const url = `http://127.0.0.1:${port}/church-output`;
  if (process.platform !== 'win32') {
    res.json({ ok: false, url, message: 'Direct projector launch is available on Windows.' });
    return;
  }
  // Try Microsoft Edge app mode first (preinstalled on Windows 10/11), then Chrome
  const candidates = [
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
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

app.get('/api/bible/state', (_req, res) => {
  res.json(bibleService.getState());
});

app.get('/api/bible/versions', (_req, res) => {
  res.json({ versions: bibleService.scanAvailableVersions() });
});

app.post('/api/bible/lookup', async (req, res) => {
  const { reference, version } = req.body as { reference?: string; version?: BibleVersionId };
  const state = await bibleService.lookup(reference ?? '', version);
  res.json(state);
});

app.post('/api/bible/control', (req, res) => {
  const { action, ...rest } = req.body as { action: string; [k: string]: unknown };
  const state = bibleService.control(action, rest);
  if (state.displayEnabled && hymnalService.getState().displayEnabled) {
    hymnalService.control('setDisplay', { enabled: false });
  }
  res.json(state);
});

app.get('/api/hymnal/state', (_req, res) => {
  res.json(hymnalService.getState());
});

app.get('/api/hymnal/files', (_req, res) => {
  res.json(hymnalService.listFiles());
});

app.get('/api/hymnal/browse-dirs', (req, res) => {
  const requested = typeof req.query.path === 'string' && req.query.path.trim()
    ? req.query.path.trim()
    : hymnalService.getState().folderPath;
  try {
    const resolved = path.resolve(requested);
    const parent = path.dirname(resolved);
    const entries = fs.existsSync(resolved)
      ? fs
          .readdirSync(resolved, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => ({ name: d.name, path: path.join(resolved, d.name) }))
          .sort((a, b) => a.name.localeCompare(b.name))
      : [];
    const txtCount = fs.existsSync(resolved)
      ? fs
          .readdirSync(resolved)
          .filter((n) => n.toLowerCase().endsWith('.txt') && n.toLowerCase() !== 'caption.txt')
          .length
      : 0;
    const roots =
      process.platform === 'win32'
        ? ['C:\\', 'D:\\', 'E:\\', 'F:\\', 'G:\\', 'H:\\'].filter((r) => fs.existsSync(r))
        : ['/'];
    res.json({ current: resolved, parent: parent !== resolved ? parent : null, dirs: entries, txtCount, roots });
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

app.post('/api/hymnal/browse-folder', (_req, res) => {
  if (process.platform !== 'win32') {
    res.status(501).json({ error: 'Native folder dialog is supported on Windows. Use the in-app folder browser.' });
    return;
  }
  const psScript = [
    'Add-Type -AssemblyName System.Windows.Forms',
    '$dlg = New-Object System.Windows.Forms.FolderBrowserDialog',
    '$dlg.Description = "Select folder containing hymnal lyrics (.txt files)"',
    '$dlg.ShowNewFolderButton = $false',
    `if (Test-Path '${hymnalService.getState().folderPath.replace(/'/g, "''")}') { $dlg.SelectedPath = '${hymnalService.getState().folderPath.replace(/'/g, "''")}' }`,
    '$top = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }',
    'if ($dlg.ShowDialog($top) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.SelectedPath }',
    '$top.Dispose()',
  ].join('; ');

  execFile(
    'powershell.exe',
    ['-NoProfile', '-STA', '-Command', psScript],
    { timeout: 120000 },
    (err, stdout) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      const selected = stdout.trim();
      if (!selected) {
        res.json({ cancelled: true });
        return;
      }
      const nextState = hymnalService.control('setConfig', { folderPath: selected });
      res.json({ cancelled: false, folderPath: selected, state: nextState, files: hymnalService.listFiles() });
    }
  );
});

app.post('/api/hymnal/control', (req, res) => {
  const { action, ...rest } = req.body ?? {};
  const nextState = hymnalService.control(String(action ?? ''), rest);
  res.json(nextState);
});

// Serve built frontend in production
const publicDir = path.resolve(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '127.0.0.1';

server.listen(PORT, HOST, () => {
  console.log(`OBS Graphics Studio Server listening on http://${HOST}:${PORT}`);
  console.log(`Transparent OBS Output URL: http://localhost:${PORT}/output`);
});
