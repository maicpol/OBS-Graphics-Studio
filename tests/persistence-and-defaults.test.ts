import { describe, expect, it } from 'vitest';
import { DEFAULT_PROGRAMS, LOWER_THIRD_TEMPLATES, STARTER_TEMPLATES } from '@ogs/shared';
import { StudioDatabase } from '../apps/server/src/db.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

describe('Program Presets & Templates', () => {
  it('includes all 9 required default church programs', () => {
    const names = DEFAULT_PROGRAMS.map((p) => p.name);
    expect(names).toContain('Sabbath School Program');
    expect(names).toContain('Divine Worship');
    expect(names).toContain('AY Program');
    expect(names).toContain('Vesper Worship');
    expect(names).toContain('Midweek Worship');
    expect(names).toContain('Funeral Ceremony');
    expect(names).toContain('Wedding Ceremony');
    expect(names).toContain('Baptism');
    expect(names).toContain('Special Programs');
  });

  it('includes all 8 Divine Worship layouts', () => {
    const divine = DEFAULT_PROGRAMS.find((p) => p.name === 'Divine Worship');
    expect(divine).toBeDefined();
    const layoutNames = divine!.layouts.map((l) => l.name);
    expect(layoutNames).toEqual([
      'Opening',
      'Praise and Worship',
      'Prayer',
      'Scripture Reading',
      'Sermon',
      'Offering',
      'Announcements',
      'Closing',
    ]);
  });

  it('includes all 10 editable Lower Third templates', () => {
    expect(LOWER_THIRD_TEMPLATES.length).toBeGreaterThanOrEqual(13);
    expect(STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(13);
  });
});

describe('SQLite Persistence & Backup/Restore', () => {
  it('initializes, persists programs, exports backup, and restores cleanly', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-db-test-'));
    try {
      const db = new StudioDatabase(tmpDir);
      await db.init();

      expect(db.listPrograms().length).toBe(9);
      expect(db.listTemplates().length).toBeGreaterThanOrEqual(13);

      const customProg = {
        ...DEFAULT_PROGRAMS[0],
        id: 'prog-custom-test',
        name: 'Custom Harvest Service',
      };
      db.saveProgram(customProg);

      // Reopen from disk to verify real SQLite persistence
      const dbReloaded = new StudioDatabase(tmpDir);
      await dbReloaded.init();
      const loaded = dbReloaded.listPrograms().find((p) => p.id === 'prog-custom-test');
      expect(loaded?.name).toBe('Custom Harvest Service');

      const backup = dbReloaded.exportBackup();
      expect(backup.programs.length).toBe(10);

      dbReloaded.deleteProgram('prog-custom-test');
      expect(dbReloaded.listPrograms().length).toBe(9);

      dbReloaded.importBackup(backup);
      expect(dbReloaded.listPrograms().length).toBe(10);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
