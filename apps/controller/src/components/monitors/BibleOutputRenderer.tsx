import React, { useEffect, useState } from 'react';
import { getStudioSocket } from '../../lib/socket';

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#0f172a').replace('#', '');
  if (clean.length !== 6) return `rgba(15, 23, 42, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Dedicated transparent OBS Browser Source route (/bible-output) for Bible Verses.
 * Fully customizable independently of lower thirds and hymnal lyrics.
 */
export const BibleOutputRenderer: React.FC = () => {
  const [bible, setBible] = useState<any>(null);

  useEffect(() => {
    document.documentElement.classList.add('ogs-output-mode');
    document.body.classList.add('ogs-output-mode');

    const socket = getStudioSocket();
    const onSync = (next: any) => setBible(next);
    socket.on('bible:sync', onSync);

    fetch('/api/bible/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBible(data);
      })
      .catch(() => {});

    return () => {
      socket.off('bible:sync', onSync);
      document.documentElement.classList.remove('ogs-output-mode');
      document.body.classList.remove('ogs-output-mode');
    };
  }, []);

  if (!bible) {
    return <div className="fixed inset-0 bg-transparent pointer-events-none" />;
  }

  const st = bible.style ?? {};
  const showBible = Boolean(bible.displayEnabled && bible.activeText?.trim());
  const hasBg = Boolean(st.showBackground) && (st.backgroundOpacity ?? 0.78) > 0;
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

  const align = st.align ?? 'center';
  const justifyClass =
    align === 'left' ? 'justify-start' : align === 'right' ? 'justify-end' : 'justify-center';
  const textAlignClass =
    align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center';
  const offsetX = st.horizontalOffset ?? 0;
  const baseBottom = st.bottomOffset ?? 68;
  const bgOpacity = st.backgroundOpacity ?? 0.78;

  return (
    <div className="fixed inset-0 w-screen h-screen bg-transparent overflow-hidden pointer-events-none">
      <div
        className={`fixed inset-x-0 flex ${justifyClass} px-12`}
        style={{
          bottom: `${baseBottom}px`,
          opacity: showBible ? 1 : 0,
          willChange: 'transform, opacity',
          contain: 'layout style',
          isolation: 'isolate',
          transform: showBible
            ? `translate3d(${offsetX}px, 0, 0)`
            : `translate3d(${offsetX}px, 22px, 0)`,
          transition:
            'opacity 260ms cubic-bezier(0.16, 1, 0.3, 1), transform 360ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          className={`relative overflow-hidden ${textAlignClass} ${hasBg ? 'shadow-2xl' : 'px-4 py-1'}`}
          style={
            hasBg
              ? {
                  width: `${Math.min(1880, Math.max(320, st.boxWidth ?? 1640))}px`,
                  maxWidth: '94vw',
                  paddingLeft: `${st.backgroundPaddingX ?? 38}px`,
                  paddingRight: `${st.backgroundPaddingX ?? 38}px`,
                  paddingTop: `${st.backgroundPaddingY ?? 22}px`,
                  paddingBottom: `${st.backgroundPaddingY ?? 22}px`,
                  borderRadius: `${st.backgroundRadius ?? 16}px`,
                  background:
                    st.backgroundFillType === 'gradient'
                      ? `linear-gradient(${st.backgroundGradientAngle ?? 135}deg, ${hexToRgba(
                          st.backgroundColor ?? '#0f172a',
                          bgOpacity
                        )}, ${hexToRgba(st.backgroundGradientEnd ?? '#1e3a8a', bgOpacity)})`
                      : hexToRgba(st.backgroundColor ?? '#0f172a', bgOpacity),
                  border:
                    (st.backgroundBorderWidth ?? 0) > 0
                      ? `${st.backgroundBorderWidth}px solid ${st.backgroundBorderColor ?? 'rgba(255,255,255,0.25)'}`
                      : undefined,
                  borderLeft: st.showAccentBar ? `6px solid ${st.accentColor ?? '#fbbf24'}` : undefined,
                }
              : {
                  width: `${Math.min(1880, Math.max(320, st.boxWidth ?? 1640))}px`,
                  maxWidth: '94vw',
                  backgroundColor: 'transparent',
                }
          }
        >
          {st.showReference !== false && bible.activeReference && (
            <div
              className="uppercase tracking-[0.2em] font-bold mb-1.5"
              style={{
                fontSize: `${Math.max(16, Math.round((st.fontSize ?? 44) * 0.42))}px`,
                color: st.accentColor ?? '#fbbf24',
                textShadow: hasBg ? '0 2px 6px rgba(0,0,0,0.65)' : outlineShadow,
              }}
            >
              {bible.activeReference}
            </div>
          )}
          <div
            className="font-bold whitespace-pre-line"
            style={{
              fontSize: `${st.fontSize ?? 44}px`,
              fontWeight: st.fontWeight ?? 800,
              fontStyle: st.fontStyle ?? 'normal',
              textTransform: st.textTransform ?? 'none',
              letterSpacing: `${st.letterSpacing ?? 0}px`,
              lineHeight: st.lineHeight ?? 1.3,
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
    </div>
  );
};
