import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Badge,
  Check,
  Copy,
  DownloadCloud,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Monitor,
  MonitorPlay,
  Plus,
  Square,
  Subtitles,
  Trash2,
  Type,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  createDefaultAnimation,
  type BroadcastSyncMessage,
  type ElementType,
  type GraphicElement,
  type HymnalState,
  type OutputState,
} from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BROADCAST_FONTS } from '../../lib/fonts';
import { BroadcastStage } from '../monitors/BroadcastStage';
import { getChurchHymnalText } from '../../lib/churchHymnal';

const DEFAULT_ELEMENT_STYLE: any = {
  fillType: 'solid',
  fill: '#0f172a',
  textColor: '#ffffff',
  opacity: 1,
  borderRadius: 0,
  borderWidth: 0,
  borderColor: '#facc15',
  fontSize: 32,
  fontWeight: 700,
  fontFamily: 'Inter, system-ui, sans-serif',
  textAlign: 'center',
};

const DEFAULT_CHURCH_STYLE = {
  backgroundColor: '#090e1a',
  backgroundGradientEnd: '#04060c',
  showElements: true,
  syncDetailsFromMain: true,
  presentationFullscreen: true,
  bibleFontSize: 72,
  bibleTextColor: '#ffffff',
  bibleAccentColor: '#facc15',
  bibleShowQuotes: true,
  hymnalFontSize: 78,
  hymnalTextColor: '#ffffff',
  hymnalAccentColor: '#facc15',
  hymnalShowTitle: true,
  hymnalDisplayMode: 'sync',
  hymnalLinesCount: 4,
};

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const ChurchEditor: React.FC = () => {
  const [elements, setElements] = useState<GraphicElement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [churchStyle, setChurchStyle] = useState<any>(DEFAULT_CHURCH_STYLE);
  const [bible, setBible] = useState<any>(null);
  const [hymnal, setHymnal] = useState<HymnalState | null>(null);
  const [outputState, setOutputState] = useState<OutputState>({
    resolution: DEFAULT_SETTINGS.resolution,
    elements: [],
    activeStates: {},
    transition: { type: 'fade', duration: 0.5 },
    updatedAt: Date.now(),
  });
  const [previewMode, setPreviewMode] = useState<'auto' | 'bible' | 'hymnal' | 'elements'>('elements');
  const [copied, setCopied] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const persistElements = (next: GraphicElement[]) => {
    setElements(next);
    getStudioSocket().emit('church:setElements', next);
  };

  const updateStyle = (patch: Record<string, unknown>) => {
    setChurchStyle((prev: any) => ({ ...prev, ...patch }));
    getStudioSocket().emit('church:control', { action: 'setStyle', style: patch });
  };

  useEffect(() => {
    const socket = getStudioSocket();
    const onChurch = (cs: any) => cs && setChurchStyle({ ...DEFAULT_CHURCH_STYLE, ...cs });
    const onChurchEls = (els: GraphicElement[]) => Array.isArray(els) && setElements(els);
    const onBible = (b: any) => setBible(b);
    const onHymnal = (h: HymnalState) => setHymnal(h);
    const onBroadcast = (msg: BroadcastSyncMessage) => {
      if (msg.state) setOutputState(msg.state);
    };

    socket.on('church:sync', onChurch);
    socket.on('church:elements', onChurchEls);
    socket.on('bible:sync', onBible);
    socket.on('hymnal:sync', onHymnal);
    socket.on('broadcast:sync', onBroadcast);
    socket.emit('output:requestSync');

    fetch('/api/church/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setChurchStyle({ ...DEFAULT_CHURCH_STYLE, ...d })).catch(() => {});
    fetch('/api/church/elements').then((r) => (r.ok ? r.json() : null)).then((d) => d && Array.isArray(d.elements) && setElements(d.elements)).catch(() => {});
    fetch('/api/bible/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setBible(d)).catch(() => {});
    fetch('/api/hymnal/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setHymnal(d as HymnalState)).catch(() => {});
    fetch('/api/output/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setOutputState(d as OutputState)).catch(() => {});

    return () => {
      socket.off('church:sync', onChurch);
      socket.off('church:elements', onChurchEls);
      socket.off('bible:sync', onBible);
      socket.off('hymnal:sync', onHymnal);
      socket.off('broadcast:sync', onBroadcast);
    };
  }, []);

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const box = stageRef.current;
      if (!box) return;
      const scale = 1920 / Math.max(1, box.getBoundingClientRect().width);
      const dx = (e.clientX - drag.startX) * scale;
      const dy = (e.clientY - drag.startY) * scale;
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== drag.id) return el;
          if (drag.mode === 'move') {
            return { ...el, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) };
          }
          return {
            ...el,
            width: Math.max(40, Math.round(drag.origW + dx)),
            height: Math.max(30, Math.round(drag.origH + dy)),
          };
        })
      );
    };
    const onUp = () => {
      setElements((cur) => {
        getStudioSocket().emit('church:setElements', cur);
        return cur;
      });
      setDrag(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag]);

  const addElement = (type: ElementType) => {
    const zIndex = elements.length + 1;
    const base: GraphicElement = {
      id: uid('church'),
      name: `${type.replace('_', ' ')} ${elements.length + 1}`,
      type,
      visible: true,
      locked: false,
      zIndex,
      x: 160,
      y: 120,
      width: 420,
      height: 90,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      anchorX: 0,
      anchorY: 0,
      style: { ...DEFAULT_ELEMENT_STYLE },
      animation: createDefaultAnimation(),
    };
    if (type === 'text') {
      base.name = 'Church Text';
      base.text = 'WELCOME TO WORSHIP';
      base.x = 610;
      base.y = 80;
      base.width = 700;
      base.height = 90;
      base.style = { ...DEFAULT_ELEMENT_STYLE, fillType: 'transparent', fill: 'transparent', textColor: '#ffffff', fontSize: 52, fontWeight: 800, textAlign: 'center' };
    } else if (type === 'shape') {
      base.name = 'Background Box';
      base.x = 120;
      base.y = 800;
      base.width = 1680;
      base.height = 180;
      base.style = { ...DEFAULT_ELEMENT_STYLE, fill: '#0f172a', opacity: 0.85, borderRadius: 16, borderColor: '#facc15', borderWidth: 2 };
    } else if (type === 'badge') {
      base.name = 'Church Badge';
      base.text = 'DIVINE WORSHIP';
      base.x = 80;
      base.y = 60;
      base.width = 360;
      base.height = 68;
      base.style = { ...DEFAULT_ELEMENT_STYLE, fill: '#0f172a', textColor: '#facc15', fontSize: 24, fontWeight: 800, borderRadius: 10, borderColor: '#facc15', borderWidth: 2 };
    } else if (type === 'lower_third') {
      base.name = 'Church Lower Third';
      base.x = 120;
      base.y = 820;
      base.width = 900;
      base.height = 140;
      base.lowerThird = {
        title: 'PASTOR NAME',
        subtitle: 'Morning Message',
        primaryColor: '#0f172a',
        secondaryColor: '#1e293b',
        accentColor: '#facc15',
        textColor: '#ffffff',
        variant: 'tv-headline',
      };
    } else if (type === 'presentation_frame') {
      base.name = 'Fullscreen Presentation Frame';
      base.x = 0;
      base.y = 0;
      base.width = 1920;
      base.height = 1080;
      base.zIndex = 0;
      base.style = { ...DEFAULT_ELEMENT_STYLE, fill: '#000000', borderRadius: 0, borderWidth: 0 };
    } else if (type === 'logo') {
      base.name = 'Church Logo';
      base.x = 1680;
      base.y = 60;
      base.width = 160;
      base.height = 160;
      base.style = { ...DEFAULT_ELEMENT_STYLE, fillType: 'transparent', fill: 'transparent' };
    }
    const next = [...elements, base];
    persistElements(next);
    setSelectedId(base.id);
  };

  const copyFromMainLayout = () => {
    const cloned = JSON.parse(JSON.stringify(outputState.elements ?? [])) as GraphicElement[];
    if (cloned.length === 0) return;
    persistElements(cloned.map((el) => ({ ...el, sourceId: el.id, id: uid('ch') } as any)));
    setSelectedId(null);
  };

  const updateSelected = (patch: Partial<GraphicElement>) => {
    if (!selectedId) return;
    const next = elements.map((el) => (el.id === selectedId ? { ...el, ...patch } : el));
    persistElements(next);
  };

  const updateSelectedStyle = (patch: Record<string, unknown>) => {
    if (!selectedId) return;
    const next = elements.map((el) =>
      el.id === selectedId ? { ...el, style: { ...el.style, ...patch } } : el
    );
    persistElements(next);
  };

  const updateSelectedLT = (patch: Record<string, unknown>) => {
    if (!selectedId) return;
    const next = elements.map((el) =>
      el.id === selectedId && el.lowerThird
        ? { ...el, lowerThird: { ...el.lowerThird, ...patch } }
        : el
    );
    persistElements(next);
  };

  const selected = elements.find((el) => el.id === selectedId) ?? null;

  const displayElements: GraphicElement[] = elements.map((ch) => {
    if (churchStyle.syncDetailsFromMain === false) return ch;
    const srcId = (ch as any).sourceId as string | undefined;
    const mainEls = outputState.elements ?? [];
    const match =
      (srcId ? mainEls.find((m) => m.id === srcId) : undefined) ??
      mainEls.find((m) => m.type === ch.type && m.name === ch.name);
    if (!match) return ch;
    const isCaptureFrame = ch.type === 'presentation_frame' || ch.type === 'slideshow_frame';
    return {
      ...ch,
      ...(isCaptureFrame ? { id: match.id } : {}),
      text: match.text ?? ch.text,
      src: match.src ?? ch.src,
      svgContent: match.svgContent ?? ch.svgContent,
      lowerThird:
        ch.lowerThird && match.lowerThird
          ? {
              ...ch.lowerThird,
              title: match.lowerThird.title,
              subtitle: match.lowerThird.subtitle,
              channelLabel: ch.lowerThird.channelLabel ?? match.lowerThird.channelLabel,
              liveBadgeText: ch.lowerThird.liveBadgeText ?? match.lowerThird.liveBadgeText,
            }
          : ch.lowerThird,
    };
  });

  const activeStatesMap: OutputState['activeStates'] = Object.fromEntries(
    displayElements.map((el) => [
      el.id,
      { target: el.visible ? 'VISIBLE' : 'HIDDEN', seq: 1, updatedAt: Date.now() },
    ])
  );

  const showSampleBible =
    previewMode === 'bible' ||
    (previewMode === 'auto' && Boolean(bible?.displayEnabled && bible?.activeText?.trim()));
  const showSampleHymnal =
    previewMode === 'hymnal' ||
    (previewMode === 'auto' &&
      !showSampleBible &&
      Boolean(hymnal?.powerEnabled && hymnal?.displayEnabled && hymnal?.activeText?.trim()));

  const churchUrl = `${window.location.origin}/church-output`;

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden text-xs">
      {/* Left: Elements Layers List */}
      <div className="lg:col-span-2 bg-[#101622] border border-[#1f2b42] rounded-xl p-2.5 flex flex-col gap-2 overflow-hidden">
        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
          Church Layers ({elements.length})
        </div>
        <label className="flex items-center gap-1.5 px-1 text-[10px] text-slate-300 cursor-pointer" title="When ON, live text, names, titles, logos, and show/hide triggers stay in sync with Livestream while keeping Church View's own colors, size, fonts, and position.">
          <input
            type="checkbox"
            checked={churchStyle.syncDetailsFromMain !== false}
            onChange={(e) => updateStyle({ syncDetailsFromMain: e.target.checked })}
            className="accent-emerald-500"
          />
          <span>Sync live details, keep style</span>
        </label>
        <button
          type="button"
          onClick={copyFromMainLayout}
          className="w-full py-1.5 px-2 rounded bg-blue-600/80 hover:bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center gap-1"
          title="Copy all current elements from the main livestream layout"
        >
          <DownloadCloud className="w-3.5 h-3.5" />
          Copy from Main
        </button>
        <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
          {elements.length === 0 ? (
            <div className="text-[10px] text-slate-500 text-center py-6">
              Empty — click &quot;Copy from Main&quot; or add elements above.
            </div>
          ) : (
            [...elements]
              .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))
              .map((el) => (
                <div
                  key={el.id}
                  onClick={() => setSelectedId(el.id)}
                  className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded border cursor-pointer text-[10px] ${
                    selectedId === el.id
                      ? 'bg-emerald-600/25 border-emerald-400 text-white'
                      : 'bg-[#161e2e] border-[#283652] text-slate-300 hover:bg-[#1e293d]'
                  }`}
                >
                  <span className="truncate flex-1">{el.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      persistElements(
                        elements.map((x) => (x.id === el.id ? { ...x, visible: !x.visible } : x))
                      );
                    }}
                    className="opacity-70 hover:opacity-100"
                  >
                    {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-500" />}
                  </button>
                </div>
              ))
          )}
        </div>
        {elements.length > 0 && (
          <button
            type="button"
            onClick={() => {
              persistElements([]);
              setSelectedId(null);
            }}
            className="w-full py-1 rounded bg-red-900/40 hover:bg-red-800/50 border border-red-800/60 text-red-300 text-[10px]"
          >
            Clear All Church Layers
          </button>
        )}
      </div>

      {/* Center: Toolbar + Interactive Drag-and-Drop 16:9 Canvas */}
      <div className="lg:col-span-7 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 flex flex-col gap-2.5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-xs font-bold text-white flex items-center gap-1 mr-1">
              <Monitor className="w-3.5 h-3.5 text-emerald-400" />
              Church Editor
            </span>
            {([
              { type: 'text', label: 'Text', icon: Type },
              { type: 'shape', label: 'Shape', icon: Square },
              { type: 'badge', label: 'Badge', icon: Badge },
              { type: 'lower_third', label: 'Lower 3rd', icon: Subtitles },
              { type: 'logo', label: 'Logo', icon: ImageIcon },
              { type: 'presentation_frame', label: 'OBS Frame', icon: MonitorPlay },
            ] as const).map((b) => {
              const Icon = b.icon;
              return (
                <button
                  key={b.type}
                  type="button"
                  onClick={() => addElement(b.type)}
                  className="px-2 py-1 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-[10px] text-slate-200 flex items-center gap-1"
                >
                  <Plus className="w-2.5 h-2.5 text-emerald-400" />
                  <Icon className="w-3 h-3" />
                  {b.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1">
            {(['elements', 'live', 'bible', 'hymnal'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPreviewMode(m === 'live' ? 'auto' : m)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                  (previewMode === 'auto' && m === 'live') || previewMode === m
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#161e2e] border-[#283652] text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive 1920x1080 Sanctuary Stage */}
        <div
          ref={stageRef}
          onClick={() => setSelectedId(null)}
          className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#283652] shadow-2xl my-auto select-none"
          style={{ containerType: 'inline-size' }}
        >
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: '1920px',
              height: '1080px',
              transform: 'scale(calc(100cqw / 1920px))',
              background: `radial-gradient(circle at 50% 42%, ${churchStyle.backgroundColor ?? '#090e1a'} 0%, ${churchStyle.backgroundGradientEnd ?? '#04060c'} 100%)`,
            }}
          >
            {/* Rendered Broadcast Stage Preview */}
            <div className="absolute inset-0 pointer-events-none">
              <BroadcastStage
                elements={displayElements}
                resolution={outputState.resolution}
                activeStates={activeStatesMap}
                mode="output"
                forcedScale={1}
                transparent
              />
            </div>

            {/* Interactive Drag / Resize Hitboxes */}
            {elements.map((el) => {
              const isSel = el.id === selectedId;
              return (
                <div
                  key={`hit-${el.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(el.id);
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setSelectedId(el.id);
                    setDrag({
                      id: el.id,
                      mode: 'move',
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: el.x,
                      origY: el.y,
                      origW: el.width,
                      origH: el.height,
                    });
                  }}
                  style={{
                    left: `${el.x}px`,
                    top: `${el.y}px`,
                    width: `${el.width}px`,
                    height: `${el.height}px`,
                    zIndex: (el.zIndex ?? 1) + 50,
                  }}
                  className={`absolute cursor-move ${
                    isSel ? 'ring-4 ring-emerald-400' : 'hover:ring-2 hover:ring-emerald-400/50'
                  }`}
                >
                  {isSel && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        setDrag({
                          id: el.id,
                          mode: 'resize',
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: el.x,
                          origY: el.y,
                          origW: el.width,
                          origH: el.height,
                        });
                      }}
                      className="absolute -right-4 -bottom-4 w-8 h-8 rounded-full bg-emerald-400 border-2 border-black cursor-nwse-resize shadow-lg"
                    />
                  )}
                </div>
              );
            })}

            {/* Optional Bible / Hymnal overlay preview */}
            {showSampleBible && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-20 text-center">
                <div
                  className="font-bold whitespace-pre-line leading-tight"
                  style={{
                    fontSize: `${churchStyle.bibleFontSize ?? 72}px`,
                    color: churchStyle.bibleTextColor ?? '#ffffff',
                    textShadow: '0 6px 28px rgba(0,0,0,0.88)',
                  }}
                >
                  {bible?.activeText || 'For God so loved the world...'}
                </div>
                <div
                  className="mt-6 uppercase tracking-[0.22em] font-bold"
                  style={{
                    fontSize: `${Math.max(24, Math.round((churchStyle.bibleFontSize ?? 72) * 0.44))}px`,
                    color: churchStyle.bibleAccentColor ?? '#facc15',
                  }}
                >
                  {bible?.activeReference || 'John 3:16 (KJV)'}
                </div>
              </div>
            )}

            {showSampleHymnal && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-20 text-center">
                <div
                  className="font-bold whitespace-pre-line leading-snug"
                  style={{
                    fontSize: `${churchStyle.hymnalFontSize ?? 78}px`,
                    color: churchStyle.hymnalTextColor ?? '#ffffff',
                    textShadow: '0 6px 28px rgba(0,0,0,0.88)',
                  }}
                >
                  {getChurchHymnalText(hymnal, churchStyle) || 'Amazing grace, how sweet the sound'}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[#0d1320] border border-[#283652] rounded-lg px-2.5 py-1.5">
          <span className="text-[10px] font-bold text-emerald-400 uppercase shrink-0">/church-output</span>
          <input readOnly value={churchUrl} className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] font-mono text-emerald-300" />
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(churchUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1"
            title="Copy /church-output URL to feed into OBS Studio Browser Source"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy for OBS'}
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch('/api/church/open-projector', { method: 'POST' });
                const data = await res.json();
                if (!data?.ok) {
                  window.open(churchUrl, 'OBSChurchProjector', 'popup=yes,width=1280,height=720');
                }
              } catch {
                window.open(churchUrl, 'OBSChurchProjector', 'popup=yes,width=1280,height=720');
              }
            }}
            className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold flex items-center gap-1"
            title="Open frameless fullscreen window directly for the Church Projector (double-click or press F to toggle fullscreen)"
          >
            <Monitor className="w-3.5 h-3.5" />
            Open Projector
          </button>
        </div>
      </div>

      {/* Right: Full Element Inspector (or Sanctuary Background / Bible / Lyrics when none selected) */}
      <div className="lg:col-span-3 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 space-y-2.5 overflow-y-auto">
        {selected ? (
          <>
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 truncate">
                Edit Element
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateSelected({ zIndex: (selected.zIndex ?? 1) + 1 })}
                  className="p-1 rounded bg-[#161e2e] border border-[#283652] text-slate-300"
                  title="Bring Forward"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => updateSelected({ zIndex: Math.max(0, (selected.zIndex ?? 1) - 1) })}
                  className="p-1 rounded bg-[#161e2e] border border-[#283652] text-slate-300"
                  title="Send Backward"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    persistElements(elements.filter((el) => el.id !== selected.id));
                    setSelectedId(null);
                  }}
                  className="p-1 rounded bg-red-900/50 border border-red-700/60 text-red-300"
                  title="Delete Element"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            <input
              value={selected.name}
              onChange={(e) => updateSelected({ name: e.target.value })}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] text-white"
            />

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <label className="block text-slate-400">
                X <input type="number" value={selected.x} onChange={(e) => updateSelected({ x: Number(e.target.value) })} className="w-full bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-white font-mono" />
              </label>
              <label className="block text-slate-400">
                Y <input type="number" value={selected.y} onChange={(e) => updateSelected({ y: Number(e.target.value) })} className="w-full bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-white font-mono" />
              </label>
              <label className="block text-slate-400">
                Width <input type="number" value={selected.width} onChange={(e) => updateSelected({ width: Number(e.target.value) })} className="w-full bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-white font-mono" />
              </label>
              <label className="block text-slate-400">
                Height <input type="number" value={selected.height} onChange={(e) => updateSelected({ height: Number(e.target.value) })} className="w-full bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-white font-mono" />
              </label>
            </div>

            {(selected.type === 'shape' || selected.type === 'badge') && (
              <label className="block text-[10px] text-slate-400 pt-2 border-t border-[#1f2b42]">
                Background Shape
                <select
                  value={(selected.style as any).shapeType ?? 'rectangle'}
                  onChange={(e) => updateSelectedStyle({ shapeType: e.target.value })}
                  className="w-full mt-0.5 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white text-[11px]"
                >
                  <option value="rectangle">Rectangle</option>
                  <option value="pill">Pill</option>
                  <option value="parallelogram">Parallelogram</option>
                  <option value="accent_bar">Accent Bar</option>
                  <option value="triangle">Triangle</option>
                  <option value="diamond">Diamond</option>
                  <option value="hexagon">Hexagon</option>
                  <option value="star">Star</option>
                  <option value="cross">Cross</option>
                </select>
              </label>
            )}

            {(selected.type === 'text' || selected.type === 'badge') && (
              <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
                <label className="block text-[10px] text-slate-400">
                  Text Content
                  <input value={selected.text ?? ''} onChange={(e) => updateSelected({ text: e.target.value })} className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white text-[11px]" />
                </label>
                <select
                  value={selected.style.fontFamily ?? 'Inter, system-ui, sans-serif'}
                  onChange={(e) => updateSelectedStyle({ fontFamily: e.target.value })}
                  className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                >
                  {BROADCAST_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
                <label className="block text-[10px] text-slate-400">
                  Font Size ({selected.style.fontSize ?? 32}px)
                  <input type="range" min={14} max={140} value={selected.style.fontSize ?? 32} onChange={(e) => updateSelectedStyle({ fontSize: Number(e.target.value) })} className="w-full accent-emerald-500" />
                </label>
              </div>
            )}

            {selected.type === 'lower_third' && selected.lowerThird && (() => {
              const liveMatch = displayElements.find((d) => d.id === selected.id)?.lowerThird ?? selected.lowerThird;
              const synced = churchStyle.syncDetailsFromMain !== false;
              return (
                <div className="space-y-2 pt-2 border-t border-[#1f2b42] text-[10px]">
                  <div className="text-[10px] font-bold uppercase text-amber-400">
                    Lower Third Shape &amp; Style
                  </div>
                  <label className="block text-slate-400">
                    Background Shape / Variant
                    <select
                      value={selected.lowerThird.variant ?? 'tv-headline'}
                      onChange={(e) => updateSelectedLT({ variant: e.target.value })}
                      className="w-full mt-0.5 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white text-[11px]"
                    >
                      <option value="tv-headline">TV Headline (Slanted)</option>
                      <option value="tv-live-ticker">TV Live Ticker (Slanted)</option>
                      <option value="tv-channel-split">TV Channel Split</option>
                      <option value="modern">Modern Bar</option>
                      <option value="pill">Rounded Pill</option>
                      <option value="glass">Glassmorphic Card</option>
                      <option value="card">Solid Card</option>
                      <option value="ribbon">Broadcast Ribbon</option>
                      <option value="split">Split Two-Tone</option>
                      <option value="bold">Bold Block</option>
                      <option value="clean">Clean Minimal</option>
                      <option value="minimal">Thin Line</option>
                      <option value="accent-bar">Accent Bar</option>
                    </select>
                  </label>
                  <div className="bg-[#0d1320] border border-[#1f2b42] rounded-lg p-2.5 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                      TV Broadcast Controls
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-200">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selected.lowerThird.showLiveBadge)}
                          onChange={(e) => updateSelectedLT({ showLiveBadge: e.target.checked })}
                          className="accent-cyan-500 w-3.5 h-3.5"
                        />
                        LIVE Badge
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selected.lowerThird.showClock)}
                          onChange={(e) => updateSelectedLT({ showClock: e.target.checked })}
                          className="accent-cyan-500 w-3.5 h-3.5"
                        />
                        Live Clock
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-slate-400">
                        Badge Text
                        <input
                          value={selected.lowerThird.liveBadgeText ?? 'LIVE'}
                          onChange={(e) => updateSelectedLT({ liveBadgeText: e.target.value })}
                          placeholder="LIVE"
                          className="w-full mt-0.5 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white text-[11px]"
                        />
                      </label>
                      <label className="block text-slate-400">
                        Channel Label
                        <input
                          value={selected.lowerThird.channelLabel ?? 'CHANNEL'}
                          onChange={(e) => updateSelectedLT({ channelLabel: e.target.value })}
                          placeholder="CHANNEL"
                          className="w-full mt-0.5 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white text-[11px]"
                        />
                      </label>
                    </div>
                    <label className="block text-slate-400">
                      Slant Angle ({selected.lowerThird.skewAngle ?? -24}°)
                      <input
                        type="range"
                        min={-36}
                        max={0}
                        value={selected.lowerThird.skewAngle ?? -24}
                        onChange={(e) => updateSelectedLT({ skewAngle: Number(e.target.value) })}
                        className="w-full accent-cyan-500"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex flex-col text-slate-400">Primary BG<input type="color" value={selected.lowerThird.primaryColor} onChange={(e) => updateSelectedLT({ primaryColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                    <label className="flex flex-col text-slate-400">Secondary BG<input type="color" value={selected.lowerThird.secondaryColor ?? '#1e293b'} onChange={(e) => updateSelectedLT({ secondaryColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                    <label className="flex flex-col text-slate-400">Accent<input type="color" value={selected.lowerThird.accentColor} onChange={(e) => updateSelectedLT({ accentColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                    <label className="flex flex-col text-slate-400">Text Color<input type="color" value={selected.lowerThird.textColor} onChange={(e) => updateSelectedLT({ textColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                  </div>
                  <div className="pt-1 border-t border-[#1f2b42] space-y-1">
                    <div className="text-[9px] text-slate-400 uppercase font-semibold">
                      {synced ? 'Live Details (Synced from Livestream)' : 'Details (Local Override)'}
                    </div>
                    <input
                      value={liveMatch.title}
                      readOnly={synced}
                      onChange={(e) => updateSelectedLT({ title: e.target.value })}
                      className={`w-full bg-[#0d1320] border border-[#283652] rounded px-2 py-1 text-white ${synced ? 'opacity-70 cursor-not-allowed' : ''}`}
                    />
                    <input
                      value={liveMatch.subtitle}
                      readOnly={synced}
                      onChange={(e) => updateSelectedLT({ subtitle: e.target.value })}
                      className={`w-full bg-[#0d1320] border border-[#283652] rounded px-2 py-1 text-white ${synced ? 'opacity-70 cursor-not-allowed' : ''}`}
                    />
                  </div>
                </div>
              );
            })()}

            {selected.type === 'logo' && (
              <label className="block text-[10px] text-slate-400 pt-2 border-t border-[#1f2b42]">
                Image / GIF URL
                <input value={selected.src ?? ''} onChange={(e) => updateSelected({ src: e.target.value })} placeholder="/uploads/..." className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-white font-mono text-[10px]" />
              </label>
            )}

            <div className="space-y-1.5 pt-2 border-t border-[#1f2b42] text-[10px]">
              <div className="grid grid-cols-3 gap-1">
                <label className="flex flex-col text-slate-400">Fill<input type="color" value={selected.style.fill?.startsWith('#') ? selected.style.fill : '#0f172a'} onChange={(e) => updateSelectedStyle({ fill: e.target.value, fillType: 'solid' })} className="w-full h-6 rounded border border-[#283652]" /></label>
                <label className="flex flex-col text-slate-400">Text<input type="color" value={selected.style.textColor ?? '#ffffff'} onChange={(e) => updateSelectedStyle({ textColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                <label className="flex flex-col text-slate-400">Border<input type="color" value={selected.style.borderColor ?? '#facc15'} onChange={(e) => updateSelectedStyle({ borderColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
              </div>
              <label className="block text-slate-400">
                Opacity ({Math.round((selected.style.opacity ?? 1) * 100)}%)
                <input type="range" min={0} max={1} step={0.05} value={selected.style.opacity ?? 1} onChange={(e) => updateSelectedStyle({ opacity: Number(e.target.value) })} className="w-full accent-emerald-500" />
              </label>
              <label className="block text-slate-400">
                Border Width ({selected.style.borderWidth ?? 0}px)
                <input type="range" min={0} max={16} value={selected.style.borderWidth ?? 0} onChange={(e) => updateSelectedStyle({ borderWidth: Number(e.target.value) })} className="w-full accent-emerald-500" />
              </label>
              <label className="block text-slate-400">
                Corner Radius ({selected.style.borderRadius ?? 0}px)
                <input type="range" min={0} max={80} value={selected.style.borderRadius ?? 0} onChange={(e) => updateSelectedStyle({ borderRadius: Number(e.target.value) })} className="w-full accent-emerald-500" />
              </label>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Sanctuary Style (No Element Selected)
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
              <label className="flex flex-col gap-0.5">BG Center<input type="color" value={churchStyle.backgroundColor ?? '#090e1a'} onChange={(e) => updateStyle({ backgroundColor: e.target.value })} className="w-full h-7 rounded border border-[#283652]" /></label>
              <label className="flex flex-col gap-0.5">BG Edge<input type="color" value={churchStyle.backgroundGradientEnd ?? '#04060c'} onChange={(e) => updateStyle({ backgroundGradientEnd: e.target.value })} className="w-full h-7 rounded border border-[#283652]" /></label>
            </div>
            <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
              <div className="text-[10px] font-bold uppercase text-amber-400">Bible (Church View)</div>
              <label className="block text-[10px] text-slate-400">
                Size ({churchStyle.bibleFontSize ?? 72}px)
                <input type="range" min={32} max={130} value={churchStyle.bibleFontSize ?? 72} onChange={(e) => updateStyle({ bibleFontSize: Number(e.target.value) })} className="w-full accent-amber-500" />
              </label>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                <label className="flex flex-col">Text<input type="color" value={churchStyle.bibleTextColor ?? '#ffffff'} onChange={(e) => updateStyle({ bibleTextColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                <label className="flex flex-col">Ref<input type="color" value={churchStyle.bibleAccentColor ?? '#facc15'} onChange={(e) => updateStyle({ bibleAccentColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
              <div className="text-[10px] font-bold uppercase text-blue-400">Lyrics (Church View)</div>
              <div className="space-y-1">
                <div className="text-[10px] text-slate-400">Display Mode</div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'sync', label: 'Livestream' },
                    { id: 'lines', label: 'Lines' },
                    { id: 'stanza', label: 'Stanza' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ hymnalDisplayMode: opt.id })}
                      className={`py-1 px-1 rounded text-[9px] font-bold border ${
                        (churchStyle.hymnalDisplayMode ?? 'sync') === opt.id
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-[#161e2e] border-[#283652] text-slate-300 hover:bg-[#1e293d]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {(churchStyle.hymnalDisplayMode ?? 'sync') === 'lines' && (
                <label className="block text-[10px] text-slate-400">
                  Lines to Show ({churchStyle.hymnalLinesCount ?? 4})
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={churchStyle.hymnalLinesCount ?? 4}
                    onChange={(e) => updateStyle({ hymnalLinesCount: Number(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </label>
              )}
              <label className="block text-[10px] text-slate-400">
                Size ({churchStyle.hymnalFontSize ?? 78}px)
                <input type="range" min={32} max={130} value={churchStyle.hymnalFontSize ?? 78} onChange={(e) => updateStyle({ hymnalFontSize: Number(e.target.value) })} className="w-full accent-blue-500" />
              </label>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
                <label className="flex flex-col">Text<input type="color" value={churchStyle.hymnalTextColor ?? '#ffffff'} onChange={(e) => updateStyle({ hymnalTextColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
                <label className="flex flex-col">Title<input type="color" value={churchStyle.hymnalAccentColor ?? '#facc15'} onChange={(e) => updateStyle({ hymnalAccentColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
              </div>
            </div>
            <div className="text-[10px] text-slate-500 pt-2 border-t border-[#1f2b42]">
              Tip: Click any element on the canvas (or click &quot;Copy from Main&quot;) to drag, resize, recolor, or edit it independently for the church projector.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
