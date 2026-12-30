import { describe, expect, it } from 'vitest';
import { BibleService } from '../apps/server/src/bible-service.js';
import { parseHymnFilename } from '../apps/server/src/hymnal-service.js';

describe('BibleService & Hiligaynon Counterparts', () => {
  it('maps known English hymn titles to Hiligaynon counterparts', () => {
    expect(parseHymnFilename('289 Blessed Assurance, Jesus Is Mine.txt').hiligaynonTitle).toBe(
      'Bulahan nga Pagsalig'
    );
    expect(parseHymnFilename('159 Wonderful Words of Life.txt').hiligaynonTitle).toBe(
      'Polong sang Kabuhi'
    );
    expect(parseHymnFilename('373 Savior, Like a Shepherd.txt').hiligaynonTitle).toBe(
      'Hesus, Bantay ka sa amon'
    );
  });

  it('provides offline starter verses in KJV, ASV, WEB, and Hiligaynon', async () => {
    const svc = new BibleService(() => {});
    const kjv = await svc.lookup('John 3:16', 'KJV');
    expect(kjv.verses.length).toBeGreaterThanOrEqual(1);
    expect(kjv.verses[kjv.currentVerseIndex].text).toContain('only begotten Son');

    const hil = await svc.lookup('Juan 3:16', 'HLGN');
    expect(hil.verses.length).toBe(1);
    expect(hil.verses[0].text).toContain('Kay ang Dios naghigugma');

    svc.control('show');
    expect(svc.getState().displayEnabled).toBe(true);
    expect(svc.getState().activeReference).toBe('Juan 3:16 (HLGN)');

    svc.control('hide');
    expect(svc.getState().displayEnabled).toBe(false);
    expect(svc.getState().activeText).toBe('');
  });

  it('flags NKJV and NIV as needing a local JSON file when none exists', () => {
    const svc = new BibleService(() => {}, { folderPath: '/nonexistent-bible-dir' });
    const versions = svc.scanAvailableVersions();
    expect(versions.find((v) => v.id === 'NKJV')?.mode).toBe('local_file_needed');
    expect(versions.find((v) => v.id === 'NIV')?.mode).toBe('local_file_needed');
    expect(versions.find((v) => v.id === 'HLGN')?.mode).toBe('offline');
  });

  it('supports multiple versesToDisplay and tracks history', async () => {
    const svc = new BibleService(() => {});
    await svc.lookup('Psalm 23', 'KJV');
    // At least 1 verse loaded (online full chapter or starter verses)
    expect(svc.getState().verses.length).toBeGreaterThanOrEqual(1);
    expect(svc.getState().history.length).toBe(1);

    svc.control('setVersesToDisplay', { count: 2 });
    svc.control('setVerse', { index: 0 });
    expect(svc.getState().versesToDisplay).toBe(2);
    if (svc.getState().verses.length >= 2) {
      expect(svc.getState().activeReference).toMatch(/Psalms? 23:1-2 \(KJV\)/);
    }
  });

  it('allows freely selecting arbitrary non-contiguous verses simultaneously', async () => {
    const svc = new BibleService(() => {});
    await svc.lookup('Psalm 23', 'KJV');
    if (svc.getState().verses.length >= 4) {
      svc.control('toggleVerseSelect', { index: 0 });
      svc.control('toggleVerseSelect', { index: 2 });
      svc.control('toggleVerseSelect', { index: 3 });
      expect(svc.getState().selectedIndices).toEqual([0, 2, 3]);
      expect(svc.getState().activeReference).toMatch(/Psalms? 23:1, 3-4 \(KJV\)/);
      svc.control('toggleVerseSelect', { index: 2 });
      expect(svc.getState().selectedIndices).toEqual([0, 3]);
      expect(svc.getState().activeReference).toMatch(/Psalms? 23:1, 4 \(KJV\)/);
      svc.control('clearSelection');
      expect(svc.getState().selectedIndices).toEqual([]);
    }
  });
});
