import React, { useEffect, useState } from 'react';
import { Check, Copy, Monitor, RotateCcw } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type BroadcastSyncMessage,
  type HymnalState,
  type OutputState,
} from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BroadcastStage } from '../monitors/BroadcastStage';

const DEFAULT_CHURCH_STYLE = {
  backgroundColor: '#090e1a',
  backgroundGradientEnd: '#04060c',
  showElements: true,
  presentationFullscreen: true,
  elementsScale: 1.0,
  elementsOffsetY: 0,
  elementsTheme: 'sanctuary_gold' as 'none' | 'sanctuary_gold' | 'high_contrast_white' | 'dark_minimal',
  bibleFontSize: 72,
  bibleTextColor: '#ffffff',
  bibleAccentColor: '#facc15',
  bibleShowQuotes: true,
  hymnalFontSize: 78,
  hymnalTextColor: '#ffffff',
  hymnalAccentColor: '#facc15',
  hymnalShowTitle: true,
};

export const ChurchEditor: React.FC = () => {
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
  const [previewMode, setPreviewMode] = useState<'auto' | 'bible' | 'hymnal' | 'elements'>('auto');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const socket = getStudioSocket();
    const onChurch = (cs: any) => cs && setChurchStyle({ ...DEFAULT_CHURCH_STYLE, ...cs });
    const onBible = (b: any) => setBible(b);
    const onHymnal = (h: HymnalState) => setHymnal(h);
    const onBroadcast = (msg: BroadcastSyncMessage) => {
      if (msg.state) setOutputState(msg.state);
    };

    socket.on('church:sync', onChurch);
    socket.on('bible:sync', onBible);
    socket.on('hymnal:sync', onHymnal);
    socket.on('broadcast:sync', onBroadcast);
    socket.emit('output:requestSync');

    fetch('/api/church/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setChurchStyle({ ...DEFAULT_CHURCH_STYLE, ...d })).catch(() => {});
    fetch('/api/bible/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setBible(d)).catch(() => {});
    fetch('/api/hymnal/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setHymnal(d as HymnalState)).catch(() => {});
    fetch('/api/output/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setOutputState(d as OutputState)).catch(() => {});

    return () => {
      socket.off('church:sync', onChurch);
      socket.off('bible:sync', onBible);
      socket.off('hymnal:sync', onHymnal);
      socket.off('broadcast:sync', onBroadcast);
    };
  }, []);

  const updateStyle = (patch: Record<string, unknown>) => {
    setChurchStyle((prev: any) => ({ ...prev, ...patch }));
    getStudioSocket().emit('church:control', { action: 'setStyle', style: patch });
  };

  const resetStyle = () => {
    setChurchStyle(DEFAULT_CHURCH_STYLE);
    getStudioSocket().emit('church:control', { action: 'reset' });
  };

  const resW = outputState.resolution?.width ?? 1920;
  const resH = outputState.resolution?.height ?? 1080;

  const presentationElements = outputState.elements
    .filter((el) => el.type === 'presentation_frame' || el.type === 'slideshow_frame')
    .map((el) =>
      churchStyle.presentationFullscreen !== false
        ? { ...el, x: 0, y: 0, width: resW, height: resH, rotation: 0, opacity: 1, style: { ...el.style, borderRadius: 0, borderWidth: 0 } }
        : el
    );

  const otherElements =
    churchStyle.showElements !== false
      ? outputState.elements
          .filter((el) => el.type !== 'presentation_frame' && el.type !== 'slideshow_frame')
          .map((el) => {
            if (el.type === 'lower_third' && el.lowerThird) {
              if (churchStyle.elementsTheme === 'sanctuary_gold') {
                return { ...el, lowerThird: { ...el.lowerThird, primaryColor: '#0f172a', secondaryColor: '#1e293b', accentColor: '#facc15', textColor: '#ffffff' } };
              }
              if (churchStyle.elementsTheme === 'high_contrast_white') {
                return { ...el, lowerThird: { ...el.lowerThird, primaryColor: '#ffffff', secondaryColor: '#f1f5f9', accentColor: '#1d4ed8', textColor: '#0f172a' } };
              }
              if (churchStyle.elementsTheme === 'dark_minimal') {
                return { ...el, lowerThird: { ...el.lowerThird, primaryColor: '#000000', secondaryColor: '#111827', accentColor: '#e5e7eb', textColor: '#ffffff' } };
              }
            }
            return el;
          })
      : [];

  const showSampleBible = previewMode === 'bible' || (previewMode === 'auto' && Boolean(bible?.displayEnabled && bible?.activeText?.trim()));
  const showSampleHymnal = previewMode === 'hymnal' || (previewMode === 'auto' && !showSampleBible && Boolean(hymnal?.powerEnabled && hymnal?.displayEnabled && hymnal?.activeText?.trim()));

  const bibleText = bible?.activeText?.trim() || 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.';
  const bibleRef = bible?.activeReference || 'John 3:16 (KJV)';
  const hymnalText = hymnal?.activeText?.trim() || 'Amazing grace, how sweet the sound\nThat saved a wretch like me';
  const hymnalTitle = hymnal?.selectedTitle || '#103 Amazing Grace';

  const churchUrl = `${window.location.origin}/church-output`;

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden text-xs">
      {/* Left/Main: Live 16:9 Church Display Preview */}
      <div className="lg:col-span-8 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 flex flex-col gap-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Monitor className="w-4 h-4 text-emerald-400" />
            Church Display Graphics Editor
          </div>
          <div className="flex items-center gap-1.5">
            {([
              { id: 'auto', label: 'Live' },
              { id: 'bible', label: 'Test Bible' },
              { id: 'hymnal', label: 'Test Lyrics' },
              { id: 'elements', label: 'Elements Only' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPreviewMode(m.id)}
                className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                  previewMode === m.id
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#161e2e] border-[#283652] text-slate-300 hover:bg-[#1e293d]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* True-to-scale 16:9 Virtual 1920x1080 Sanctuary Monitor */}
        <div
          className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#283652] shadow-2xl my-auto"
          style={{ containerType: 'inline-size' }}
        >
          <div
            className="absolute top-0 left-0 origin-top-left flex flex-col items-center justify-center px-20 py-16 text-center"
            style={{
              width: '1920px',
              height: '1080px',
              transform: 'scale(calc(100cqw / 1920px))',
              background: `radial-gradient(circle at 50% 42%, ${churchStyle.backgroundColor ?? '#090e1a'} 0%, ${churchStyle.backgroundGradientEnd ?? '#04060c'} 100%)`,
            }}
          >
            {presentationElements.length > 0 && (
              <div className="absolute inset-0 z-0 pointer-events-none">
                <BroadcastStage
                  elements={presentationElements}
                  resolution={outputState.resolution}
                  activeStates={outputState.activeStates}
                  mode="output"
                  transparent
                />
              </div>
            )}

            {otherElements.length > 0 && (
              <div
                className="absolute inset-0 z-10 pointer-events-none origin-bottom"
                style={{
                  transform: `translate3d(0, ${churchStyle.elementsOffsetY ?? 0}px, 0) scale(${churchStyle.elementsScale ?? 1})`,
                }}
              >
                <BroadcastStage
                  elements={otherElements}
                  resolution={outputState.resolution}
                  activeStates={outputState.activeStates}
                  mode="output"
                  transparent
                />
              </div>
            )}

            {showSampleBible && (
              <div className="relative z-20 max-w-[1680px] w-full flex flex-col items-center justify-center">
                <div
                  className="font-bold whitespace-pre-line leading-tight tracking-tight"
                  style={{
                    fontSize: `${churchStyle.bibleFontSize ?? 72}px`,
                    color: churchStyle.bibleTextColor ?? '#ffffff',
                    fontFamily: bible?.style?.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                    textShadow: '0 6px 28px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.92)',
                  }}
                >
                  {churchStyle.bibleShowQuotes !== false ? `\u201C${bibleText}\u201D` : bibleText}
                </div>
                <div
                  className="mt-8 uppercase tracking-[0.22em] font-bold"
                  style={{
                    fontSize: `${Math.max(24, Math.round((churchStyle.bibleFontSize ?? 72) * 0.44))}px`,
                    color: churchStyle.bibleAccentColor ?? '#facc15',
                    textShadow: '0 4px 16px rgba(0,0,0,0.88)',
                  }}
                >
                  {bibleRef}
                </div>
              </div>
            )}

            {showSampleHymnal && (
              <div className="relative z-20 max-w-[1720px] w-full flex flex-col items-center justify-center">
                {churchStyle.hymnalShowTitle !== false && (
                  <div
                    className="mb-8 uppercase tracking-[0.25em] font-bold text-3xl"
                    style={{ color: churchStyle.hymnalAccentColor ?? '#facc15', textShadow: '0 4px 14px rgba(0,0,0,0.88)' }}
                  >
                    {hymnalTitle}
                  </div>
                )}
                <div
                  className="font-bold whitespace-pre-line leading-snug"
                  style={{
                    fontSize: `${churchStyle.hymnalFontSize ?? 78}px`,
                    color: churchStyle.hymnalTextColor ?? '#ffffff',
                    fontFamily: hymnal?.style?.fontFamily ?? 'Inter, system-ui, sans-serif',
                    textShadow: '0 6px 28px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.92)',
                  }}
                >
                  {hymnalText}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[#0d1320] border border-[#283652] rounded-lg px-2.5 py-1.5">
          <span className="text-[10px] font-bold text-emerald-400 uppercase shrink-0">Church Output URL</span>
          <input readOnly value={churchUrl} className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] font-mono text-emerald-300" />
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(churchUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Right: Independent Church Display Styling Controls */}
      <div className="lg:col-span-4 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 space-y-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            Separate Church View Style
          </div>
          <button
            type="button"
            onClick={resetStyle}
            className="px-2 py-1 rounded bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-[10px] text-slate-300 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>

        {/* Sanctuary Background */}
        <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold uppercase text-slate-400">Sanctuary Background</div>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
            <label className="flex flex-col gap-0.5">
              Center Color
              <input type="color" value={churchStyle.backgroundColor ?? '#090e1a'} onChange={(e) => updateStyle({ backgroundColor: e.target.value })} className="w-full h-7 rounded border border-[#283652]" />
            </label>
            <label className="flex flex-col gap-0.5">
              Edge Gradient
              <input type="color" value={churchStyle.backgroundGradientEnd ?? '#04060c'} onChange={(e) => updateStyle({ backgroundGradientEnd: e.target.value })} className="w-full h-7 rounded border border-[#283652]" />
            </label>
          </div>
        </div>

        {/* Elements / Lower Thirds / Slides */}
        <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold uppercase text-slate-400">Elements &amp; Presentation</div>
          <div className="flex flex-col gap-1.5 text-[11px] text-slate-200">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={churchStyle.showElements !== false} onChange={(e) => updateStyle({ showElements: e.target.checked })} className="accent-emerald-500" />
              Show Lower Thirds, Logos &amp; Badges
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={churchStyle.presentationFullscreen !== false} onChange={(e) => updateStyle({ presentationFullscreen: e.target.checked })} className="accent-emerald-500" />
              Stretch Presentation Frame Fullscreen
            </label>
          </div>
          <select
            value={churchStyle.elementsTheme ?? 'sanctuary_gold'}
            onChange={(e) => updateStyle({ elementsTheme: e.target.value })}
            className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-[11px] text-white"
          >
            <option value="sanctuary_gold">Theme: Sanctuary Gold</option>
            <option value="high_contrast_white">Theme: High-Contrast White</option>
            <option value="dark_minimal">Theme: Dark Minimal</option>
            <option value="none">Theme: Match Livestream</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <div className="flex justify-between text-[10px] text-slate-400"><span>Scale</span><span className="text-white font-mono">{Number(churchStyle.elementsScale ?? 1).toFixed(2)}x</span></div>
              <input type="range" min={0.5} max={1.5} step={0.05} value={churchStyle.elementsScale ?? 1} onChange={(e) => updateStyle({ elementsScale: Number(e.target.value) })} className="w-full accent-emerald-500" />
            </label>
            <label className="block">
              <div className="flex justify-between text-[10px] text-slate-400"><span>Y Shift</span><span className="text-white font-mono">{churchStyle.elementsOffsetY ?? 0}px</span></div>
              <input type="range" min={-200} max={200} step={10} value={churchStyle.elementsOffsetY ?? 0} onChange={(e) => updateStyle({ elementsOffsetY: Number(e.target.value) })} className="w-full accent-emerald-500" />
            </label>
          </div>
        </div>

        {/* Bible Verses (Church View) */}
        <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold uppercase text-amber-400">Bible Verses (Church View)</div>
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400"><span>Font Size</span><span className="text-white font-mono">{churchStyle.bibleFontSize ?? 72}px</span></div>
            <input type="range" min={32} max={130} value={churchStyle.bibleFontSize ?? 72} onChange={(e) => updateStyle({ bibleFontSize: Number(e.target.value) })} className="w-full accent-amber-500" />
          </label>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
            <label className="flex flex-col gap-0.5">Text Color<input type="color" value={churchStyle.bibleTextColor ?? '#ffffff'} onChange={(e) => updateStyle({ bibleTextColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
            <label className="flex flex-col gap-0.5">Reference<input type="color" value={churchStyle.bibleAccentColor ?? '#facc15'} onChange={(e) => updateStyle({ bibleAccentColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
            <input type="checkbox" checked={churchStyle.bibleShowQuotes !== false} onChange={(e) => updateStyle({ bibleShowQuotes: e.target.checked })} className="accent-amber-500" />
            Show quotation marks “…”
          </label>
        </div>

        {/* Hymnal Lyrics (Church View) */}
        <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
          <div className="text-[10px] font-bold uppercase text-blue-400">Hymnal Lyrics (Church View)</div>
          <label className="block">
            <div className="flex justify-between text-[10px] text-slate-400"><span>Font Size</span><span className="text-white font-mono">{churchStyle.hymnalFontSize ?? 78}px</span></div>
            <input type="range" min={32} max={130} value={churchStyle.hymnalFontSize ?? 78} onChange={(e) => updateStyle({ hymnalFontSize: Number(e.target.value) })} className="w-full accent-blue-500" />
          </label>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400">
            <label className="flex flex-col gap-0.5">Lyrics Color<input type="color" value={churchStyle.hymnalTextColor ?? '#ffffff'} onChange={(e) => updateStyle({ hymnalTextColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
            <label className="flex flex-col gap-0.5">Title Color<input type="color" value={churchStyle.hymnalAccentColor ?? '#facc15'} onChange={(e) => updateStyle({ hymnalAccentColor: e.target.value })} className="w-full h-6 rounded border border-[#283652]" /></label>
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
            <input type="checkbox" checked={churchStyle.hymnalShowTitle !== false} onChange={(e) => updateStyle({ hymnalShowTitle: e.target.checked })} className="accent-blue-500" />
            Show Hymn Title Header
          </label>
        </div>
      </div>
    </div>
  );
};
