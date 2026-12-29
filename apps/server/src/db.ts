import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database } from 'sql.js';
import {
  DEFAULT_PROGRAMS,
  DEFAULT_SETTINGS,
  STARTER_TEMPLATES,
  type AnimationPresetRecord,
  type GraphicTemplate,
  type MediaAsset,
  type ObsConnectionConfig,
  type Program,
  type StudioSettings,
} from '@ogs/shared';

export interface StudioBackup {
  version: number;
  exportedAt: string;
  programs: Program[];
  templates: GraphicTemplate[];
  media: MediaAsset[];
  settings: StudioSettings;
  animationPresets: AnimationPresetRecord[];
}

export class StudioDatabase {
  private db!: Database;
  private dbPath: string;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.dbPath = path.join(dataDir, 'obs-graphics-studio.sqlite');
  }

  async init(): Promise<void> {
    const SQL = await initSqlJs();
    if (fs.existsSync(this.dbPath)) {
      try {
        const buffer = fs.readFileSync(this.dbPath);
        this.db = new SQL.Database(buffer);
      } catch {
        // Backup corrupt DB and reinitialize cleanly
        const backupPath = `${this.dbPath}.corrupt-${Date.now()}`;
        fs.renameSync(this.dbPath, backupPath);
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }

    this.migrate();
    this.seedIfEmpty();
    this.persist();
  }

  private migrate(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `);

    const applied = this.queryRows<{ version: number }>('SELECT version FROM schema_migrations');
    const versions = new Set(applied.map((r) => r.version));

    if (!versions.has(1)) {
      this.db.run(`
        CREATE TABLE IF NOT EXISTS programs (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          data_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          data_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS media_assets (
          id TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          category TEXT NOT NULL,
          data_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS animation_presets (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          data_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS kv_store (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      this.db.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [
        1,
        new Date().toISOString(),
      ]);
    }
  }

  private seedIfEmpty(): void {
    const existingPrograms = this.queryRows<{ cnt: number }>('SELECT COUNT(*) as cnt FROM programs');
    if ((existingPrograms[0]?.cnt ?? 0) === 0) {
      for (const prog of DEFAULT_PROGRAMS) {
        this.saveProgram(prog, false);
      }
    }

    const existingTemplates = this.queryRows<{ cnt: number }>('SELECT COUNT(*) as cnt FROM templates');
    if ((existingTemplates[0]?.cnt ?? 0) === 0) {
      for (const tpl of STARTER_TEMPLATES) {
        this.saveTemplate(tpl, false);
      }
    }

    if (!this.getKv<StudioSettings>('settings')) {
      this.setKv('settings', DEFAULT_SETTINGS, false);
    }

    if (!this.getKv<ObsConnectionConfig>('obs_config')) {
      this.setKv(
        'obs_config',
        {
          host: '127.0.0.1',
          port: 4455,
          password: '',
          autoConnect: false,
          autoReconnect: true,
        },
        false
      );
    }
  }

  private persist(): void {
    const data = this.db.export();
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(data));
    fs.renameSync(tmpPath, this.dbPath);
  }

  private queryRows<T>(sql: string, params: Array<string | number | null> = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    stmt.free();
    return rows;
  }

  getKv<T>(key: string): T | null {
    const rows = this.queryRows<{ value_json: string }>(
      'SELECT value_json FROM kv_store WHERE key = ?',
      [key]
    );
    if (!rows[0]) return null;
    try {
      return JSON.parse(rows[0].value_json) as T;
    } catch {
      return null;
    }
  }

  setKv<T>(key: string, value: T, flush = true): void {
    this.db.run(
      'INSERT OR REPLACE INTO kv_store (key, value_json, updated_at) VALUES (?, ?, ?)',
      [key, JSON.stringify(value), new Date().toISOString()]
    );
    if (flush) this.persist();
  }

  listPrograms(): Program[] {
    const rows = this.queryRows<{ data_json: string }>(
      'SELECT data_json FROM programs ORDER BY rowid ASC'
    );
    return rows.map((r) => JSON.parse(r.data_json) as Program);
  }

  saveProgram(program: Program, flush = true): Program {
    const updated: Program = { ...program, updatedAt: new Date().toISOString() };
    this.db.run(
      'INSERT OR REPLACE INTO programs (id, name, category, data_json, updated_at) VALUES (?, ?, ?, ?, ?)',
      [updated.id, updated.name, updated.category, JSON.stringify(updated), updated.updatedAt]
    );
    if (flush) this.persist();
    return updated;
  }

  deleteProgram(id: string): boolean {
    this.db.run('DELETE FROM programs WHERE id = ?', [id]);
    this.persist();
    return true;
  }

  listTemplates(): GraphicTemplate[] {
    const rows = this.queryRows<{ data_json: string }>(
      'SELECT data_json FROM templates ORDER BY updated_at DESC'
    );
    return rows.map((r) => JSON.parse(r.data_json) as GraphicTemplate);
  }

  saveTemplate(template: GraphicTemplate, flush = true): GraphicTemplate {
    const updated: GraphicTemplate = { ...template, updatedAt: new Date().toISOString() };
    this.db.run(
      'INSERT OR REPLACE INTO templates (id, name, category, data_json, updated_at) VALUES (?, ?, ?, ?, ?)',
      [updated.id, updated.name, updated.category, JSON.stringify(updated), updated.updatedAt]
    );
    if (flush) this.persist();
    return updated;
  }

  deleteTemplate(id: string): void {
    this.db.run('DELETE FROM templates WHERE id = ?', [id]);
    this.persist();
  }

  listMedia(): MediaAsset[] {
    const rows = this.queryRows<{ data_json: string }>(
      'SELECT data_json FROM media_assets ORDER BY created_at DESC'
    );
    return rows.map((r) => JSON.parse(r.data_json) as MediaAsset);
  }

  saveMedia(asset: MediaAsset): MediaAsset {
    this.db.run(
      'INSERT OR REPLACE INTO media_assets (id, filename, category, data_json, created_at) VALUES (?, ?, ?, ?, ?)',
      [asset.id, asset.filename, asset.category, JSON.stringify(asset), asset.createdAt]
    );
    this.persist();
    return asset;
  }

  getMedia(id: string): MediaAsset | null {
    const rows = this.queryRows<{ data_json: string }>(
      'SELECT data_json FROM media_assets WHERE id = ?',
      [id]
    );
    return rows[0] ? (JSON.parse(rows[0].data_json) as MediaAsset) : null;
  }

  deleteMedia(id: string): void {
    this.db.run('DELETE FROM media_assets WHERE id = ?', [id]);
    this.persist();
  }

  listAnimationPresets(): AnimationPresetRecord[] {
    const rows = this.queryRows<{ data_json: string }>(
      'SELECT data_json FROM animation_presets ORDER BY created_at DESC'
    );
    return rows.map((r) => JSON.parse(r.data_json) as AnimationPresetRecord);
  }

  saveAnimationPreset(preset: AnimationPresetRecord): AnimationPresetRecord {
    this.db.run(
      'INSERT OR REPLACE INTO animation_presets (id, name, data_json, created_at) VALUES (?, ?, ?, ?)',
      [preset.id, preset.name, JSON.stringify(preset), preset.createdAt]
    );
    this.persist();
    return preset;
  }

  deleteAnimationPreset(id: string): void {
    this.db.run('DELETE FROM animation_presets WHERE id = ?', [id]);
    this.persist();
  }

  getSettings(): StudioSettings {
    return this.getKv<StudioSettings>('settings') ?? DEFAULT_SETTINGS;
  }

  saveSettings(settings: StudioSettings): StudioSettings {
    this.setKv('settings', settings);
    return settings;
  }

  getObsConfig(): ObsConnectionConfig {
    return (
      this.getKv<ObsConnectionConfig>('obs_config') ?? {
        host: '127.0.0.1',
        port: 4455,
        password: '',
        autoConnect: false,
        autoReconnect: true,
      }
    );
  }

  saveObsConfig(config: ObsConnectionConfig): ObsConnectionConfig {
    this.setKv('obs_config', config);
    return config;
  }

  exportBackup(): StudioBackup {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      programs: this.listPrograms(),
      templates: this.listTemplates(),
      media: this.listMedia(),
      settings: this.getSettings(),
      animationPresets: this.listAnimationPresets(),
    };
  }

  importBackup(backup: StudioBackup): void {
    if (Array.isArray(backup.programs)) {
      for (const p of backup.programs) this.saveProgram(p, false);
    }
    if (Array.isArray(backup.templates)) {
      for (const t of backup.templates) this.saveTemplate(t, false);
    }
    if (Array.isArray(backup.animationPresets)) {
      for (const a of backup.animationPresets) {
        this.db.run(
          'INSERT OR REPLACE INTO animation_presets (id, name, data_json, created_at) VALUES (?, ?, ?, ?)',
          [a.id, a.name, JSON.stringify(a), a.createdAt]
        );
      }
    }
    if (backup.settings) {
      this.setKv('settings', backup.settings, false);
    }
    this.persist();
  }
}
