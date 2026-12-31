import React, { useEffect, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Copy, Eye, EyeOff, FolderOpen, Search } from 'lucide-react';
import { BROADCAST_FONTS } from '../../lib/fonts';
import { getStudioSocket } from '../../lib/socket';

interface BibleVersionInfo {
  id: string;
  label: string;
  language: 'en' | 'hil';
  license: 'public_domain' | 'open_license' | 'copyrighted';
  mode: 'offline' | 'online' | 'local_file_needed';
  localFile?: string;
  note: string;
}

interface BibleVerse {
  reference: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

interface BibleState {
  folderPath: string;
  version: string;
  reference: string;
  verses: BibleVerse[];
  currentVerseIndex: number;
  selectedIndices?: number[];
  versesToDisplay?: number;
  history?: Array<{ reference: string; version: string; timestamp: number }>;
  displayEnabled: boolean;
  activeText: string;
  activeReference: string;
  style: {
    fontSize: number;
    fontWeight: number;
    fontStyle?: 'normal' | 'italic';
    textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
    letterSpacing?: number;
    lineHeight?: number;
    textColor: string;
    accentColor: string;
    outlineColor: string;
    outlineWidth: number;
    showBackground?: boolean;
    backgroundFillType?: 'solid' | 'gradient';
    backgroundColor?: string;
    backgroundGradientEnd?: string;
    backgroundGradientAngle?: number;
    backgroundOpacity?: number;
    backgroundFeather?: number;
    showQuotes?: boolean;
    referenceAlign?: 'left' | 'center' | 'right';
    autoSize?: boolean;
    minHeight?: number;
    backgroundRadius?: number;
    backgroundPaddingX?: number;
    backgroundPaddingY?: number;
    backgroundBorderColor?: string;
    backgroundBorderWidth?: number;
    showAccentBar?: boolean;
    align?: 'left' | 'center' | 'right';
    horizontalOffset?: number;
    bottomOffset: number;
    boxWidth: number;
    showReference: boolean;
    showVersionBadge: boolean;
    autoDodgeLowerThirds: boolean;
    dodgeOffsetY: number;
    separateOutputOnly?: boolean;
    fontFamily: string;
  };
  availableVersions: BibleVersionInfo[];
  lastError?: string;
}


const BIBLE_BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
  'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
  'Nehemiah', 'Esther', 'Job', 'Psalm', 'Proverbs',
  'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations',
  'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk',
  'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts',
  'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
  '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews',
  'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John',
  'Jude', 'Revelation',
];

const HIL_BOOKS = [
  'Genesis', 'Exodo', 'Salmo', 'Hulubaton', 'Isaias', 'Jeremias', 'Daniel',
  'Mateo', 'Marcos', 'Lucas', 'Juan', 'Binuhatan', 'Roma',
  '1 Corinto', '2 Corinto', 'Efeso', 'Filipos', 'Colosas',
  'Hebreo', 'Santiago', '1 Pedro', '1 Juan', 'Bugna',
];

const POPULAR_REFS = [
  'John 3:16', 'John 14:6', 'Psalm 23', 'Psalm 23:1', 'Psalm 91:1',
  'Exodus 20:8', 'Exodus 20:8-11', 'Romans 8:28', 'Romans 6:23',
  'Philippians 4:13', 'Jeremiah 29:11', 'Isaiah 41:10', 'Proverbs 3:5',
  'Matthew 11:28', 'Matthew 28:19', '1 Corinthians 13:4', 'Revelation 22:12',
  'Juan 3:16', 'Juan 14:6', 'Salmo 23:1', 'Exodo 20:8', 'Mateo 11:28', 'Roma 6:23',
];

