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
import { getChurchHymnalText } from '../../lib/churchHymnal';

const DEFAULT_CHURCH_STYLE = {
  backgroundColor: '#090e1a',
  backgroundGradientEnd: '#04060c',
  showElements: true,
  syncDetailsFromMain: true,
  presentationFullscreen: true,
  bibleFullscreen: true,
  bibleBackdropOpacity: 0.92,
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

/**
 * Dedicated Church View (/church-output) for OBS or Direct Fullscreen Projector.
 * Includes:
 * - Presentation / Captured Window / Video (FULLSCREEN — preserves original frameId for WebRTC capture!)
 * - Lower Thirds, Logo, and Badge (live details synced from main, separate customized Church style/position)
 * - Bible (FULLSCREEN with dark readable backdrop)
 * - Hymnal Lyrics (FULLSCREEN)
 */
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

  const mainEls = outputState.elements ?? [];
  const mainActive = outputState.activeStates ?? {};

  // 1. Presentation / Captured Window / Video: ALWAYS use the REAL main element ID so WebRTC Direct Capture connects!
  const mainPresentations = mainEls.filter(
    (el) => el.type === 'presentation_frame' || el.type === 'slideshow_frame'
  );
  const presentationElements: GraphicElement[] = mainPresentations.map((el) => ({
    ...el,
    // Force fullscreen on Church View using BroadcastStage's 1920x1080 reference canvas
    x: 0,
    y: 0,
    width: 1920,
    height: 1080,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    style: { ...el.style, opacity: 1, borderRadius: 0, borderWidth: 0 },
  }));
  const presentationActiveStates: OutputState['activeStates'] = Object.fromEntries(
    mainPresentations.map((el) => [
      el.id,
      {
        target: mainActive[el.id]?.target ?? (el.visible !== false ? 'VISIBLE' : 'HIDDEN'),
        seq: mainActive[el.id]?.seq ?? 1,
        updatedAt: Date.now(),
      },
    ])
  );

  // 2. Non-presentation elements (Lower Thirds, Logo, Badge):
  //    If user customized Church Elements in Church Editor, merge LIVE details from main while keeping Church style/position!
  //    Otherwise show main elements directly.
  const customOverlayEls = churchElements.filter(
    (el) => el.type !== 'presentation_frame' && el.type !== 'slideshow_frame'
  );
  let overlayElements: GraphicElement[] = [];
  let overlayActiveStates: OutputState['activeStates'] = {};

  if (customOverlayEls.length > 0) {
    overlayElements = customOverlayEls.map((ch) => {
      const srcId = (ch as any).sourceId as string | undefined;
      const match =
        churchStyle.syncDetailsFromMain !== false
          ? (srcId ? mainEls.find((m) => m.id === srcId) : undefined) ??
            mainEls.find((m) => m.type === ch.type && m.name === ch.name)
          : undefined;

      const isVisible = match
        ? (mainActive[match.id]?.target ?? (match.visible ? 'VISIBLE' : 'HIDDEN'))
        : (ch.visible ? 'VISIBLE' : 'HIDDEN');

      overlayActiveStates[ch.id] = {
        target: ch.visible ? isVisible : 'HIDDEN',
        seq: match ? (mainActive[match.id]?.seq ?? 1) : 1,
        updatedAt: Date.now(),
      };

      if (!match) return ch;
      return {
        ...ch,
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
  } else {
    overlayElements = mainEls.filter(
      (el) => el.type !== 'presentation_frame' && el.type !== 'slideshow_frame'
    );
    overlayActiveStates = mainActive;
  }

  const showBible = Boolean(bible?.displayEnabled && bible?.activeText?.trim());
  const showHymnal = Boolean(
    !showBible && hymnal?.powerEnabled && hymnal?.displayEnabled && hymnal?.activeText?.trim()
  );
  const bibleBackdropOp = Number(churchStyle.bibleBackdropOpacity ?? 0.92);

  return (
    <div
      onDoubleClick={() => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      }}
      title="Double-click or press F to toggle fullscreen"
      className="fixed inset-0 w-screen h-screen overflow-hidden select-none"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${churchStyle.backgroundColor ?? '#090e1a'} 0%, ${churchStyle.backgroundGradientEnd ?? '#04060c'} 100%)`,
      }}
    >
      {/* Layer 0: Presentation / Captured Window / Video (ALWAYS FULLSCREEN, preserves real frameId) */}
      {presentationElements.length > 0 && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <BroadcastStage
            elements={presentationElements}
            resolution={outputState.resolution}
            activeStates={presentationActiveStates}
            mode="output"
            transparent
          />
        </div>
      )}

      {/* Layer 2: Custom Church Lower Thirds, Logo & Badge (always ABOVE Bible, Hymnal & Presentation) */}
      {churchStyle.showElements !== false && overlayElements.length > 0 && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          <BroadcastStage
            elements={overlayElements}
            resolution={outputState.resolution}
            activeStates={overlayActiveStates}
            mode="output"
            transparent
          />
        </div>
      )}

      {/* Layer 1: Bible (FULLSCREEN Sanctuary View with readable dark backdrop, BELOW logo/lower-thirds/badge) */}
      {showBible && (
        <div
          className="fixed inset-0 z-10 flex flex-col items-center justify-center px-24 py-16 text-center pointer-events-none"
          style={{
            background: `rgba(6, 10, 20, ${bibleBackdropOp})`,
          }}
        >
          <div className="max-w-[1680px] w-full">
            <div
              className="font-bold whitespace-pre-line leading-tight tracking-tight"
              style={{
                fontSize: `${churchStyle.bibleFontSize ?? 72}px`,
                color: churchStyle.bibleTextColor ?? '#ffffff',
                fontFamily:
                  bible.style?.fontFamily ??
                  '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                textShadow: '0 6px 28px rgba(0, 0, 0, 0.88)',
              }}
            >
              {churchStyle.bibleShowQuotes !== false
                ? `\u201C${String(bible.activeText).trim()}\u201D`
                : bible.activeText}
            </div>
            {bible.activeReference && (
              <div
                className="mt-10 uppercase tracking-[0.22em] font-bold"
                style={{
                  fontSize: `${Math.max(28, Math.round((churchStyle.bibleFontSize ?? 72) * 0.46))}px`,
                  color: churchStyle.bibleAccentColor ?? '#facc15',
                  textShadow: '0 4px 16px rgba(0, 0, 0, 0.88)',
                }}
              >
                {bible.activeReference}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Layer 1: Hymnal Lyrics (FULLSCREEN Sanctuary View, BELOW logo/lower-thirds/badge) */}
      {showHymnal && hymnal && (
        <div
          className="fixed inset-0 z-10 flex flex-col items-center justify-center px-24 py-16 text-center pointer-events-none"
          style={{
            background: `rgba(6, 10, 20, ${bibleBackdropOp})`,
          }}
        >
          <div className="max-w-[1720px] w-full">
            {churchStyle.hymnalShowTitle !== false && hymnal.selectedTitle && (
              <div
                className="mb-8 uppercase tracking-[0.25em] font-bold text-3xl"
                style={{ color: churchStyle.hymnalAccentColor ?? '#facc15' }}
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
                textShadow: '0 6px 28px rgba(0, 0, 0, 0.88)',
              }}
            >
              {getChurchHymnalText(hymnal, churchStyle)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
