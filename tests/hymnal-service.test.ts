import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HymnalService, parseHymnFilename, parseHymnLines } from '../apps/server/src/hymnal-service.js';

describe('OBS_Hymnal Integration', () => {
  it('parses hymn number and title from filenames', () => {
    expect(parseHymnFilename('103 Jesus Is Coming Again.txt')).toEqual({
      filename: '103 Jesus Is Coming Again.txt',
      number: '103',
      title: 'Jesus Is Coming Again',
    });
    expect(parseHymnFilename('Shine Jesus Shine.txt')).toEqual({
      filename: 'Shine Jesus Shine.txt',
      title: 'Shine Jesus Shine',
    });
  });

  it('filters metadata lines matching Hymnal.py rules', () => {
    const raw = [
      '# header comment',
      '1',
      'Amazing grace, how sweet the sound',
      '---',
      'Chorus',
      'That saved a wretch like me',
      'Tagalog',
      'I once was lost, but now am found',
    ].join('\n');

    expect(parseHymnLines(raw, true)).toEqual([
      'Amazing grace, how sweet the sound',
      'That saved a wretch like me',
      'I once was lost, but now am found',
    ]);
  });

  it('syncs lyrics to legacy caption.txt and respects power_state.json', () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ogs-hymnal-'));
    const hymnsDir = path.join(rootDir, 'test');
    fs.mkdirSync(hymnsDir, { recursive: true });
    fs.writeFileSync(
      path.join(hymnsDir, '1 Test Hymn.txt'),
      'Line one of praise\nLine two of joy\nLine three of peace\n',
      'utf-8'
    );

    try {
      const states: string[] = [];
      const svc = new HymnalService((s) => states.push(s.activeText), {
        rootPath: rootDir,
        folderPath: hymnsDir,
        linesToDisplay: 2,
        powerEnabled: true,
      });

      expect(svc.listFiles().length).toBe(1);
      svc.control('selectHymn', { filename: '1 Test Hymn.txt' });
      svc.control('setDisplay', { enabled: true });

      expect(svc.getState().activeText).toBe('Line one of praise\nLine two of joy');
      expect(fs.readFileSync(path.join(rootDir, 'caption.txt'), 'utf-8')).toBe(
        'Line one of praise\nLine two of joy'
      );

      svc.control('next');
      expect(svc.getState().activeText).toBe('Line three of peace');

      svc.control('setPower', { enabled: false });
      expect(svc.getState().activeText).toBe('');
      expect(fs.existsSync(path.join(rootDir, 'caption.txt'))).toBe(false);
      expect(JSON.parse(fs.readFileSync(path.join(rootDir, 'power_state.json'), 'utf-8'))).toEqual({
        enabled: false,
      });
    } finally {
      fs.rmSync(rootDir, { recursive: true, force: true });
    }
  });
});
