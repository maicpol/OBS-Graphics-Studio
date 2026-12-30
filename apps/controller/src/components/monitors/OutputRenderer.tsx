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
  const [bible, setBible] = useState<any>(null);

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
    const handleBible = (next: any) => {
      setBible(next);
    };
    socket.on('broadcast:sync', handleSync);
    socket.on('hymnal:sync', handleHymnal);
    socket.on('bible:sync', handleBible);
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

    fetch('/api/bible/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBible(data);
      })
      .catch(() => {});

    return () => {
      socket.off('broadcast:sync', handleSync);
      socket.off('hymnal:sync', handleHymnal);
      socket.off('bible:sync', handleBible);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  const showHymnal = Boolean(
    hymnal && hymnal.powerEnabled && hymnal.displayEnabled && hymnal.activeText.trim()
  );

  // Detect whether any lower third is currently live on Program output
  const anyLowerThirdLive = outputState.elements.some(
    (el) => el.type === 'lower_third' && outputState.activeStates[el.id]?.target === 'VISIBLE'
  );

  return (
    <div className="fixed inset-0 w-screen h-screen bg-transparent overflow-hidden pointer-events-none">
      <BroadcastStage
        elements={outputState.elements.filter(
          (el) => el.type !== 'presentation_frame' && el.type !== 'slideshow_frame'
        )}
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
                '0 4px 12px rgba(0,0,0,0.88)',
                '0 10px 28px rgba(0,0,0,0.55)',
              ].join(', ')
            : '0 4px 14px rgba(0,0,0,0.82), 0 12px 32px rgba(0,0,0,0.5)';

        const autoDodge = hymnal.style.autoDodgeLowerThirds !== false;
        const baseBottom = hymnal.style.bottomOffset;
        const effectiveBottom =
          autoDodge && anyLowerThirdLive
            ? Math.max(baseBottom, hymnal.style.dodgeOffsetY ?? 220)
            : baseBottom;
        const liftY = -(effectiveBottom - baseBottom);
        const align = hymnal.style.align ?? 'center';
        const justifyClass =
          align === 'left' ? 'justify-start' : align === 'right' ? 'justify-end' : 'justify-center';
        const textAlignClass =
          align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center';
        const offsetX = hymnal.style.horizontalOffset ?? 0;

        return (
          <div
            className={`fixed inset-x-0 flex ${justifyClass} px-12`}
            style={{
              bottom: `${baseBottom}px`,
              opacity: showHymnal ? 1 : 0,
              willChange: 'transform, opacity',
              contain: 'layout style',
              isolation: 'isolate',
              transform: showHymnal
                ? `translate3d(${offsetX}px, ${liftY}px, 0)`
                : `translate3d(${offsetX}px, ${liftY + 22}px, 0)`,
              transition:
                'opacity 240ms cubic-bezier(0.16, 1, 0.3, 1), transform 340ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <div
              className={`relative overflow-hidden ${textAlignClass} ${hasBg ? 'shadow-2xl' : 'px-4 py-1'}`}
              style={
                hasBg
                  ? {
                      width: `${Math.min(1880, Math.max(320, hymnal.style.boxWidth ?? 1640))}px`,
                      maxWidth: '94vw',
                      paddingLeft: `${hymnal.style.backgroundPaddingX ?? 40}px`,
                      paddingRight: `${hymnal.style.backgroundPaddingX ?? 40}px`,
                      paddingTop: `${hymnal.style.backgroundPaddingY ?? 20}px`,
                      paddingBottom: `${hymnal.style.backgroundPaddingY ?? 20}px`,
                      borderRadius: `${hymnal.style.backgroundRadius ?? 16}px`,
                      background:
                        hymnal.style.backgroundFillType === 'gradient'
                          ? `linear-gradient(${hymnal.style.backgroundGradientAngle ?? 135}deg, ${hexToRgba(
                              hymnal.style.backgroundColor,
                              hymnal.style.backgroundOpacity
                            )}, ${hexToRgba(
                              hymnal.style.backgroundGradientEnd ?? '#1e3a8a',
                              hymnal.style.backgroundOpacity
                            )})`
                          : hexToRgba(
                              hymnal.style.backgroundColor,
                              hymnal.style.backgroundOpacity
                            ),
                      border:
                        (hymnal.style.backgroundBorderWidth ?? 0) > 0
                          ? `${hymnal.style.backgroundBorderWidth}px solid ${hymnal.style.backgroundBorderColor ?? 'rgba(255,255,255,0.2)'}`
                          : undefined,
                      borderBottom: hymnal.style.showAccentBar
                        ? `4px solid ${hymnal.style.accentColor}`
                        : (hymnal.style.backgroundBorderWidth ?? 0) > 0
                          ? `${hymnal.style.backgroundBorderWidth}px solid ${hymnal.style.backgroundBorderColor ?? 'rgba(255,255,255,0.2)'}`
                          : undefined,
                    }
                  : {
                      width: `${Math.min(1880, Math.max(320, hymnal.style.boxWidth ?? 1640))}px`,
                      maxWidth: '94vw',
                      backgroundColor: 'transparent',
                    }
              }
            >
              {hasBg && hymnal.style.backgroundImageUrl && (
                <img
                  src={hymnal.style.backgroundImageUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 w-full h-full"
                  style={{
                    objectFit: hymnal.style.backgroundImageFit ?? 'cover',
                    opacity: hymnal.style.backgroundImageOpacity ?? 0.9,
                    zIndex: 0,
                  }}
                />
              )}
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
                className="relative z-10 font-bold whitespace-pre-line leading-snug"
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

      {/* Live Bible Scripture Broadcast Overlay */}
      {bible && (() => {
        const showBible = Boolean(bible.displayEnabled && bible.activeText?.trim() && !bible.style?.separateOutputOnly);
        const st = bible.style ?? {};
        const outlineW = st.outlineWidth ?? 3;
        const outlineCol = st.outlineColor ?? '#000000';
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
                '0 4px 12px rgba(0,0,0,0.88)',
                '0 10px 28px rgba(0,0,0,0.55)',
              ].join(', ')
            : '0 4px 14px rgba(0,0,0,0.82), 0 12px 32px rgba(0,0,0,0.5)';
        const baseBottom = st.bottomOffset ?? 68;
        const effectiveBottom =
          st.autoDodgeLowerThirds !== false && anyLowerThirdLive
            ? Math.max(baseBottom, st.dodgeOffsetY ?? 220)
            : baseBottom;
        const liftY = -(effectiveBottom - baseBottom);

        return (
          <div
            className="fixed inset-x-0 flex justify-center px-12"
            style={{
              bottom: `${baseBottom}px`,
              opacity: showBible ? 1 : 0,
              willChange: 'transform, opacity',
              contain: 'layout style',
              isolation: 'isolate',
              transform: showBible
                ? `translate3d(0, ${liftY}px, 0)`
                : `translate3d(0, ${liftY + 22}px, 0)`,
              transition:
                'opacity 240ms cubic-bezier(0.16, 1, 0.3, 1), transform 340ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <div
              className="text-center px-4 py-1"
              style={{ width: `${Math.min(1880, Math.max(320, st.boxWidth ?? 1640))}px`, maxWidth: '94vw' }}
            >
              {st.showReference !== false && bible.activeReference && (
                <div
                  className="uppercase tracking-[0.2em] font-bold mb-1.5"
                  style={{
                    fontSize: `${Math.max(18, Math.round((st.fontSize ?? 44) * 0.45))}px`,
                    color: st.accentColor ?? '#fbbf24',
                    textShadow: outlineShadow,
                  }}
                >
                  {bible.activeReference}
                </div>
              )}
              <div
                className="font-bold whitespace-pre-line leading-snug"
                style={{
                  fontSize: `${st.fontSize ?? 44}px`,
                  fontWeight: st.fontWeight ?? 800,
                  color: st.textColor ?? '#ffffff',
                  fontFamily: st.fontFamily ?? 'Inter, system-ui, sans-serif',
                  WebkitTextStroke: outlineW > 0 ? `${outlineW * 2}px ${outlineCol}` : undefined,
                  paintOrder: 'stroke fill',
                  textShadow: outlineShadow,
                }}
              >
                {bible.activeText}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};