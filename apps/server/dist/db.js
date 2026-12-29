import fs from 'node:fs';
import path from 'node:path';
import initSqlJs from 'sql.js';
import { DEFAULT_PROGRAMS, DEFAULT_SETTINGS, STARTER_TEMPLATES, } from '@ogs/shared';
export class StudioDatabase {
    db;
    dbPath;
    constructor(dataDir) {
        fs.mkdirSync(dataDir, { recursive: true });
        this.dbPath = path.join(dataDir, 'obs-graphics-studio.sqlite');
    }
    async init() {
        const SQL = await initSqlJs();
        if (fs.existsSync(this.dbPath)) {
            try {
                const buffer = fs.readFileSync(this.dbPath);
                this.db = new SQL.Database(buffer);
            }
            catch {
                // Backup corrupt DB and reinitialize cleanly
                const backupPath = `${this.dbPath}.corrupt-${Date.now()}`;
                fs.renameSync(this.dbPath, backupPath);
                this.db = new SQL.Database();
            }
        }
        else {
            this.db = new SQL.Database();
        }
        this.migrate();
        this.seedIfEmpty();
        this.persist();
    }
    migrate() {
        this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `);
        const applied = this.queryRows('SELECT version FROM schema_migrations');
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
    seedIfEmpty() {
        const existingPrograms = this.queryRows('SELECT COUNT(*) as cnt FROM programs');
        if ((existingPrograms[0]?.cnt ?? 0) === 0) {
            for (const prog of DEFAULT_PROGRAMS) {
                this.saveProgram(prog, false);
            }
        }
        const existingTemplates = this.queryRows('SELECT COUNT(*) as cnt FROM templates');
        if ((existingTemplates[0]?.cnt ?? 0) === 0) {
            for (const tpl of STARTER_TEMPLATES) {
                this.saveTemplate(tpl, false);
            }
        }
        if (!this.getKv('settings')) {
            this.setKv('settings', DEFAULT_SETTINGS, false);
        }
        if (!this.getKv('obs_config')) {
            this.setKv('obs_config', {
                host: '127.0.0.1',
                port: 4455,
                password: '',
                autoConnect: false,
                autoReconnect: true,
            }, false);
        }
    }
    persist() {
        const data = this.db.export();
        const tmpPath = `${this.dbPath}.tmp`;
        fs.writeFileSync(tmpPath, Buffer.from(data));
        fs.renameSync(tmpPath, this.dbPath);
    }
    queryRows(sql, params = []) {
        const stmt = this.db.prepare(sql);
        stmt.bind(params);
        const rows = [];
        while (stmt.step()) {
            rows.push(stmt.getAsObject());
        }
        stmt.free();
        return rows;
    }
    getKv(key) {
        const rows = this.queryRows('SELECT value_json FROM kv_store WHERE key = ?', [key]);
        if (!rows[0])
            return null;
        try {
            return JSON.parse(rows[0].value_json);
        }
        catch {
            return null;
        }
    }
    setKv(key, value, flush = true) {
        this.db.run('INSERT OR REPLACE INTO kv_store (key, value_json, updated_at) VALUES (?, ?, ?)', [key, JSON.stringify(value), new Date().toISOString()]);
        if (flush)
            this.persist();
    }
    listPrograms() {
        const rows = this.queryRows('SELECT data_json FROM programs ORDER BY rowid ASC');
        return rows.map((r) => JSON.parse(r.data_json));
    }
    saveProgram(program, flush = true) {
        const updated = { ...program, updatedAt: new Date().toISOString() };
        this.db.run('INSERT OR REPLACE INTO programs (id, name, category, data_json, updated_at) VALUES (?, ?, ?, ?, ?)', [updated.id, updated.name, updated.category, JSON.stringify(updated), updated.updatedAt]);
        if (flush)
            this.persist();
        return updated;
    }
    deleteProgram(id) {
        this.db.run('DELETE FROM programs WHERE id = ?', [id]);
        this.persist();
        return true;
    }
    listTemplates() {
        const rows = this.queryRows('SELECT data_json FROM templates ORDER BY updated_at DESC');
        return rows.map((r) => JSON.parse(r.data_json));
    }
    saveTemplate(template, flush = true) {
        const updated = { ...template, updatedAt: new Date().toISOString() };
        this.db.run('INSERT OR REPLACE INTO templates (id, name, category, data_json, updated_at) VALUES (?, ?, ?, ?, ?)', [updated.id, updated.name, updated.category, JSON.stringify(updated), updated.updatedAt]);
        if (flush)
            this.persist();
        return updated;
    }
    deleteTemplate(id) {
        this.db.run('DELETE FROM templates WHERE id = ?', [id]);
        this.persist();
    }
    listMedia() {
        const rows = this.queryRows('SELECT data_json FROM media_assets ORDER BY created_at DESC');
        return rows.map((r) => JSON.parse(r.data_json));
    }
    saveMedia(asset) {
        this.db.run('INSERT OR REPLACE INTO media_assets (id, filename, category, data_json, created_at) VALUES (?, ?, ?, ?, ?)', [asset.id, asset.filename, asset.category, JSON.stringify(asset), asset.createdAt]);
        this.persist();
        return asset;
    }
    getMedia(id) {
        const rows = this.queryRows('SELECT data_json FROM media_assets WHERE id = ?', [id]);
        return rows[0] ? JSON.parse(rows[0].data_json) : null;
    }
    deleteMedia(id) {
        this.db.run('DELETE FROM media_assets WHERE id = ?', [id]);
        this.persist();
    }
    listAnimationPresets() {
        const rows = this.queryRows('SELECT data_json FROM animation_presets ORDER BY created_at DESC');
        return rows.map((r) => JSON.parse(r.data_json));
    }
    saveAnimationPreset(preset) {
        this.db.run('INSERT OR REPLACE INTO animation_presets (id, name, data_json, created_at) VALUES (?, ?, ?, ?)', [preset.id, preset.name, JSON.stringify(preset), preset.createdAt]);
        this.persist();
        return preset;
    }
    deleteAnimationPreset(id) {
        this.db.run('DELETE FROM animation_presets WHERE id = ?', [id]);
        this.persist();
    }
    getSettings() {
        return this.getKv('settings') ?? DEFAULT_SETTINGS;
    }
    saveSettings(settings) {
        this.setKv('settings', settings);
        return settings;
    }
    getObsConfig() {
        return (this.getKv('obs_config') ?? {
            host: '127.0.0.1',
            port: 4455,
            password: '',
            autoConnect: false,
            autoReconnect: true,
        });
    }
    saveObsConfig(config) {
        this.setKv('obs_config', config);
        return config;
    }
    exportBackup() {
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
    importBackup(backup) {
        if (Array.isArray(backup.programs)) {
            for (const p of backup.programs)
                this.saveProgram(p, false);
        }
        if (Array.isArray(backup.templates)) {
            for (const t of backup.templates)
                this.saveTemplate(t, false);
        }
        if (Array.isArray(backup.animationPresets)) {
            for (const a of backup.animationPresets) {
                this.db.run('INSERT OR REPLACE INTO animation_presets (id, name, data_json, created_at) VALUES (?, ?, ?, ?)', [a.id, a.name, JSON.stringify(a), a.createdAt]);
            }
        }
        if (backup.settings) {
            this.setKv('settings', backup.settings, false);
        }
        this.persist();
    }
}
//# sourceMappingURL=db.js.map