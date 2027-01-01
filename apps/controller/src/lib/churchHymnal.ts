import type { HymnalState } from '@ogs/shared';

export type ChurchHymnalDisplayMode = 'sync' | 'lines' | 'stanza';

export interface ChurchHymnalStyleOpts {
  hymnalDisplayMode?: ChurchHymnalDisplayMode;
  hymnalLinesCount?: number;
}

/**
 * Computes the lyrics text shown on Church View (/church-output and Church Editor)
 * independently from the Livestream line count.
 * - 'sync': exact same lines as Livestream
 * - 'lines': custom number of lines (1-10) starting from currentLine
 * - 'stanza': whole stanza containing currentLine (blank-line delimited if present,
 *             otherwise aligned 4-line stanza block)
 */
export function getChurchHymnalText(
  hymnal: HymnalState | null | undefined,
  style: ChurchHymnalStyleOpts | null | undefined
): string {
  if (!hymnal) return '';
  const mode: ChurchHymnalDisplayMode = style?.hymnalDisplayMode ?? 'sync';
  const lines = Array.isArray(hymnal.lines) ? hymnal.lines : [];
  if (mode === 'sync' || lines.length === 0) {
    return hymnal.activeText ?? '';
  }

  const total = lines.length;
  const current = Math.max(0, Math.min(total - 1, hymnal.currentLine ?? 0));

  if (mode === 'lines') {
    const count = Math.max(1, Math.min(10, Number(style?.hymnalLinesCount ?? 4)));
    return lines.slice(current, current + count).filter((l) => l.trim().length > 0).join('\n');
  }

  // mode === 'stanza'
  const hasSeparators = lines.some((l) => l.trim().length === 0);
  if (hasSeparators) {
    let start = current;
    while (start > 0 && lines[start - 1].trim().length > 0) start--;
    let end = current;
    while (end < total - 1 && lines[end + 1].trim().length > 0) end++;
    return lines.slice(start, end + 1).filter((l) => l.trim().length > 0).join('\n');
  }

  // Fallback for parsed flat lyric arrays: aligned 4-line stanza block
  const blockSize = 4;
  const start = Math.floor(current / blockSize) * blockSize;
  return lines.slice(start, start + blockSize).join('\n');
}