const QUICK_REFS = ['John 3:16', 'Psalm 23', 'Exodus 20:8', 'Romans 8:28', 'Philippians 4:13', 'John 14:6', 'Matthew 11:28'];

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#000000').replace('#', '');
  if (clean.length !== 6) return `rgba(0, 0, 0, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const BiblePanel: React.FC = () => {
  const [state, setState] = useState<BibleState | null>(null);
  const [refInput, setRefInput] = useState('John 3:16');
  const [folderDraft, setFolderDraft] = useState('D:\\liveStream\\OBS_Bibles');
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedChurchUrl, setCopiedChurchUrl] = useState(false);
  const [churchStyle, setChurchStyle] = useState<any>(null);
  const [showChurchCfg, setShowChurchCfg] = useState(false);
  const previewBoxRef = React.useRef<HTMLDivElement | null>(null);
  const [dragInfo, setDragInfo] = useState<{
    mode: 'move' | 'resize-w';
    startX: number;
    startY: number;
    origOffsetX: number;
    origBottom: number;
    origWidth: number;
  } | null>(null);
  const [draftOffset, setDraftOffset] = useState<{ x: number; bottom: number; width: number } | null>(null);

  useEffect(() => {
    const socket = getStudioSocket();
    const onSync = (next: BibleState) => setState(next);
    const onChurch = (cs: any) => setChurchStyle(cs);
    socket.on('bible:sync', onSync);
    socket.on('church:sync', onChurch);

    fetch('/api/church/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setChurchStyle(d)).catch(() => {});

    fetch('/api/bible/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setState(data as BibleState);
          setRefInput((data as BibleState).reference || 'John 3:16');
          setFolderDraft((data as BibleState).folderPath || 'D:\\liveStream\\OBS_Bibles');
        }
      })
      .catch(() => {});

    return () => {
      socket.off('bible:sync', onSync);
      socket.off('church:sync', onChurch);
    };
  }, []);

  useEffect(() => {
    if (!dragInfo) return;
    const onMove = (e: PointerEvent) => {
      const box = previewBoxRef.current;
      if (!box) return;
      const scale = 1920 / Math.max(1, box.getBoundingClientRect().width);
      const dx = (e.clientX - dragInfo.startX) * scale;
      const dy = (e.clientY - dragInfo.startY) * scale;
      if (dragInfo.mode === 'move') {
        const nextX = Math.max(-700, Math.min(700, Math.round(dragInfo.origOffsetX + dx)));
        const nextBottom = Math.max(20, Math.min(850, Math.round(dragInfo.origBottom - dy)));
        setDraftOffset({ x: nextX, bottom: nextBottom, width: dragInfo.origWidth });
      } else {
        const nextW = Math.max(260, Math.min(1880, Math.round(dragInfo.origWidth + dx)));
        setDraftOffset({ x: dragInfo.origOffsetX, bottom: dragInfo.origBottom, width: nextW });
      }
    };
    const onUp = () => {
      setDraftOffset((cur) => {
        if (cur) {
          sendControl('setStyle', {
            style: {
              horizontalOffset: cur.x,
              bottomOffset: cur.bottom,
              boxWidth: cur.width,
            },
          });
        }
        return null;
      });
      setDragInfo(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragInfo]);

  const sendControl = (action: string, payload: Record<string, unknown> = {}) => {
    getStudioSocket().emit('bible:control', { action, ...payload });
  };

  const suggestions = React.useMemo(() => {
    const q = refInput.trim().toLowerCase();
    const bookPool = state?.version === 'HLGN' ? [...HIL_BOOKS, ...BIBLE_BOOKS] : BIBLE_BOOKS;
    const seen = new Set<string>();
    const out: string[] = [];
    const push = (val: string) => {
      const k = val.toLowerCase();
      if (!seen.has(k) && out.length < 8) {
        seen.add(k);
        out.push(val);
      }
    };
    if (!q) {
      for (const r of POPULAR_REFS.slice(0, 6)) push(r);
      return out;
    }
    // 1. Loaded verses matching reference or text
    for (const v of state?.verses ?? []) {
      if (v.reference.toLowerCase().includes(q) || v.text.toLowerCase().includes(q)) {
        push(v.reference);
      }
    }
    // 2. Popular references matching query
    for (const r of POPULAR_REFS) {
      if (r.toLowerCase().includes(q)) push(r);
    }
    // 3. Matching Bible book names (prefix first, then substring)
    for (const b of bookPool) {
      if (b.toLowerCase().startsWith(q)) push(b);
    }
    for (const b of bookPool) {
      if (!b.toLowerCase().startsWith(q) && b.toLowerCase().includes(q)) push(b);
    }
    return out;
  }, [refInput, state?.version, state?.verses]);

  const handleLookup = async (overrideRef?: string, overrideVersion?: string) => {
    const reference = (overrideRef ?? refInput).trim();
    if (!reference) return;
    setLoading(true);
    try {
      const res = await fetch('/api/bible/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference,
          version: overrideVersion ?? state?.version ?? 'KJV',
        }),
      });
      if (res.ok) {
        const next = (await res.json()) as BibleState;
        setState(next);
        setRefInput(reference);
        setShowSuggestions(false);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!state) {
    return (
      <div className="h-full flex items-center justify-center text-slate-400 text-xs">
        Loading Bible module…
      </div>
    );
  }

  const activeVersion = state.availableVersions.find((v) => v.id === state.version);

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden text-xs">
      {/* Column 1: Versions & Lookup */}
      <div className="lg:col-span-4 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <BookOpen className="w-4 h-4 text-amber-400" />
          Bible Verses &amp; Versions
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Translation Version
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {state.availableVersions.map((v) => {
              const selected = state.version === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    const activeRef = state.verses[state.currentVerseIndex]?.reference || state.reference || refInput || 'John 3:16';
                    sendControl('setVersion', { version: v.id });
                    handleLookup(activeRef, v.id);
                  }}
                  className={`py-1.5 px-2 rounded border text-left transition-colors ${
                    selected
                      ? 'bg-amber-600/90 border-amber-400 text-white'
                      : 'bg-[#161e2e] border-[#283652] text-slate-300 hover:bg-[#1e293d]'
                  }`}
                >
                  <div className="font-bold text-[11px]">{v.id === 'HLGN' ? 'Hiligaynon' : v.id}</div>
                  <div className="text-[9px] opacity-80">
                    {v.mode === 'offline' ? 'Offline' : v.mode === 'online' ? 'Online/API' : 'Add JSON'}
                  </div>
                </button>
              );
            })}
          </div>
          {activeVersion && (
            <div className="text-[10px] text-slate-400 bg-[#0d1320] border border-[#1f2b42] rounded p-2">
              {activeVersion.note}
            </div>
          )}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Search Reference or Keyword
          </label>
          <div className="relative flex gap-1.5">
            <input
              value={refInput}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 140)}
              onChange={(e) => {
                setRefInput(e.target.value);
                setShowSuggestions(true);
                setHighlightIdx(0);
              }}
              onKeyDown={(e) => {
                if (showSuggestions && suggestions.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setHighlightIdx((i) => (i + 1) % suggestions.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setHighlightIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
                    return;
                  }
                  if (e.key === 'Escape') {
                    setShowSuggestions(false);
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const picked = suggestions[highlightIdx] ?? refInput;
                    setRefInput(picked);
                    setShowSuggestions(false);
                    handleLookup(picked);
                    return;
                  }
                }
                if (e.key === 'Enter') handleLookup();
              }}
              placeholder="e.g. John 3:16 or Psalm 23"
              className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-white text-[11px]"
              autoComplete="off"
            />
            <button
              type="button"
              onClick={() => {
                setShowSuggestions(false);
                handleLookup();
              }}
              disabled={loading}
              className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold flex items-center gap-1"
            >
              <Search className="w-3.5 h-3.5" />
              {loading ? '…' : 'Go'}
            </button>
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-14 top-full mt-1 z-50 bg-[#0d1320] border border-[#283652] rounded-lg shadow-2xl overflow-hidden max-h-56 overflow-y-auto">
                {suggestions.map((sug, idx) => (
                  <button
                    key={sug}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setRefInput(sug);
                      setShowSuggestions(false);
                      handleLookup(sug);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 text-[11px] flex items-center gap-2 transition-colors ${
                      idx === highlightIdx
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-200 hover:bg-[#1e293d]'
                    }`}
                  >
                    <Search className="w-3 h-3 opacity-60 shrink-0" />
                    <span className="truncate">{sug}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {state.lastError && (
            <div className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-700/50 rounded p-2">
              {state.lastError}
            </div>
          )}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Verses History ({state.history?.length ?? 0})
          </div>
          {!state.history || state.history.length === 0 ? (
            <div className="text-[10px] text-slate-500">No verses shown yet.</div>
          ) : (
            <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
              {state.history.map((h, i) => (
                <button
                  key={`${h.reference}-${h.version}-${i}`}
                  type="button"
                  onClick={() => handleLookup(h.reference, h.version)}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-left text-[10px]"
                >
                  <span className="truncate font-semibold text-slate-200">{h.reference}</span>
                  <span className="shrink-0 text-[9px] font-bold text-amber-400">{h.version === 'HLGN' ? 'HIL' : h.version}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5" />
            Offline Bible Folder (.json)
          </div>
          <input
            value={folderDraft}
            onChange={(e) => setFolderDraft(e.target.value)}
            className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] font-mono text-white"
          />
          <button
            type="button"
            onClick={() => sendControl('setFolder', { folderPath: folderDraft })}
            className="w-full py-1.5 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-slate-200 font-semibold"
          >
            Scan Local Folder
          </button>
          <div className="text-[10px] text-slate-500">
            Drop KJV.json, ASV.json, WEB.json, HLGN.json, NKJV.json, or NIV.json here for 100% offline use.
          </div>
        </div>
      </div>

      {/* Column 2: Verses List & Live Controls */}
      <div className="lg:col-span-5 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 flex flex-col gap-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <div className="text-sm font-bold text-white">Chapter ({state.verses.length})</div>
              <div className="flex items-center gap-0.5 bg-[#0d1320] border border-[#283652] rounded px-1 py-0.5">
                <span className="text-[9px] text-slate-400 mr-1">Show:</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => sendControl('setVersesToDisplay', { count: n })}
                    className={`w-4 h-4 rounded text-[9px] font-bold ${
                      (state.versesToDisplay ?? 1) === n
                        ? 'bg-amber-500 text-black'
                        : 'text-slate-300 hover:bg-[#1e293d]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {(state.selectedIndices?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => sendControl('clearSelection')}
                  className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[9px] font-bold hover:bg-amber-500/30"
                  title="Clear custom multi-verse selection"
                >
                  {state.selectedIndices!.length} picked · Clear
                </button>
              )}
            </div>
            <div className="text-[10px] text-slate-400">
              {state.version === 'HLGN' ? 'Hiligaynon (Ang Pulong Sang Dios)' : state.version}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => sendControl('prev')}
              className="p-1.5 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-white"
              title="Previous Verse"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => sendControl('toggle')}
              className={`px-3 py-1.5 rounded font-bold flex items-center gap-1.5 ${
                state.displayEnabled
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {state.displayEnabled ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {state.displayEnabled ? 'HIDE LIVE' : 'SHOW LIVE'}
            </button>
            <button
              type="button"
              onClick={() => sendControl('next')}
              className="p-1.5 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-white"
              title="Next Verse"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Real-Time Interactive 16:9 Preview (Drag to move, edge handle to resize, double-click to edit) */}
        {(() => {
          const st = state.style;
          const vCount = Math.max(1, Math.min(10, state.versesToDisplay ?? 1));
          const customSel = (state.selectedIndices ?? []).filter((i) => i >= 0 && i < state.verses.length).sort((a, b) => a - b);
          const pSlice =
            customSel.length > 0
              ? customSel.map((i) => state.verses[i])
              : state.verses.slice(state.currentVerseIndex, state.currentVerseIndex + vCount);
          const previewVerse = pSlice[0] ?? state.verses[0];
          const previewText =
            pSlice.length > 1
              ? pSlice.map((v) => `${v.verse} ${v.text}`).join('\n')
              : (previewVerse?.text ?? 'Search a reference (e.g. John 3:16 or Psalm 23) to load the whole chapter.');
          const previewRef = state.activeReference && state.displayEnabled
            ? state.activeReference
            : pSlice.length > 1
              ? `${pSlice[0].book} ${pSlice[0].chapter}:${pSlice.map((v) => v.verse).join(', ')} (${state.version})`
              : previewVerse
                ? `${previewVerse.reference} (${state.version})`
                : `(${state.version})`;
          const bgOpacity = st.backgroundOpacity ?? 0.82;
          const hasBg = st.showBackground !== false && bgOpacity > 0;
          const feather = Math.max(0, Math.min(180, st.backgroundFeather ?? 56));
          const outlineW = st.outlineWidth ?? 0;
          const outlineCol = st.outlineColor ?? '#000000';
          const align = st.align ?? 'center';
          const justifyClass = align === 'left' ? 'justify-start' : align === 'right' ? 'justify-end' : 'justify-center';
          const textAlignClass = align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center';
          const refAlign = st.referenceAlign ?? align;
          const refAlignClass = refAlign === 'left' ? 'text-left' : refAlign === 'right' ? 'text-right' : 'text-center';
          const autoSize = st.autoSize !== false;
          const liveOffsetX = draftOffset?.x ?? st.horizontalOffset ?? 0;
          const liveBottom = draftOffset?.bottom ?? st.bottomOffset ?? 160;
          const liveMaxW = Math.min(1880, Math.max(260, draftOffset?.width ?? st.boxWidth ?? 960));
          const bgRgba = hexToRgba(st.backgroundColor ?? '#000000', bgOpacity);
          const displayText = st.showQuotes !== false ? `\u201C${previewText}\u201D` : previewText;
          const outlineShadow =
            outlineW > 0
              ? [
                  `-${outlineW}px -${outlineW}px 0 ${outlineCol}`,
                  `${outlineW}px -${outlineW}px 0 ${outlineCol}`,
                  `-${outlineW}px ${outlineW}px 0 ${outlineCol}`,
                  `${outlineW}px ${outlineW}px 0 ${outlineCol}`,
                  '0 4px 16px rgba(0,0,0,0.85)',
                ].join(', ')
              : hasBg
                ? '0 2px 14px rgba(0,0,0,0.65)'
                : '0 4px 14px rgba(0,0,0,0.85)';

          return (
            <div className="shrink-0 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold uppercase tracking-wider text-slate-400">
                  16:9 Preview · Drag to Move
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9px] text-amber-300/90">
                    X:{liveOffsetX} Y:{liveBottom} W:{liveMaxW}
                  </span>
                  <span className={`flex items-center gap-1 font-bold ${state.displayEnabled ? 'text-emerald-400' : 'text-slate-400'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${state.displayEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                    {state.displayEnabled ? 'ON AIR' : 'PREVIEW'}
                  </span>
                </div>
              </div>
              <div
                ref={previewBoxRef}
                className="relative w-full aspect-video rounded-lg overflow-hidden border border-[#283652] bg-gradient-to-br from-[#1f2937] via-[#374151] to-[#111827] select-none"
                style={{ containerType: 'inline-size' }}
              >
                <div
                  className="absolute top-0 left-0 origin-top-left"
                  style={{
                    width: '1920px',
                    height: '1080px',
                    transform: 'scale(calc(100cqw / 1920px))',
                  }}
                >
                  <div
                    className={`absolute inset-x-0 flex ${justifyClass} px-14`}
                    style={{
                      bottom: `${liveBottom}px`,
                      transform: `translate3d(${liveOffsetX}px, 50%, 0)`,
                    }}
                  >
                    <div
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setDragInfo({
                          mode: 'move',
                          startX: e.clientX,
                          startY: e.clientY,
                          origOffsetX: st.horizontalOffset ?? 0,
                          origBottom: st.bottomOffset ?? 160,
                          origWidth: st.boxWidth ?? 960,
                        });
                      }}
                      title="Drag to reposition · Drag right edge to resize width (appearance only)"
                      className={`group relative inline-flex flex-col justify-center ${textAlignClass} ${
                        dragInfo?.mode === 'move' ? 'cursor-grabbing' : 'cursor-grab'
                      } ring-2 ${
                        dragInfo ? 'ring-amber-400' : 'ring-transparent hover:ring-amber-400/70'
                      } rounded-lg transition-shadow`}
                      style={{
                        width: autoSize ? 'fit-content' : `${liveMaxW}px`,
                        maxWidth: `${liveMaxW}px`,
                        minHeight: !autoSize && (st.minHeight ?? 0) > 0 ? `${st.minHeight}px` : undefined,
                        paddingLeft: `${st.backgroundPaddingX ?? 44}px`,
                        paddingRight: `${st.backgroundPaddingX ?? 44}px`,
                        paddingTop: `${st.backgroundPaddingY ?? 28}px`,
                        paddingBottom: `${st.backgroundPaddingY ?? 28}px`,
                      }}
                    >
                      {hasBg && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -z-0"
                          style={{
                            inset: feather > 0 ? `-${Math.round(feather * 0.45)}px` : '0',
                            borderRadius: `${(st.backgroundRadius ?? 20) + Math.round(feather * 0.35)}px`,
                            filter: feather > 0 ? `blur(${feather}px)` : undefined,
                            ...(st.backgroundFillType === 'gradient'
                              ? {
                                  background: `linear-gradient(${st.backgroundGradientAngle ?? 135}deg, ${bgRgba}, ${hexToRgba(
                                    st.backgroundGradientEnd ?? '#0b1220',
                                    bgOpacity
                                  )})`,
                                }
                              : { backgroundColor: bgRgba }),
                          }}
                        />
                      )}

                      <div
                        className="relative z-10 whitespace-pre-line"
                        style={{
                          fontSize: `${st.fontSize ?? 46}px`,
                          fontWeight: st.fontWeight ?? 500,
                          fontStyle: st.fontStyle ?? 'normal',
                          textTransform: st.textTransform ?? 'none',
                          letterSpacing: `${st.letterSpacing ?? 0}px`,
                          lineHeight: st.lineHeight ?? 1.32,
                          color: st.textColor ?? '#ffffff',
                          fontFamily: st.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                          WebkitTextStroke: outlineW > 0 ? `${outlineW * 2}px ${outlineCol}` : undefined,
                          paintOrder: outlineW > 0 ? 'stroke fill' : undefined,
                          textShadow: outlineShadow,
                        }}
                      >
                        {displayText}
                      </div>

                      {st.showReference !== false && (
                        <div
                          className={`relative z-10 mt-3 ${refAlignClass}`}
                          style={{
                            fontSize: `${Math.max(18, Math.round((st.fontSize ?? 46) * 0.62))}px`,
                            fontWeight: Math.max(300, (st.fontWeight ?? 500) - 100),
                            color: st.accentColor ?? '#facc15',
                            fontFamily: st.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                            textShadow: hasBg ? '0 2px 10px rgba(0,0,0,0.65)' : outlineShadow,
                          }}
                        >
                          {previewRef}
                        </div>
                      )}

                      {/* Right-edge resize handle for dragging max wrap width */}
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setDragInfo({
                            mode: 'resize-w',
                            startX: e.clientX,
                            startY: e.clientY,
                            origOffsetX: st.horizontalOffset ?? 0,
                            origBottom: st.bottomOffset ?? 160,
                            origWidth: st.boxWidth ?? 960,
                          });
                        }}
                        title="Drag to resize wrap width"
                        className="absolute -right-3 top-1/2 -translate-y-1/2 w-5 h-24 rounded-full bg-amber-400/90 opacity-0 group-hover:opacity-100 cursor-ew-resize z-30 shadow-lg border-2 border-black"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {state.verses.length === 0 ? (
            <div className="text-slate-500 text-center py-10">
              Search a reference (e.g. John 3:16, Psalm 23, Exodus 20) to load the entire chapter.
            </div>
          ) : (
            state.verses.map((v, idx) => {
              const vCount = Math.max(1, Math.min(10, state.versesToDisplay ?? 1));
              const customSel = state.selectedIndices ?? [];
              const active =
                state.displayEnabled &&
                (customSel.length > 0
                  ? customSel.includes(idx)
                  : idx >= state.currentVerseIndex && idx < state.currentVerseIndex + vCount);
              return (
                <div
                  key={`${v.reference}-${idx}`}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey) {
                      sendControl('toggleVerseSelect', { index: idx });
                    } else {
                      sendControl('setVerse', { index: idx });
                    }
                  }}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-2.5 cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-[#161e2e] border-[#283652] text-slate-200 hover:bg-[#1e293d]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => sendControl('toggleVerseSelect', { index: idx })}
                    title="Check to display multiple verses simultaneously"
                    className="mt-1 accent-amber-500 w-3.5 h-3.5 shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-amber-400 mb-0.5">{v.reference}</div>
                    <div className="text-[12px] leading-snug">{v.text}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Column 3: Dedicated OBS Output & Full Customization */}
      <div className="lg:col-span-3 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 space-y-2.5 overflow-y-auto">
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
          2 OBS Outputs (Stream &amp; Church)
        </div>
        <div className="bg-[#0d1320] border border-[#283652] rounded-lg p-2 space-y-1.5">
          <div className="text-[9px] font-semibold text-slate-400 uppercase">1. Livestream (Customized Overlay)</div>
          <div className="flex items-center gap-1.5">
            <input
              readOnly
              value={`${window.location.origin}/bible-output`}
              className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] font-mono text-amber-300"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/bible-output`);
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 1800);
              }}
              className="p-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white"
              title="Copy Livestream /bible-output URL for OBS"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-[9px] font-semibold text-slate-400 uppercase pt-1">2. In-Church Fullscreen Projector</div>
          <div className="flex items-center gap-1.5">
            <input
              readOnly
              value={`${window.location.origin}/church-output`}
              className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] font-mono text-emerald-300"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/church-output`);
                setCopiedChurchUrl(true);
                setTimeout(() => setCopiedChurchUrl(false), 1800);
              }}
              className="p-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
              title="Copy Church Fullscreen /church-output URL"
            >
              {copiedChurchUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowChurchCfg((v) => !v)}
            className="w-full py-1 rounded bg-emerald-900/40 hover:bg-emerald-800/50 border border-emerald-700/50 text-emerald-300 text-[10px] font-bold"
          >
            {showChurchCfg ? 'Hide Church View Styling ▲' : 'Customize Church View Styling ▼'}
          </button>
          {showChurchCfg && churchStyle && (
            <div className="pt-1.5 space-y-1.5 border-t border-[#1f2b42] text-[10px]">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={churchStyle.showElements !== false} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { showElements: e.target.checked } })} className="accent-emerald-500" />
                  Show All Elements
                </label>
                <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={churchStyle.presentationFullscreen !== false} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { presentationFullscreen: e.target.checked } })} className="accent-emerald-500" />
                  Fullscreen Slides
                </label>
              </div>
              <select
                value={churchStyle.elementsTheme ?? 'sanctuary_gold'}
                onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { elementsTheme: e.target.value } })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white"
              >
                <option value="sanctuary_gold">Lower Thirds: Sanctuary Gold</option>
                <option value="high_contrast_white">Lower Thirds: High-Contrast White</option>
                <option value="dark_minimal">Lower Thirds: Dark Minimal</option>
                <option value="none">Lower Thirds: Match Livestream</option>
              </select>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="block">
                  <div className="flex justify-between text-slate-400"><span>Scale</span><span className="text-white font-mono">{Number(churchStyle.elementsScale ?? 1).toFixed(2)}x</span></div>
                  <input type="range" min={0.5} max={1.4} step={0.05} value={churchStyle.elementsScale ?? 1} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { elementsScale: Number(e.target.value) } })} className="w-full accent-emerald-500" />
                </label>
                <label className="block">
                  <div className="flex justify-between text-slate-400"><span>Y Shift</span><span className="text-white font-mono">{churchStyle.elementsOffsetY ?? 0}px</span></div>
                  <input type="range" min={-200} max={200} step={10} value={churchStyle.elementsOffsetY ?? 0} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { elementsOffsetY: Number(e.target.value) } })} className="w-full accent-emerald-500" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="block">
                  <div className="flex justify-between text-slate-400"><span>Bible Size</span><span className="text-white font-mono">{churchStyle.bibleFontSize ?? 72}px</span></div>
                  <input type="range" min={32} max={120} value={churchStyle.bibleFontSize ?? 72} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { bibleFontSize: Number(e.target.value) } })} className="w-full accent-emerald-500" />
                </label>
                <label className="block">
                  <div className="flex justify-between text-slate-400"><span>Lyrics Size</span><span className="text-white font-mono">{churchStyle.hymnalFontSize ?? 78}px</span></div>
                  <input type="range" min={32} max={120} value={churchStyle.hymnalFontSize ?? 78} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { hymnalFontSize: Number(e.target.value) } })} className="w-full accent-emerald-500" />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-1 text-[9px] text-slate-400">
                <label className="flex flex-col gap-0.5">BG<input type="color" value={churchStyle.backgroundColor ?? '#090e1a'} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { backgroundColor: e.target.value } })} className="w-full h-5 rounded border border-[#283652]" /></label>
                <label className="flex flex-col gap-0.5">Bible<input type="color" value={churchStyle.bibleTextColor ?? '#ffffff'} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { bibleTextColor: e.target.value } })} className="w-full h-5 rounded border border-[#283652]" /></label>
                <label className="flex flex-col gap-0.5">Ref<input type="color" value={churchStyle.bibleAccentColor ?? '#facc15'} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { bibleAccentColor: e.target.value } })} className="w-full h-5 rounded border border-[#283652]" /></label>
                <label className="flex flex-col gap-0.5">Lyrics<input type="color" value={churchStyle.hymnalTextColor ?? '#ffffff'} onChange={(e) => getStudioSocket().emit('church:control', { action: 'setStyle', style: { hymnalTextColor: e.target.value } })} className="w-full h-5 rounded border border-[#283652]" /></label>
              </div>
            </div>
          )}
          <label className="flex items-center gap-2 cursor-pointer text-[10px] text-slate-300 pt-0.5">
            <input
              type="checkbox"
              checked={Boolean(state.style.separateOutputOnly)}
              onChange={(e) => sendControl('setStyle', { style: { separateOutputOnly: e.target.checked } })}
              className="accent-blue-500"
            />
            Hide from main /output (use /bible-output only)
          </label>
        </div>

        {/* Position */}
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 pt-1 border-t border-[#1f2b42]">
          Position
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(['left', 'center', 'right'] as const).map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => sendControl('setStyle', { style: { align: al } })}
              className={`py-1 rounded text-[10px] font-semibold border capitalize ${
                (state.style.align ?? 'center') === al
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-[#161e2e] border-[#283652] text-slate-300'
              }`}
            >
              {al}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>X Offset</span><span className="font-mono text-white">{state.style.horizontalOffset ?? 0}px</span>
            </div>
            <input type="range" min={-700} max={700} step={10} value={state.style.horizontalOffset ?? 0} onChange={(e) => sendControl('setStyle', { style: { horizontalOffset: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Center Y</span><span className="font-mono text-white">{state.style.bottomOffset}px</span>
            </div>
            <input type="range" min={20} max={850} step={5} value={state.style.bottomOffset} onChange={(e) => sendControl('setStyle', { style: { bottomOffset: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
        </div>

        {/* Dimension */}
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 pt-1 border-t border-[#1f2b42]">
          Dimension
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-200">
          <input
            type="checkbox"
            checked={state.style.autoSize !== false}
            onChange={(e) => sendControl('setStyle', { style: { autoSize: e.target.checked } })}
            className="accent-emerald-500"
          />
          Auto-adapt to text width &amp; height
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>{state.style.autoSize !== false ? 'Max Width' : 'Width'}</span>
              <span className="font-mono text-white">{state.style.boxWidth}px</span>
            </div>
            <input type="range" min={260} max={1880} step={20} value={state.style.boxWidth} onChange={(e) => sendControl('setStyle', { style: { boxWidth: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
          <label className={`block ${state.style.autoSize !== false ? 'opacity-40' : ''}`}>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Min Height</span><span className="font-mono text-white">{state.style.minHeight ?? 0}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={600}
              step={10}
              disabled={state.style.autoSize !== false}
              value={state.style.minHeight ?? 0}
              onChange={(e) => sendControl('setStyle', { style: { minHeight: Number(e.target.value) } })}
              className="w-full accent-amber-500"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Padding X</span><span className="font-mono text-white">{state.style.backgroundPaddingX ?? 44}px</span>
            </div>
            <input type="range" min={0} max={140} step={2} value={state.style.backgroundPaddingX ?? 44} onChange={(e) => sendControl('setStyle', { style: { backgroundPaddingX: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Padding Y</span><span className="font-mono text-white">{state.style.backgroundPaddingY ?? 28}px</span>
            </div>
            <input type="range" min={0} max={100} step={2} value={state.style.backgroundPaddingY ?? 28} onChange={(e) => sendControl('setStyle', { style: { backgroundPaddingY: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
        </div>

        {/* Font */}
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 pt-1 border-t border-[#1f2b42]">
          Font &amp; Quote Style
        </div>
        <select
          value={state.style.fontFamily}
          onChange={(e) => sendControl('setStyle', { style: { fontFamily: e.target.value } })}
          className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] text-white"
        >
          <option value='"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif'>Condensed Cinema Quote</option>
          {BROADCAST_FONTS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        <input
          value={state.style.fontFamily}
          onChange={(e) => sendControl('setStyle', { style: { fontFamily: e.target.value } })}
          placeholder="Custom Windows font..."
          className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
        />
        <div className="grid grid-cols-3 gap-1.5">
          <select
            value={state.style.fontWeight ?? 500}
            onChange={(e) => sendControl('setStyle', { style: { fontWeight: Number(e.target.value) } })}
            className="bg-[#161e2e] border border-[#283652] rounded px-1 py-1 text-[10px] text-white"
          >
            {[300, 400, 500, 600, 700, 800, 900].map((w) => (
              <option key={w} value={w}>W{w}</option>
            ))}
          </select>
          <select
            value={state.style.textTransform ?? 'none'}
            onChange={(e) => sendControl('setStyle', { style: { textTransform: e.target.value } })}
            className="bg-[#161e2e] border border-[#283652] rounded px-1 py-1 text-[10px] text-white"
          >
            <option value="none">Normal</option>
            <option value="uppercase">UPPER</option>
            <option value="capitalize">Title</option>
            <option value="lowercase">lower</option>
          </select>
          <button
            type="button"
            onClick={() =>
              sendControl('setStyle', {
                style: { fontStyle: state.style.fontStyle === 'italic' ? 'normal' : 'italic' },
              })
            }
            className={`py-1 rounded text-[10px] font-semibold italic border ${
              state.style.fontStyle === 'italic'
                ? 'bg-blue-600 border-blue-400 text-white'
                : 'bg-[#161e2e] border-[#283652] text-slate-300'
            }`}
          >
            Italic
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Size</span><span className="font-mono text-white">{state.style.fontSize}px</span>
            </div>
            <input type="range" min={20} max={96} value={state.style.fontSize} onChange={(e) => sendControl('setStyle', { style: { fontSize: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Line H</span><span className="font-mono text-white">{(state.style.lineHeight ?? 1.32).toFixed(2)}</span>
            </div>
            <input type="range" min={1.0} max={2.0} step={0.04} value={state.style.lineHeight ?? 1.32} onChange={(e) => sendControl('setStyle', { style: { lineHeight: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-[10px] text-slate-400">
          <label className="flex flex-col gap-0.5">
            Text
            <input type="color" value={state.style.textColor} onChange={(e) => sendControl('setStyle', { style: { textColor: e.target.value } })} className="w-full h-6 rounded border border-[#283652]" />
          </label>
          <label className="flex flex-col gap-0.5">
            Ref/Gold
            <input type="color" value={state.style.accentColor} onChange={(e) => sendControl('setStyle', { style: { accentColor: e.target.value } })} className="w-full h-6 rounded border border-[#283652]" />
          </label>
          <label className="flex flex-col gap-0.5">
            Outline ({state.style.outlineWidth}px)
            <input type="color" value={state.style.outlineColor} onChange={(e) => sendControl('setStyle', { style: { outlineColor: e.target.value } })} className="w-full h-6 rounded border border-[#283652]" />
          </label>
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
            <input type="checkbox" checked={state.style.showQuotes !== false} onChange={(e) => sendControl('setStyle', { style: { showQuotes: e.target.checked } })} className="accent-amber-500" />
            Quotation marks “…”
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
            <input type="checkbox" checked={state.style.showReference} onChange={(e) => sendControl('setStyle', { style: { showReference: e.target.checked } })} className="accent-amber-500" />
            Reference
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Outline</span><span className="font-mono text-white">{state.style.outlineWidth}px</span>
            </div>
            <input type="range" min={0} max={10} value={state.style.outlineWidth} onChange={(e) => sendControl('setStyle', { style: { outlineWidth: Number(e.target.value) } })} className="w-full accent-amber-500" />
          </label>
          <div className="space-y-0.5">
            <div className="text-[10px] text-slate-400">Ref Align</div>
            <div className="grid grid-cols-3 gap-0.5">
              {(['left', 'center', 'right'] as const).map((ra) => (
                <button
                  key={ra}
                  type="button"
                  onClick={() => sendControl('setStyle', { style: { referenceAlign: ra } })}
                  className={`py-0.5 rounded text-[9px] font-bold border uppercase ${
                    (state.style.referenceAlign ?? 'center') === ra
                      ? 'bg-amber-600 border-amber-400 text-white'
                      : 'bg-[#161e2e] border-[#283652] text-slate-400'
                  }`}
                >
                  {ra[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Background */}
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 pt-1 border-t border-[#1f2b42]">
          Background &amp; Feather
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-slate-200 text-[11px]">
          <input type="checkbox" checked={state.style.showBackground !== false} onChange={(e) => sendControl('setStyle', { style: { showBackground: e.target.checked } })} className="accent-amber-500" />
          Show Background Scrim
        </label>
        {state.style.showBackground !== false && (
          <div className="space-y-2 pl-0.5">
            <div className="grid grid-cols-2 gap-1.5 text-[10px] text-slate-400">
              <label className="flex flex-col gap-0.5">
                BG Color
                <input type="color" value={state.style.backgroundColor ?? '#000000'} onChange={(e) => sendControl('setStyle', { style: { backgroundColor: e.target.value } })} className="w-full h-6 rounded border border-[#283652]" />
              </label>
              <label className="flex flex-col gap-0.5">
                Fill Mode
                <select value={state.style.backgroundFillType ?? 'solid'} onChange={(e) => sendControl('setStyle', { style: { backgroundFillType: e.target.value } })} className="h-6 bg-[#161e2e] border border-[#283652] rounded px-1.5 text-[10px] text-white">
                  <option value="solid">Solid</option>
                  <option value="gradient">Gradient</option>
                </select>
              </label>
            </div>
            <label className="block">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Opacity</span><span className="font-mono text-white">{Math.round((state.style.backgroundOpacity ?? 0.82) * 100)}%</span>
              </div>
              <input type="range" min={0} max={1} step={0.02} value={state.style.backgroundOpacity ?? 0.82} onChange={(e) => sendControl('setStyle', { style: { backgroundOpacity: Number(e.target.value) } })} className="w-full accent-amber-500" />
            </label>
            <label className="block">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Feather (Soft Edge)</span><span className="font-mono text-white">{state.style.backgroundFeather ?? 56}px</span>
              </div>
              <input type="range" min={0} max={180} step={2} value={state.style.backgroundFeather ?? 56} onChange={(e) => sendControl('setStyle', { style: { backgroundFeather: Number(e.target.value) } })} className="w-full accent-amber-500" />
            </label>
            <label className="block">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Corner Radius</span><span className="font-mono text-white">{state.style.backgroundRadius ?? 20}px</span>
              </div>
              <input type="range" min={0} max={80} value={state.style.backgroundRadius ?? 20} onChange={(e) => sendControl('setStyle', { style: { backgroundRadius: Number(e.target.value) } })} className="w-full accent-amber-500" />
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
