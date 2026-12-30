import React, { useEffect, useState } from 'react';
import { getStudioSocket } from '../../lib/socket';

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#000000').replace('#', '');
  if (clean.length !== 6) return `rgba(0, 0, 0, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Dedicated transparent OBS Browser Source route (/bible-output) for Bible Verses.
 * Editorial quote-card style: adapts to text width/height by default, with feathered
 * dark scrim backdrop, quotation marks, and full live customization.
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
    st.showQuotes !== false && bible.activeText
      ? `“${String(bible.activeText).trim()}”`
      : bible.activeText;

  return (
    <div className="fixed inset-0 w-screen h-screen bg-transparent overflow-hidden pointer-events-none">
      <div
        className={`fixed inset-x-0 flex ${justifyClass} px-14`}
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
          {/* Feathered editorial backdrop layer (adapts cleanly to text bounding box) */}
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

          {/* Crisp main verse quote */}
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
              fontFamily: st.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
              WebkitTextStroke: outlineW > 0 ? `${outlineW * 2}px ${outlineCol}` : undefined,
              paintOrder: outlineW > 0 ? 'stroke fill' : undefined,
              textShadow: outlineShadow,
            }}
          >
            {displayText}
          </div>

          {/* Reference line (e.g. "John 3:16 (KJV)") styled like the quote attribution */}
          {st.showReference !== false && bible.activeReference && (
            <div
              className={`relative z-10 mt-3 ${refAlignClass}`}
              style={{
                fontSize: `${Math.max(18, Math.round((st.fontSize ?? 46) * 0.62))}px`,
                fontWeight: Math.max(300, (st.fontWeight ?? 500) - 100),
                color: st.accentColor ?? '#facc15',
                fontFamily: st.fontFamily ?? '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
                letterSpacing: '0.02em',
                textShadow: hasBg ? '0 2px 10px rgba(0,0,0,0.65)' : outlineShadow,
              }}
            >
              {bible.activeReference}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
