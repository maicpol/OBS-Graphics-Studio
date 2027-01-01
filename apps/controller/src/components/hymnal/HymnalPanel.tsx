import React, { useEffect, useState } from 'react';
import {
  Music,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Power,
  Search,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import type { HymnalState, HymnFileInfo } from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BROADCAST_FONTS, FONT_WEIGHTS } from '../../lib/fonts';

export const HymnalPanel: React.FC = () => {
  const [state, setState] = useState<HymnalState | null>(null);
  const [files, setFiles] = useState<HymnFileInfo[]>([]);
  const [search, setSearch] = useState('');
  const [folderDraft, setFolderDraft] = useState('');
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [browsingNative, setBrowsingNative] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerData, setPickerData] = useState<{
    current: string;
    parent: string | null;
    dirs: Array<{ name: string; path: string }>;
    txtCount: number;
    roots: string[];
  } | null>(null);

  const openDirPicker = async (targetPath?: string) => {
    setPickerOpen(true);
    const qs = targetPath ? `?path=${encodeURIComponent(targetPath)}` : '';
    const res = await fetch(`/api/hymnal/browse-dirs${qs}`);
    if (res.ok) setPickerData(await res.json());
  };

  const handleNativeBrowse = async () => {
    setBrowsingNative(true);
    try {
      const res = await fetch('/api/hymnal/browse-folder', { method: 'POST' });
      if (res.status === 501) {
        await openDirPicker(folderDraft || state?.folderPath);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (!data.cancelled && data.folderPath) {
          setFolderDraft(data.folderPath);
          if (data.state) setState(data.state);
          if (data.files) setFiles(data.files);
        }
      }
    } finally {
      setBrowsingNative(false);
    }
  };

  const sendControl = (action: string, payload: Record<string, unknown> = {}) => {
    getStudioSocket().emit('hymnal:control', { action, ...payload });
  };

  const refreshFiles = async () => {
    setLoadingFiles(true);
    try {
      const res = await fetch('/api/hymnal/files');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : Array.isArray(data?.files) ? data.files : [];
        setFiles(list as HymnFileInfo[]);
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    const socket = getStudioSocket();
    const onSync = (next: HymnalState) => {
      setState(next);
      setFolderDraft((prev) => prev || next.folderPath);
    };
    socket.on('hymnal:sync', onSync);

    fetch('/api/hymnal/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setState(data as HymnalState);
          setFolderDraft((data as HymnalState).folderPath);
        }
      })
      .catch(() => {});

    refreshFiles();

    return () => {
      socket.off('hymnal:sync', onSync);
    };
  }, []);

  // Keyboard shortcuts while on Hymnal panel: Left/Right or Up/Down arrows, Space toggle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        sendControl('next');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        sendControl('prev');
      } else if (e.key === ' ') {
        e.preventDefault();
        sendControl('toggleDisplay');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filteredFiles = files.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.title.toLowerCase().includes(q) ||
      (f.number ?? '').includes(q) ||
      f.filename.toLowerCase().includes(q)
    );
  });

  if (!state) {
    return (
      <div className="p-8 text-xs text-slate-400">Loading Hymnal / Live Lyrics module...</div>
    );
  }

  const linesCount = Math.max(1, state.linesToDisplay);
  const isShowing = state.powerEnabled && state.displayEnabled && Boolean(state.activeText);

  return (
    <div className="p-4 h-full flex flex-col gap-3 overflow-hidden">
      {/* Header + Master Power Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#101622] border border-[#1f2b42] rounded-xl px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              Hymnal &amp; Live Lyrics
              {isShowing && (
                <span className="px-2 py-0.5 rounded bg-red-600 text-[10px] font-bold tracking-wider animate-pulse">
                  ON AIR
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-400">
              {files.length} hymns loaded • Direct to OBS <code className="text-blue-300">/output</code> (no file writes)
            </p>
          </div>
        </div>

        {/* Master Power ON/OFF */}
        <button
          onClick={() => sendControl('setPower', { enabled: !state.powerEnabled })}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition-all ${
            state.powerEnabled
              ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white shadow-lg shadow-emerald-900/40'
              : 'bg-red-950/80 hover:bg-red-900 border-red-500/60 text-red-200'
          }`}
        >
          <Power className="w-4 h-4" />
          {state.powerEnabled ? 'HYMNAL ON' : 'HYMNAL OFF'}
        </button>
      </div>

      {/* Main 3-Column Workspace */}
      <div
        className={`flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden transition-opacity ${
          state.powerEnabled ? 'opacity-100' : 'opacity-45 grayscale'
        }`}
      >
        {/* Column 1: Hymn Library List */}
        <div className="lg:col-span-4 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 flex flex-col gap-2 overflow-hidden">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search hymn # or title..."
                className="w-full bg-[#161e2e] border border-[#283652] rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <button
              onClick={refreshFiles}
              title="Refresh hymn folder"
              className="p-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-slate-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {filteredFiles.length === 0 ? (
              <div className="text-[11px] text-slate-500 text-center py-8 px-2">
                No `.txt` hymn files found in `{state.folderPath}`.
              </div>
            ) : (
              filteredFiles.map((hymn) => {
                const active = hymn.filename === state.selectedFile;
                return (
                  <button
                    key={hymn.filename}
                    onClick={() => sendControl('selectHymn', { filename: hymn.filename })}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center gap-2 border transition-colors ${
                      active
                        ? 'bg-blue-600/20 border-blue-500/50 text-white font-semibold'
                        : 'bg-[#161e2e]/70 border-transparent hover:border-[#283652] text-slate-300'
                    }`}
                  >
                    {hymn.number && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-mono text-[10px] shrink-0">
                        {hymn.number}
                      </span>
                    )}
                    <span className="truncate">{hymn.title}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Column 2: Active Lyrics & Live Controls */}
        <div className="lg:col-span-5 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 flex flex-col gap-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                Selected Hymn
              </div>
              <div className="text-sm font-bold text-white truncate">
                {state.selectedTitle || 'Pick a hymn from the list'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs shrink-0">
              <span className="text-slate-400 text-[11px]">Lines:</span>
              <select
                value={state.linesToDisplay}
                onChange={(e) =>
                  sendControl('setLinesToDisplay', { linesToDisplay: Number(e.target.value) })
                }
                className="bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Caption Preview Box */}
          <div className="min-h-[104px] rounded-xl checker-bg border border-[#283652] p-4 flex flex-col items-center justify-center text-center">
            {isShowing ? (
              <div
                className="max-w-full text-center transition-all"
                style={
                  state.style.showBackground && state.style.backgroundOpacity > 0
                    ? {
                        padding: `${Math.min(18, Math.round((state.style.backgroundPaddingY ?? 20) * 0.5))}px ${Math.min(28, Math.round((state.style.backgroundPaddingX ?? 40) * 0.5))}px`,
                        borderRadius: `${Math.round((state.style.backgroundRadius ?? 16) * 0.6)}px`,
                        background:
                          state.style.backgroundFillType === 'gradient'
                            ? `linear-gradient(${state.style.backgroundGradientAngle ?? 135}deg, ${state.style.backgroundColor}, ${state.style.backgroundGradientEnd ?? '#1e3a8a'})`
                            : state.style.backgroundColor,
                        opacity: Math.max(0.2, state.style.backgroundOpacity),
                        border:
                          (state.style.backgroundBorderWidth ?? 0) > 0
                            ? `${Math.max(1, Math.round((state.style.backgroundBorderWidth ?? 0) * 0.6))}px solid ${state.style.backgroundBorderColor ?? '#ffffff'}`
                            : undefined,
                        borderBottom: state.style.showAccentBar
                          ? `3px solid ${state.style.accentColor}`
                          : undefined,
                      }
                    : undefined
                }
              >
                {state.style.showTitle && state.selectedTitle && (
                  <div
                    className="text-[10px] uppercase tracking-widest font-bold mb-1"
                    style={{ color: state.style.accentColor }}
                  >
                    {state.selectedTitle}
                  </div>
                )}
                <div
                  className="text-lg font-extrabold whitespace-pre-line leading-snug"
                  style={{
                    color: state.style.textColor || '#ffffff',
                    fontFamily: state.style.fontFamily,
                    WebkitTextStroke:
                      (state.style.outlineWidth ?? 3) > 0
                        ? `${Math.max(1, state.style.outlineWidth ?? 3)}px ${state.style.outlineColor ?? '#000000'}`
                        : undefined,
                    paintOrder: 'stroke fill',
                    textShadow: '0 2px 6px rgba(0,0,0,0.85)',
                  }}
                >
                  {state.activeText}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500">Lyrics hidden from live output</div>
            )}
          </div>

          {/* Big Prev / Show-Hide / Next Controls */}
          <div className="grid grid-cols-3 gap-2 shrink-0">
            <button
              onClick={() => sendControl('prev')}
              className="py-3 rounded-xl bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-white text-xs font-bold flex items-center justify-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              PREV
            </button>
            <button
              onClick={() => sendControl('toggleDisplay')}
              className={`py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                state.displayEnabled && state.powerEnabled
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {state.displayEnabled ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {state.displayEnabled ? 'HIDE' : 'SHOW'}
            </button>
            <button
              onClick={() => sendControl('next')}
              className="py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1"
            >
              NEXT
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Clickable Lines Queue */}
          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {state.lines.map((line, idx) => {
              const inWindow =
                idx >= state.currentLine && idx < state.currentLine + linesCount;
              return (
                <button
                  key={`${idx}-${line}`}
                  onClick={() => sendControl('setLine', { line: idx })}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 border transition-colors ${
                    inWindow && isShowing
                      ? 'bg-red-600/20 border-red-500/60 text-white font-semibold'
                      : inWindow
                        ? 'bg-blue-600/15 border-blue-500/40 text-blue-100'
                        : 'bg-[#141c2c] border-transparent hover:border-[#283652] text-slate-300'
                  }`}
                >
                  <span className="text-[10px] font-mono text-slate-500 w-5 shrink-0">
                    {idx + 1}
                  </span>
                  <span className="truncate">{line}</span>
                </button>
              );
            })}
          </div>
          <div className="text-[10px] text-slate-500 text-center">
            Hotkeys: Arrow keys (Prev / Next) • Spacebar (Show / Hide)
          </div>
        </div>

        {/* Column 3: Folder Path & Style Controls */}
        <div className="lg:col-span-3 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 overflow-y-auto space-y-4 text-xs">
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5" />
              Hymn Folder
            </div>
            <input
              value={folderDraft}
              onChange={(e) => setFolderDraft(e.target.value)}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-[11px] font-mono text-white"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={handleNativeBrowse}
                disabled={browsingNative}
                className="py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold"
              >
                {browsingNative ? 'Opening...' : 'Browse…'}
              </button>
              <button
                onClick={() => openDirPicker(folderDraft || state.folderPath)}
                className="py-1.5 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-slate-200 font-semibold"
              >
                Folder Tree
              </button>
            </div>
            <button
              onClick={async () => {
                sendControl('setConfig', { folderPath: folderDraft });
                setTimeout(refreshFiles, 300);
              }}
              className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              Load Folder
            </button>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={state.filterMetadataLines}
                onChange={(e) =>
                  sendControl('setConfig', { filterMetadataLines: e.target.checked })
                }
                className="accent-blue-500"
              />
              Filter verse numbers / chorus headers
            </label>

            <div className="pt-1 space-y-1">
              <div className="text-[10px] text-slate-400">Repeat Marker Scope (2x / 3x)</div>
              <div className="grid grid-cols-3 gap-1">
                {([
                  { value: 'stanza', label: 'Whole Stanza' },
                  { value: 'last2', label: 'Last 2 Lines' },
                  { value: 'line', label: 'Single Line' },
                ] as const).map((opt) => {
                  const active = (state.repeatScope ?? 'stanza') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => sendControl('setConfig', { repeatScope: opt.value })}
                      className={`py-1 px-1 rounded text-[10px] font-semibold border transition-colors ${
                        active
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-[#161e2e] border-[#283652] text-slate-300 hover:bg-[#1e293d]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#1f2b42]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              OBS Overlay Style
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">Font Family</label>
              <select
                value={state.style.fontFamily}
                onChange={(e) =>
                  sendControl('setStyle', { style: { fontFamily: e.target.value } })
                }
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] text-white"
              >
                {BROADCAST_FONTS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              <input
                value={state.style.fontFamily}
                onChange={(e) =>
                  sendControl('setStyle', { style: { fontFamily: e.target.value } })
                }
                placeholder="Custom font name..."
                className="w-full mt-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={state.style.fontWeight ?? 700}
                onChange={(e) =>
                  sendControl('setStyle', { style: { fontWeight: Number(e.target.value) } })
                }
                className="bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white"
              >
                {FONT_WEIGHTS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
              <select
                value={state.style.textTransform ?? 'none'}
                onChange={(e) =>
                  sendControl('setStyle', { style: { textTransform: e.target.value } })
                }
                className="bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white"
              >
                <option value="none">Normal</option>
                <option value="uppercase">UPPERCASE</option>
                <option value="capitalize">Capitalize</option>
                <option value="lowercase">lowercase</option>
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={state.style.fontStyle === 'italic'}
                onChange={(e) =>
                  sendControl('setStyle', {
                    style: { fontStyle: e.target.checked ? 'italic' : 'normal' },
                  })
                }
                className="accent-purple-500"
              />
              Italic lyrics
            </label>
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">
                Font Size ({state.style.fontSize}px)
              </label>
              <input
                type="range"
                min={24}
                max={72}
                value={state.style.fontSize}
                onChange={(e) =>
                  sendControl('setStyle', { style: { fontSize: Number(e.target.value) } })
                }
                className="w-full accent-blue-500"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-0.5">
                Bottom Offset ({state.style.bottomOffset}px)
              </label>
              <input
                type="range"
                min={20}
                max={280}
                value={state.style.bottomOffset}
                onChange={(e) =>
                  sendControl('setStyle', { style: { bottomOffset: Number(e.target.value) } })
                }
                className="w-full accent-blue-500"
              />
            </div>
            {/* Position, Size & Smart Lower-Third Dodge */}
            <div className="space-y-2 p-2 rounded-lg bg-[#0b101b] border border-emerald-500/30">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Position &amp; Size
                </span>
                <button
                  onClick={() =>
                    sendControl('setStyle', {
                      style: {
                        align: 'center',
                        horizontalOffset: 0,
                        bottomOffset: 64,
                        boxWidth: 1640,
                        backgroundPaddingX: 40,
                        backgroundPaddingY: 20,
                      },
                    })
                  }
                  className="text-[9px] text-blue-300 hover:underline"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['left', 'center', 'right'] as const).map((al) => (
                  <button
                    key={al}
                    onClick={() => sendControl('setStyle', { style: { align: al } })}
                    className={`py-1 rounded text-[10px] font-semibold capitalize border ${
                      (state.style.align ?? 'center') === al
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-[#161e2e] border-[#283652] text-slate-300'
                    }`}
                  >
                    {al}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  Width ({state.style.boxWidth ?? 1640}px)
                </label>
                <input
                  type="range"
                  min={400}
                  max={1860}
                  step={20}
                  value={state.style.boxWidth ?? 1640}
                  onChange={(e) =>
                    sendControl('setStyle', { style: { boxWidth: Number(e.target.value) } })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  Horizontal Offset ({state.style.horizontalOffset ?? 0}px)
                </label>
                <input
                  type="range"
                  min={-600}
                  max={600}
                  step={10}
                  value={state.style.horizontalOffset ?? 0}
                  onChange={(e) =>
                    sendControl('setStyle', {
                      style: { horizontalOffset: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">
                    Pad X ({state.style.backgroundPaddingX ?? 40}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    step={4}
                    value={state.style.backgroundPaddingX ?? 40}
                    onChange={(e) =>
                      sendControl('setStyle', {
                        style: { backgroundPaddingX: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">
                    Pad Y ({state.style.backgroundPaddingY ?? 20}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={2}
                    value={state.style.backgroundPaddingY ?? 20}
                    onChange={(e) =>
                      sendControl('setStyle', {
                        style: { backgroundPaddingY: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
              </div>
              <div className="pt-1 border-t border-[#1f2b42] space-y-1">
                <label className="flex items-center gap-2 cursor-pointer text-[10px] text-amber-200 font-semibold">
                  <input
                    type="checkbox"
                    checked={state.style.autoDodgeLowerThirds !== false}
                    onChange={(e) =>
                      sendControl('setStyle', {
                        style: { autoDodgeLowerThirds: e.target.checked },
                      })
                    }
                    className="accent-amber-500"
                  />
                  Auto-move above Lower Thirds
                </label>
                {state.style.autoDodgeLowerThirds !== false && (
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Lift Height ({state.style.dodgeOffsetY ?? 220}px from bottom)
                    </label>
                    <input
                      type="range"
                      min={120}
                      max={480}
                      step={10}
                      value={state.style.dodgeOffsetY ?? 220}
                      onChange={(e) =>
                        sendControl('setStyle', {
                          style: { dodgeOffsetY: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(state.style.showBackground)}
                onChange={(e) =>
                  sendControl('setStyle', {
                    style: {
                      showBackground: e.target.checked,
                      backgroundOpacity: e.target.checked
                        ? state.style.backgroundOpacity || 0.86
                        : 0,
                    },
                  })
                }
                className="accent-blue-500"
              />
              Show background box
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  Outline ({state.style.outlineWidth ?? 3}px)
                </label>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={state.style.outlineWidth ?? 3}
                  onChange={(e) =>
                    sendControl('setStyle', {
                      style: { outlineWidth: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">Outline Color</label>
                <input
                  type="color"
                  value={state.style.outlineColor ?? '#000000'}
                  onChange={(e) =>
                    sendControl('setStyle', { style: { outlineColor: e.target.value } })
                  }
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </div>
            </div>
            {state.style.showBackground && (
              <div className="space-y-2 p-2 rounded-lg bg-[#0b101b] border border-[#1f2b42]">
                <div className="grid grid-cols-2 gap-1">
                  {(['solid', 'gradient'] as const).map((ft) => (
                    <button
                      key={ft}
                      onClick={() =>
                        sendControl('setStyle', { style: { backgroundFillType: ft } })
                      }
                      className={`py-1 rounded text-[10px] font-semibold capitalize border ${
                        (state.style.backgroundFillType ?? 'solid') === ft
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-[#161e2e] border-[#283652] text-slate-300'
                      }`}
                    >
                      {ft}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      {state.style.backgroundFillType === 'gradient' ? 'Start' : 'Color'}
                    </label>
                    <input
                      type="color"
                      value={state.style.backgroundColor}
                      onChange={(e) =>
                        sendControl('setStyle', { style: { backgroundColor: e.target.value } })
                      }
                      className="w-full h-6 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  {state.style.backgroundFillType === 'gradient' && (
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">End</label>
                      <input
                        type="color"
                        value={state.style.backgroundGradientEnd ?? '#1e3a8a'}
                        onChange={(e) =>
                          sendControl('setStyle', {
                            style: { backgroundGradientEnd: e.target.value },
                          })
                        }
                        className="w-full h-6 rounded cursor-pointer bg-transparent"
                      />
                    </div>
                  )}
                </div>
                {state.style.backgroundFillType === 'gradient' && (
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Angle ({state.style.backgroundGradientAngle ?? 135}°)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={state.style.backgroundGradientAngle ?? 135}
                      onChange={(e) =>
                        sendControl('setStyle', {
                          style: { backgroundGradientAngle: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-cyan-500"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">
                    Opacity ({Math.round(state.style.backgroundOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={state.style.backgroundOpacity || 0.8}
                    onChange={(e) =>
                      sendControl('setStyle', {
                        style: { backgroundOpacity: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Radius ({state.style.backgroundRadius ?? 16}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={48}
                      value={state.style.backgroundRadius ?? 16}
                      onChange={(e) =>
                        sendControl('setStyle', {
                          style: { backgroundRadius: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Border ({state.style.backgroundBorderWidth ?? 0}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      value={state.style.backgroundBorderWidth ?? 0}
                      onChange={(e) =>
                        sendControl('setStyle', {
                          style: { backgroundBorderWidth: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Border Color</label>
                    <input
                      type="color"
                      value={state.style.backgroundBorderColor ?? '#ffffff'}
                      onChange={(e) =>
                        sendControl('setStyle', {
                          style: { backgroundBorderColor: e.target.value },
                        })
                      }
                      className="w-full h-6 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div className="col-span-2 pt-1 border-t border-[#1f2b42] space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="px-2.5 py-1 rounded bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-blue-200 text-[10px] font-semibold cursor-pointer">
                        Upload Lyrics BG Image / GIF
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,.svg,.gif"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const asset = await api.uploadMedia(file, 'Backgrounds', 'lyrics-bg');
                              sendControl('setStyle', {
                                style: {
                                  showBackground: true,
                                  backgroundOpacity: state.style.backgroundOpacity || 0.85,
                                  backgroundImageUrl: asset.url,
                                  backgroundImageFit: 'cover',
                                  backgroundImageOpacity: 0.9,
                                },
                              });
                            } finally {
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      {state.style.backgroundImageUrl && (
                        <button
                          onClick={() =>
                            sendControl('setStyle', { style: { backgroundImageUrl: '' } })
                          }
                          className="text-[10px] text-red-300 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[10px] text-slate-300 pt-3">
                    <input
                      type="checkbox"
                      checked={Boolean(state.style.showAccentBar)}
                      onChange={(e) =>
                        sendControl('setStyle', {
                          style: { showAccentBar: e.target.checked },
                        })
                      }
                      className="accent-amber-500"
                    />
                    Accent Strip
                  </label>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">Text Color</label>
                <input
                  type="color"
                  value={state.style.textColor}
                  onChange={(e) =>
                    sendControl('setStyle', { style: { textColor: e.target.value } })
                  }
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">Accent</label>
                <input
                  type="color"
                  value={state.style.accentColor}
                  onChange={(e) =>
                    sendControl('setStyle', { style: { accentColor: e.target.value } })
                  }
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={state.style.showTitle}
                onChange={(e) =>
                  sendControl('setStyle', { style: { showTitle: e.target.checked } })
                }
                className="accent-blue-500"
              />
              Show hymn title badge
            </label>
          </div>
        </div>
      </div>
      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#101622] border border-[#283652] rounded-xl shadow-2xl flex flex-col max-h-[80vh]">
            <div className="p-3 border-b border-[#1f2b42] flex items-center justify-between">
              <span className="text-sm font-bold text-white">Choose Hymnal Lyrics Folder</span>
              <button
                onClick={() => setPickerOpen(false)}
                className="text-xs px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                Close
              </button>
            </div>
            {pickerData && (
              <>
                <div className="p-3 space-y-2 border-b border-[#1f2b42]">
                  <div className="flex flex-wrap gap-1">
                    {pickerData.roots.map((r) => (
                      <button
                        key={r}
                        onClick={() => openDirPicker(r)}
                        className="px-2 py-1 rounded bg-[#161e2e] hover:bg-blue-600/30 border border-[#283652] text-[11px] font-mono text-blue-300"
                      >
                        {r}
                      </button>
                    ))}
                    {pickerData.parent && (
                      <button
                        onClick={() => openDirPicker(pickerData.parent!)}
                        className="px-2 py-1 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-[11px] text-slate-200"
                      >
                        ↑ Up One Level
                      </button>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 truncate" title={pickerData.current}>
                    {pickerData.current}
                  </div>
                  <div className="text-[10px] text-amber-300">
                    {pickerData.txtCount} `.txt` hymn file(s) found in this folder
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {pickerData.dirs.length === 0 ? (
                    <div className="text-xs text-slate-500 text-center py-6">No subfolders</div>
                  ) : (
                    pickerData.dirs.map((d) => (
                      <button
                        key={d.path}
                        onClick={() => openDirPicker(d.path)}
                        className="w-full text-left px-3 py-2 rounded-lg bg-[#161e2e] hover:bg-blue-600/20 border border-transparent hover:border-blue-500/40 text-xs text-slate-200 flex items-center gap-2"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="truncate">{d.name}</span>
                      </button>
                    ))
                  )}
                </div>
                <div className="p-3 border-t border-[#1f2b42] flex justify-end gap-2">
                  <button
                    onClick={() => setPickerOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setFolderDraft(pickerData.current);
                      sendControl('setConfig', { folderPath: pickerData.current });
                      setPickerOpen(false);
                      setTimeout(refreshFiles, 300);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
                  >
                    Select This Folder
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};