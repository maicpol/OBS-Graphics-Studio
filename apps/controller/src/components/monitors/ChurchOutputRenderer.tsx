import React, { useEffect, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type BroadcastSyncMessage,
  type GraphicElement,
  type HymnalState,
  type OutputState,
} from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BroadcastStage } from './BroadcastStage';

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

export const ChurchOutputRenderer: React.FC = () => {
  const [bible, setBible] = useState<any>(null);
  const [hymnal, setHymnal] = useState<HymnalState | null>(null);
  const [churchStyle, setChurchStyle] = useState<any>(DEFAULT_CHURCH_STYLE);
  const [churchElements, setChurchElements] = useState<GraphicElement[]>([]);
  const [outputState, setOutputState] = useState<OutputState>({
    resolution: DEFAULT_SETTINGS.resolution,
    elements: [],
    activeStates: {},
    transition: { type: 'fade', duration: 0.5 },
    updatedAt: Date.now(),
  });

  useEffect(() => {
    document.documentElement.classList.add('ogs-output-mode');
    document.body.classList.add('ogs-output-mode');

    const socket = getStudioSocket();
    const onBible = (next: any) => setBible(next);
    const onHymnal = (next: HymnalState) => setHymnal(next);
    const onChurch = (next: any) => next && setChurchStyle({ ...DEFAULT_CHURCH_STYLE, ...next });
    const onChurchEls = (els: GraphicElement[]) => Array.isArray(els) && setChurchElements(els);
    const onBroadcast = (msg: BroadcastSyncMessage) => {
      if (msg.state) setOutputState(msg.state);
    };

    socket.on('bible:sync', onBible);
    socket.on('hymnal:sync', onHymnal);
    socket.on('church:sync', onChurch);
    socket.on('church:elements', onChurchEls);
    socket.on('broadcast:sync', onBroadcast);
    socket.on('connect', () => socket.emit('output:requestSync'));
    socket.emit('output:requestSync');

    fetch('/api/church/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setChurchStyle({ ...DEFAULT_CHURCH_STYLE, ...d })).catch(() => {});
    fetch('/api/church/elements').then((r) => (r.ok ? r.json() : null)).then((d) => d && Array.isArray(d.elements) && setChurchElements(d.elements)).catch(() => {});
    fetch('/api/bible/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setBible(d)).catch(() => {});
    fetch('/api/hymnal/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setHymnal(d as HymnalState)).catch(() => {});
    fetch('/api/output/state').then((r) => (r.ok ? r.json() : null)).then((d) => d && setOutputState(d as OutputState)).catch(() => {});

    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      socket.off('bible:sync', onBible);
      socket.off('hymnal:sync', onHymnal);
      socket.off('church:sync', onChurch);
      socket.off('church:elements', onChurchEls);
      socket.off('broadcast:sync', onBroadcast);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  const resW = outputState.resolution?.width ?? 1920;
  const resH = outputState.resolution?.height ?? 1080;

  const usingCustom = churchElements.length > 0;
  const sourceElements = usingCustom ? churchElements : outputState.elements;

  const customActiveStates: OutputState['activeStates'] = usingCustom
    ? Object.fromEntries(
        churchElements.map((el) => [
          el.id,
          { target: el.visible ? 'VISIBLE' : 'HIDDEN', seq: 1, updatedAt: Date.now() },
        ])
      )
    : outputState.activeStates;

  const presentationElements = sourceElements
    .filter((el) => el.type === 'presentation_frame' || el.type === 'slideshow_frame')
    .map((el) =>
      churchStyle.presentationFullscreen !== false && !usingCustom
        ? {
            ...el,
            x: 0,
            y: 0,
            width: resW,
            height: resH,
            rotation: 0,
            opacity: 1,
            style: { ...el.style, borderRadius: 0, borderWidth: 0 },
          }
        : el
    );

  const otherElements =
    churchStyle.showElements !== false
      ? sourceElements.filter((el) => el.type !== 'presentation_frame' && el.type !== 'slideshow_frame')
      : [];

  const showBible = Boolean(bible?.displayEnabled && bible?.activeText?.trim());
  const showHymnal = Boolean(
    !showBible && hymnal?.powerEnabled && hymnal?.displayEnabled && hymnal?.activeText?.trim()
  );

  const scale = usingCustom ? 1 : Number(churchStyle.elementsScale ?? 1);
  const offsetY = usingCustom ? 0 : Number(churchStyle.elementsOffsetY ?? 0);

  return (
    <div
      onDoubleClick={() => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.().catch(() => {}); }}
      title="Double-click or press F to toggle fullscreen"
      className="fixed inset-0 w-screen h-screen overflow-hidden select-none flex flex-col items-center justify-center px-20 py-16 text-center"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${churchStyle.backgroundColor ?? '#090e1a'} 0%, ${churchStyle.backgroundGradientEnd ?? '#04060c'} 100%)`,
      }}
    >
      {presentationElements.length > 0 && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <BroadcastStage
            elements={presentationElements}
            resolution={outputState.resolution}
            activeStates={customActiveStates}
            mode="output"
            transparent
          />
        </div>
      )}

      {otherElements.length > 0 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none origin-bottom"
          style={{
            transform: `translate3d(0, ${offsetY}px, 0) scale(${scale})`,
          }}
        >
          <BroadcastStage
            elements={otherElements}
            resolution={outputState.resolution}
            activeStates={customActiveStates}
            mode="output"
            transparent
          />
        </div>
      )}

      {showBible && (
        <div className="relative z-20 max-w-[1680px] w-full flex flex-col items-center justify-center">
          <div
            className="font-bold whitespace-pre-line leading-tight tracking-tight"
            style={{
              fontSize: `${churchStyle.bibleFontSize ?? 72}px`,
              color: churchStyle.bibleTextColor ?? '#ffffff',
              fontFamily:
                bible.style?.fontFamily ??
                '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
              textShadow: '0 6px 28px rgba(0, 0, 0, 0.88), 0 2px 10px rgba(0, 0, 0, 0.92)',
            }}
          >
            {churchStyle.bibleShowQuotes !== false
              ? `\u201C${String(bible.activeText).trim()}\u201D`
              : bible.activeText}
          </div>
          {bible.activeReference && (
            <div
              className="mt-8 uppercase tracking-[0.22em] font-bold"
              style={{
                fontSize: `${Math.max(24, Math.round((churchStyle.bibleFontSize ?? 72) * 0.44))}px`,
                color: churchStyle.bibleAccentColor ?? '#facc15',
                textShadow: '0 4px 16px rgba(0, 0, 0, 0.88)',
              }}
            >
              {bible.activeReference}
            </div>
          )}
        </div>
      )}

      {showHymnal && hymnal && (
        <div className="relative z-20 max-w-[1720px] w-full flex flex-col items-center justify-center">
          {churchStyle.hymnalShowTitle !== false && hymnal.selectedTitle && (
            <div
              className="mb-8 uppercase tracking-[0.25em] font-bold text-3xl"
              style={{
                color: churchStyle.hymnalAccentColor ?? '#facc15',
                textShadow: '0 4px 14px rgba(0,0,0,0.88)',
              }}
            >
              {hymnal.selectedTitle}
            </div>
          )}
          <div
            className="font-bold whitespace-pre-line leading-snug"
            style={{
              fontSize: `${churchStyle.hymnalFontSize ?? 78}px`,
              color: churchStyle.hymnalTextColor ?? '#ffffff',
              fontFamily: hymnal.style?.fontFamily ?? 'Inter, system-ui, sans-serif',
              textShadow: '0 6px 28px rgba(0, 0, 0, 0.88), 0 2px 10px rgba(0, 0, 0, 0.92)',
            }}
          >
            {hymnal.activeText}
          </div>
        </div>
      )}
    </div>
  );
};
