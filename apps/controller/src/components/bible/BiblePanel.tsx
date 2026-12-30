import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Eye, EyeOff, FolderOpen, Search } from 'lucide-react';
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
  displayEnabled: boolean;
  activeText: string;
  activeReference: string;
  style: {
    fontSize: number;
    fontWeight: number;
    textColor: string;
    accentColor: string;
    outlineColor: string;
    outlineWidth: number;
    bottomOffset: number;
    boxWidth: number;
    showReference: boolean;
    showVersionBadge: boolean;
    autoDodgeLowerThirds: boolean;
    dodgeOffsetY: number;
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

export const BiblePanel: React.FC = () => {
  const [state, setState] = useState<BibleState | null>(null);
  const [refInput, setRefInput] = useState('John 3:16');
  const [folderDraft, setFolderDraft] = useState('D:\\liveStream\\OBS_Bibles');
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);

  useEffect(() => {
    const socket = getStudioSocket();
    const onSync = (next: BibleState) => setState(next);
    socket.on('bible:sync', onSync);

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
    };
  }, []);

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
                  onClick={() => sendControl('setVersion', { version: v.id })}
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
          <div className="flex flex-wrap gap-1 pt-1">
            {QUICK_REFS.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => handleLookup(qr)}
                className="px-1.5 py-0.5 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-[10px] text-slate-300"
              >
                {qr}
              </button>
            ))}
          </div>
          {state.lastError && (
            <div className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-700/50 rounded p-2">
              {state.lastError}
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
            <div className="text-sm font-bold text-white">Verses ({state.verses.length})</div>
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

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {state.verses.length === 0 ? (
            <div className="text-slate-500 text-center py-10">
              No verses loaded for this version yet. Search a reference or add a local JSON file.
            </div>
          ) : (
            state.verses.map((v, idx) => {
              const active = idx === state.currentVerseIndex && state.displayEnabled;
              return (
                <button
                  key={`${v.reference}-${idx}`}
                  type="button"
                  onClick={() => sendControl('setVerse', { index: idx })}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-[#161e2e] border-[#283652] text-slate-200 hover:bg-[#1e293d]'
                  }`}
                >
                  <div className="text-[10px] font-bold text-amber-400 mb-0.5">{v.reference}</div>
                  <div className="text-[12px] leading-snug">{v.text}</div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Column 3: OBS Overlay Style */}
      <div className="lg:col-span-3 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 space-y-3 overflow-y-auto">
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
          OBS Scripture Style
        </div>

        <div className="space-y-2">
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Font Size</span>
              <span className="font-mono text-white">{state.style.fontSize}px</span>
            </div>
            <input
              type="range"
              min={24}
              max={84}
              value={state.style.fontSize}
              onChange={(e) => sendControl('setStyle', { style: { fontSize: Number(e.target.value) } })}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Outline Width</span>
              <span className="font-mono text-white">{state.style.outlineWidth}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              value={state.style.outlineWidth}
              onChange={(e) => sendControl('setStyle', { style: { outlineWidth: Number(e.target.value) } })}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Bottom Offset</span>
              <span className="font-mono text-white">{state.style.bottomOffset}px</span>
            </div>
            <input
              type="range"
              min={20}
              max={500}
              value={state.style.bottomOffset}
              onChange={(e) => sendControl('setStyle', { style: { bottomOffset: Number(e.target.value) } })}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-slate-300 pt-1">
            <input
              type="checkbox"
              checked={state.style.showReference}
              onChange={(e) => sendControl('setStyle', { style: { showReference: e.target.checked } })}
              className="accent-amber-500"
            />
            Show Verse Reference
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={state.style.autoDodgeLowerThirds}
              onChange={(e) =>
                sendControl('setStyle', { style: { autoDodgeLowerThirds: e.target.checked } })
              }
              className="accent-amber-500"
            />
            Auto-dodge live lower thirds
          </label>
        </div>

        <div className="pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold text-slate-400 mb-1">Live Output Preview</div>
          <div className="bg-black/60 border border-[#283652] rounded-lg p-3 text-center min-h-[90px] flex flex-col justify-center">
            {state.displayEnabled && state.activeText ? (
              <>
                {state.style.showReference && (
                  <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-1">
                    {state.activeReference}
                  </div>
                )}
                <div className="text-[12px] font-bold text-white leading-snug">{state.activeText}</div>
              </>
            ) : (
              <div className="text-[11px] text-slate-500">Hidden (click a verse or SHOW LIVE)</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
