import React, { useEffect, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type BroadcastSyncMessage,
  type HymnalState,
  type OutputState,
} from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BroadcastStage } from './BroadcastStage';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(15, 23, 42, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Dedicated transparent broadcast output route (/output) for OBS Browser Source.
 * - Zero toolbars, zero editor controls, zero visible cursor.
 * - Pure transparent background.
 * - Server-mediated Socket.IO sync for BOTH broadcast graphics AND live hymnal lyrics.
 */
export const OutputRenderer: React.FC = () => {
  const [outputState, setOutputState] = useState<OutputState>({
    resolution: DEFAULT_SETTINGS.resolution,
    elements: [],
    activeStates: {},
    transition: { type: 'fade', duration: 0.5 },
    updatedAt: Date.now(),
  });
  const [hymnal, setHymnal] = useState<HymnalState | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('ogs-output-mode');
    document.body.classList.add('ogs-output-mode');

    const socket = getStudioSocket();
    const handleSync = (msg: BroadcastSyncMessage) => {
      if (msg.state) setOutputState(msg.state);
    };
    const handleHymnal = (next: HymnalState) => {
      setHymnal(next);
    };
    socket.on('broadcast:sync', handleSync);
    socket.on('hymnal:sync', handleHymnal);
    socket.on('connect', () => socket.emit('output:requestSync'));
    socket.emit('output:requestSync');

    fetch('/api/output/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setOutputState(data as OutputState);
      })
      .catch(() => {});

    fetch('/api/hymnal/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHymnal(data as HymnalState);
      })
      .catch(() => {});

    return () => {
      socket.off('broadcast:sync', handleSync);
      socket.off('hymnal:sync', handleHymnal);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  const showHymnal = Boolean(
    hymnal && hymnal.powerEnabled && hymnal.displayEnabled && hymnal.activeText.trim()
  );

  return (
    <div className="fixed inset-0 w-screen h-screen bg-transparent overflow-hidden pointer-events-none">
      <BroadcastStage
        elements={outputState.elements}
        resolution={outputState.resolution}
        activeStates={outputState.activeStates}
        mode="output"
        transparent
      />

      {/* Live Hymnal / Lyrics Broadcast Overlay */}
      {hymnal && (() => {
        const hasBg = Boolean(hymnal.style.showBackground) && hymnal.style.backgroundOpacity > 0;
        const outlineW = hymnal.style.outlineWidth ?? 3;
        const outlineCol = hymnal.style.outlineColor ?? '#000000';
        const outlineShadow =
          outlineW > 0
            ? [
                `-${outlineW}px -${outlineW}px 0 ${outlineCol}`,
                `${outlineW}px -${outlineW}px 0 ${outlineCol}`,
                `-${outlineW}px ${outlineW}px 0 ${outlineCol}`,
                `${outlineW}px ${outlineW}px 0 ${outlineCol}`,
                `0 -${outlineW}px 0 ${outlineCol}`,
                `0 ${outlineW}px 0 ${outlineCol}`,
                `-${outlineW}px 0 0 ${outlineCol}`,
                `${outlineW}px 0 0 ${outlineCol}`,
                '0 3px 10px rgba(0,0,0,0.85)',
              ].join(', ')
            : '0 3px 12px rgba(0,0,0,0.75)';

        return (
          <div
            className="fixed inset-x-0 flex justify-center px-12 transition-all duration-300 ease-out"
            style={{
              bottom: `${hymnal.style.bottomOffset}px`,
              opacity: showHymnal ? 1 : 0,
              transform: showHymnal ? 'translateY(0)' : 'translateY(24px)',
            }}
          >
            <div
              className={`max-w-[90vw] text-center ${
                hasBg ? 'px-10 py-5 rounded-2xl shadow-2xl border border-white/10' : 'px-4 py-1'
              }`}
              style={
                hasBg
                  ? {
                      backgroundColor: hexToRgba(
                        hymnal.style.backgroundColor,
                        hymnal.style.backgroundOpacity
                      ),
                      borderBottom: `4px solid ${hymnal.style.accentColor}`,
                    }
                  : {
                      backgroundColor: 'transparent',
                    }
              }
            >
              {hymnal.style.showTitle && hymnal.selectedTitle && (
                <div
                  className="uppercase tracking-[0.2em] font-bold mb-1.5"
                  style={{
                    fontSize: `${Math.max(14, Math.round(hymnal.style.fontSize * 0.36))}px`,
                    color: hymnal.style.accentColor,
                    textShadow: outlineShadow,
                  }}
                >
                  {hymnal.selectedTitle}
                </div>
              )}
              <div
                className="font-bold whitespace-pre-line leading-snug"
                style={{
                  fontSize: `${hymnal.style.fontSize}px`,
                  fontWeight: hymnal.style.fontWeight ?? 800,
                  fontStyle: hymnal.style.fontStyle ?? 'normal',
                  textTransform: hymnal.style.textTransform ?? 'none',
                  letterSpacing: `${hymnal.style.letterSpacing ?? 0}px`,
                  lineHeight: hymnal.style.lineHeight ?? 1.25,
                  color: hymnal.style.textColor || '#ffffff',
                  fontFamily: hymnal.style.fontFamily,
                  WebkitTextStroke: outlineW > 0 ? `${outlineW * 2}px ${outlineCol}` : undefined,
                  paintOrder: 'stroke fill',
                  textShadow: outlineShadow,
                }}
              >
                {hymnal.activeText}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
