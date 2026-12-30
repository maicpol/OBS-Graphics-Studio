import React, { useEffect, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type BroadcastSyncMessage,
  type OutputState,
} from '@ogs/shared';
import { getStudioSocket } from '../../lib/socket';
import { BroadcastStage } from './BroadcastStage';

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#000000').replace('#', '');
  if (clean.length !== 6) return `rgba(0, 0, 0, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Dedicated transparent OBS Browser Source route (/bible-output).
 * Hosts BOTH the live Presentation / Slideshow Frame (behind) AND the
 * customizable center-anchored Bible verse quote card (on top).
 */
export const BibleOutputRenderer: React.FC = () => {
  const [bible, setBible] = useState<any>(null);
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
    const onBibleSync = (next: any) => setBible(next);
    const onBroadcastSync = (msg: BroadcastSyncMessage) => {
      if (msg.state) setOutputState(msg.state);
    };
    socket.on('bible:sync', onBibleSync);
    socket.on('broadcast:sync', onBroadcastSync);
    socket.on('connect', () => socket.emit('output:requestSync'));
    socket.emit('output:requestSync');

    fetch('/api/bible/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBible(data);
      })
      .catch(() => {});

    fetch('/api/output/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setOutputState(data as OutputState);
      })
      .catch(() => {});

    return () => {
      socket.off('bible:sync', onBibleSync);
      socket.off('broadcast:sync', onBroadcastSync);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  const presentationElements = outputState.elements.filter(
    (el) => el.type === 'presentation_frame' || el.type === 'slideshow_frame'
  );

  const st = bible?.style ?? {};
  const showBible = Boolean(bible?.displayEnabled && bible?.activeText?.trim());
  const bgOpacity = st.backgroundOpacity ?? 0.82;
  const hasBg = st.showBackground !== false && bgOpacity > 0;
  const feather = Math.max(0, Math.min(180, st.backgroundFeather ?? 56));
  const outlineW = st.outlineWidth ?? 0;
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
          '0 4px 16px rgba(0,0,0,0.85)',
        ].join(', ')
      : hasBg
        ? '0 2px 14px rgba(0,0,0,0.65)'
        : '0 4px 14px rgba(0,0,0,0.85), 0 10px 28px rgba(0,0,0,0.55)';

  const align = st.align ?? 'center';
  const justifyClass =
    align === 'left' ? 'justify-start' : align === 'right' ? 'justify-end' : 'justify-center';
  const textAlignClass =
    align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center';
  const refAlign = st.referenceAlign ?? align;
  const refAlignClass =
    refAlign === 'left' ? 'text-left' : refAlign === 'right' ? 'text-right' : 'text-center';

  const autoSize = st.autoSize !== false;
  const maxW = Math.min(1880, Math.max(260, st.boxWidth ?? 960));
  const offsetX = st.horizontalOffset ?? 0;
  const baseBottom = st.bottomOffset ?? 160;
  const padX = st.backgroundPaddingX ?? 44;
  const padY = st.backgroundPaddingY ?? 28;
  const bgColor = st.backgroundColor ?? '#000000';
  const bgRgba = hexToRgba(bgColor, bgOpacity);
  const bgStyle: React.CSSProperties =
    st.backgroundFillType === 'gradient'
      ? {
          background: `linear-gradient(${st.backgroundGradientAngle ?? 135}deg, ${bgRgba}, ${hexToRgba(
            st.backgroundGradientEnd ?? '#0b1220',
            bgOpacity
          )})`,
        }
      : { backgroundColor: bgRgba };

  const displayText =
    bible?.activeText && st.showQuotes !== false
      ? `“${String(bible.activeText).trim()}”`
      : bible?.activeText ?? '';

  return (
    <div className="fixed inset-0 w-screen h-screen bg-transparent overflow-hidden pointer-events-none">
      {/* Presentation / Slideshow Frames (moved from /output into /bible-output) */}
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

      {/* Bible Verse Overlay (rendered on top of Presentation Frame, anchored at its vertical center) */}
      {bible && (
        <div
          className={`fixed inset-x-0 z-20 flex ${justifyClass} px-14`}
          style={{
            bottom: `${baseBottom}px`,
            opacity: showBible ? 1 : 0,
            willChange: 'transform, opacity',
            contain: 'layout style',
            isolation: 'isolate',
            transform: showBible
              ? `translate3d(${offsetX}px, 50%, 0)`
              : `translate3d(${offsetX}px, calc(50% + 20px), 0)`,
            transition:
              'opacity 320ms cubic-bezier(0.16, 1, 0.3, 1), transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div
            className={`relative inline-flex flex-col justify-center ${textAlignClass}`}
            style={{
              width: autoSize ? 'fit-content' : `${maxW}px`,
              maxWidth: `${maxW}px`,
              minHeight: !autoSize && (st.minHeight ?? 0) > 0 ? `${st.minHeight}px` : undefined,
              paddingLeft: `${padX}px`,
              paddingRight: `${padX}px`,
              paddingTop: `${padY}px`,
              paddingBottom: `${padY}px`,
            }}
          >
            {hasBg && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -z-10"
                style={{
                  inset: feather > 0 ? `-${Math.round(feather * 0.45)}px` : '0',
                  borderRadius: `${(st.backgroundRadius ?? 20) + Math.round(feather * 0.35)}px`,
                  filter: feather > 0 ? `blur(${feather}px)` : undefined,
                  border:
                    (st.backgroundBorderWidth ?? 0) > 0 && feather === 0
                      ? `${st.backgroundBorderWidth}px solid ${st.backgroundBorderColor ?? 'rgba(255,255,255,0.22)'}`
                      : undefined,
                  borderLeft:
                    st.showAccentBar && feather === 0
                      ? `5px solid ${st.accentColor ?? '#facc15'}`
                      : undefined,
                  ...bgStyle,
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
                fontFamily:
                  st.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                WebkitTextStroke: outlineW > 0 ? `${outlineW * 2}px ${outlineCol}` : undefined,
                paintOrder: outlineW > 0 ? 'stroke fill' : undefined,
                textShadow: outlineShadow,
              }}
            >
              {displayText}
            </div>

            {st.showReference !== false && bible.activeReference && (
              <div
                className={`relative z-10 mt-3 ${refAlignClass}`}
                style={{
                  fontSize: `${Math.max(18, Math.round((st.fontSize ?? 46) * 0.62))}px`,
                  fontWeight: Math.max(300, (st.fontWeight ?? 500) - 100),
                  color: st.accentColor ?? '#facc15',
                  fontFamily:
                    st.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                  letterSpacing: '0.02em',
                  textShadow: hasBg ? '0 2px 10px rgba(0,0,0,0.65)' : outlineShadow,
                }}
              >
                {bible.activeReference}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
