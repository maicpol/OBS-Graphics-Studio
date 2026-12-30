import React, { useEffect, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type BroadcastSyncMessage,
  type HymnalState,
  type OutputState,
} from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BroadcastStage } from './BroadcastStage';

/**
 * Dedicated In-Church Fullscreen Projection Route (/church-output).
 * Built for sanctuary projectors, LED walls, and TVs:
 * - Solid dark cinema background (no transparency, easy on eyes in sanctuary).
 * - Displays active Presentation / Slideshow Frames (from the editor).
 * - Displays live Bible Verse OR Hymnal Lyrics cleanly on top with adaptive sizing.
 */
export const ChurchOutputRenderer: React.FC = () => {
  const [bible, setBible] = useState<any>(null);
  const [hymnal, setHymnal] = useState<HymnalState | null>(null);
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
    const onBroadcast = (msg: BroadcastSyncMessage) => {
      if (msg.state) setOutputState(msg.state);
    };
    socket.on('bible:sync', onBible);
    socket.on('hymnal:sync', onHymnal);
    socket.on('broadcast:sync', onBroadcast);
    socket.on('connect', () => socket.emit('output:requestSync'));
    socket.emit('output:requestSync');

    fetch('/api/bible/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBible(data);
      })
      .catch(() => {});

    fetch('/api/hymnal/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHymnal(data as HymnalState);
      })
      .catch(() => {});

    fetch('/api/output/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setOutputState(data as OutputState);
      })
      .catch(() => {});

    return () => {
      socket.off('bible:sync', onBible);
      socket.off('hymnal:sync', onHymnal);
      socket.off('broadcast:sync', onBroadcast);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  const resW = outputState.resolution?.width ?? 1920;
  const resH = outputState.resolution?.height ?? 1080;
  const presentationElements = outputState.elements
    .filter((el) => el.type === 'presentation_frame' || el.type === 'slideshow_frame')
    .map((el) => ({
      ...el,
      transform: {
        ...el.transform,
        x: 0,
        y: 0,
        width: resW,
        height: resH,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      },
      style: {
        ...el.style,
        borderRadius: 0,
        borderWidth: 0,
      },
    }));

  const showBible = Boolean(bible?.displayEnabled && bible?.activeText?.trim());
  const showHymnal = Boolean(
    !showBible && hymnal?.powerEnabled && hymnal?.displayEnabled && hymnal?.activeText?.trim()
  );

  const calcFontSize = (text: string, isBible: boolean): number => {
    const len = text.length;
    if (isBible) {
      if (len < 70) return 92;
      if (len < 130) return 76;
      if (len < 220) return 62;
      if (len < 340) return 50;
      if (len < 520) return 42;
      return 34;
    }
    if (len < 60) return 98;
    if (len < 120) return 82;
    if (len < 200) return 68;
    return 54;
  };

  return (
    <div
      className="fixed inset-0 w-screen h-screen overflow-hidden select-none flex flex-col items-center justify-center px-20 py-16 text-center"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #131d33 0%, #090e1a 60%, #04060c 100%)',
      }}
    >
      {/* Subtle ambient sanctuary glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 45% at 50% 50%, rgba(250, 204, 21, 0.06) 0%, transparent 70%)',
        }}
      />

      {/* Presentation / Slideshow Frames (also shown on In-Church Fullscreen output) */}
      {presentationElements.length > 0 && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <BroadcastStage
            elements={presentationElements}
            resolution={outputState.resolution}
            activeStates={outputState.activeStates}
            mode="output"
            transparent
          />
        </div>
      )}

      {showBible && (
        <div
          className="relative z-20 max-w-[1680px] w-full flex flex-col items-center justify-center"
          style={{
            willChange: 'transform, opacity',
            transition: 'opacity 280ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div
            className="font-bold text-white whitespace-pre-line leading-tight tracking-tight"
            style={{
              fontSize: `${calcFontSize(bible.activeText, true)}px`,
              fontFamily:
                bible.style?.fontFamily ??
                '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
              textShadow: '0 6px 28px rgba(0, 0, 0, 0.85), 0 2px 10px rgba(0, 0, 0, 0.9)',
            }}
          >
            {bible.style?.showQuotes !== false
              ? `\u201C${String(bible.activeText).trim()}\u201D`
              : bible.activeText}
          </div>
          {bible.activeReference && (
            <div
              className="mt-10 uppercase tracking-[0.22em] font-bold text-amber-400"
              style={{
                fontSize: `${Math.max(28, Math.round(calcFontSize(bible.activeText, true) * 0.46))}px`,
                textShadow: '0 4px 16px rgba(0, 0, 0, 0.85)',
              }}
            >
              {bible.activeReference}
            </div>
          )}
        </div>
      )}

      {showHymnal && hymnal && (
        <div className="relative z-20 max-w-[1720px] w-full flex flex-col items-center justify-center">
          {hymnal.selectedTitle && (
            <div className="mb-8 uppercase tracking-[0.25em] font-bold text-amber-400/90 text-3xl" style={{ textShadow: '0 4px 14px rgba(0,0,0,0.85)' }}>
              {hymnal.selectedTitle}
            </div>
          )}
          <div
            className="font-bold text-white whitespace-pre-line leading-snug"
            style={{
              fontSize: `${calcFontSize(hymnal.activeText, false)}px`,
              fontFamily: hymnal.style?.fontFamily ?? 'Inter, system-ui, sans-serif',
              textShadow: '0 6px 28px rgba(0, 0, 0, 0.85), 0 2px 10px rgba(0, 0, 0, 0.9)',
            }}
          >
            {hymnal.activeText}
          </div>
        </div>
      )}

      {!showBible && !showHymnal && presentationElements.length === 0 && (
        <div className="relative z-10 text-slate-500/30 uppercase tracking-[0.35em] text-2xl font-semibold">
          &nbsp;
        </div>
      )}
    </div>
  );
};
