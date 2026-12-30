import React, { useState } from 'react';
import { Sliders, Sparkles, Type as TypeIcon, Radio } from 'lucide-react';
import { getActiveLayout, getActiveProgram, useStudioStore } from '../../store/useStudioStore';
import { AnimationInspector } from '../animation/AnimationInspector';
import { DirectCaptureControls } from '../obs/DirectCaptureControls';
import { BROADCAST_FONTS, FONT_WEIGHTS } from '../../lib/fonts';
import { api } from '../../lib/api';

export const PropertiesPanel: React.FC = () => {
  const [tab, setTab] = useState<'design' | 'animation'>('design');
  const program = useStudioStore(getActiveProgram);
  const layout = useStudioStore(getActiveLayout);
  const selectedIds = useStudioStore((s) => s.selectedElementIds);
  const updateElement = useStudioStore((s) => s.updateElement);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);

  const element = layout?.elements.find((e) => selectedIds.includes(e.id));

  if (!element) {
    return (
      <aside className="w-80 shrink-0 bg-[#0d1320] border-l border-[#1f2b42] p-5 flex items-center justify-center text-center">
        <div className="text-xs text-slate-500">
          Select an element on the canvas or in the Layers panel to edit its properties and
          3-phase animations.
        </div>
      </aside>
    );
  }

  const updateStyle = (patch: Partial<typeof element.style>) => {
    updateElement(element.id, { style: { ...element.style, ...patch } });
  };

  const updateLT = (patch: Partial<NonNullable<typeof element.lowerThird>>) => {
    if (!element.lowerThird) return;
    updateElement(element.id, { lowerThird: { ...element.lowerThird, ...patch } });
  };

  return (
    <aside className="w-80 shrink-0 bg-[#0d1320] border-l border-[#1f2b42] flex flex-col overflow-hidden">
      {/* Element header */}
      <div className="p-3 border-b border-[#1f2b42] bg-[#101622] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <input
            value={element.name}
            onChange={(e) => updateElement(element.id, { name: e.target.value })}
            className="bg-transparent text-xs font-bold text-white border-b border-transparent focus:border-blue-500 focus:outline-none flex-1 min-w-0"
          />
          {program && (
            <button
              onClick={() => {
                const th = program.theme;
                const patch: Partial<typeof element> = {
                  style: {
                    ...element.style,
                    fill: th.primaryColor,
                    gradientEnd: th.secondaryColor,
                    borderColor: th.accentColor,
                    glowColor: th.accentColor,
                    textColor: th.textColor,
                    fontFamily: element.type === 'text' ? th.fontHeading : th.fontBody,
                  },
                };
                if (element.lowerThird) {
                  patch.lowerThird = {
                    ...element.lowerThird,
                    backgroundColor: th.primaryColor,
                    secondaryColor: th.secondaryColor,
                    accentColor: th.accentColor,
                    textColor: th.textColor,
                    titleFontFamily: th.fontHeading,
                    subtitleFontFamily: th.fontBody,
                  };
                }
                updateElement(element.id, patch);
              }}
              title="Match colors & font to active Program theme"
              className="px-2 py-1 rounded bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-500/40 text-[10px] font-bold"
            >
              Theme
            </button>
          )}
          <button
            onClick={() => triggerLive(element.id, 'TAKE_LIVE')}
            title="Send this element live"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-[10px] font-bold"
          >
            <Radio className="w-3 h-3" />
            LIVE
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-[#0a0f1a] p-1 rounded-lg border border-[#1f2b42]">
          <button
            onClick={() => setTab('design')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-semibold ${
              tab === 'design' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="w-3 h-3" />
            Properties
          </button>
          <button
            onClick={() => setTab('animation')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded text-[11px] font-semibold ${
              tab === 'animation' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Animation
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {tab === 'animation' ? (
          <AnimationInspector element={element} />
        ) : (
          <>
            {/* Position & Transform */}
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Position &amp; Size
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'X', key: 'x' as const },
                  { label: 'Y', key: 'y' as const },
                  { label: 'Width', key: 'width' as const },
                  { label: 'Height', key: 'height' as const },
                  { label: 'Rotation (°)', key: 'rotation' as const },
                  { label: 'Z-Index', key: 'zIndex' as const },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] text-slate-400 mb-0.5">{f.label}</label>
                    <input
                      type="number"
                      value={Math.round(element[f.key])}
                      onChange={(e) => updateElement(element.id, { [f.key]: Number(e.target.value) })}
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100 font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Lower Third Content */}
            {element.type === 'lower_third' && element.lowerThird && (
              <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                  <TypeIcon className="w-3 h-3" />
                  Lower Third Content
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Main Title / Speaker</label>
                  <input
                    value={element.lowerThird.mainTitle}
                    onChange={(e) => updateLT({ mainTitle: e.target.value, speakerName: e.target.value })}
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Subtitle / Role</label>
                  <input
                    value={element.lowerThird.subtitle}
                    onChange={(e) => updateLT({ subtitle: e.target.value })}
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Event / Program Label</label>
                  <input
                    value={element.lowerThird.eventTitle}
                    onChange={(e) => updateLT({ eventTitle: e.target.value })}
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Accent</label>
                    <input
                      type="color"
                      value={element.lowerThird.accentColor}
                      onChange={(e) => updateLT({ accentColor: e.target.value })}
                      className="w-full h-8 bg-[#161e2e] border border-[#283652] rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Text Color</label>
                    <input
                      type="color"
                      value={element.lowerThird.textColor}
                      onChange={(e) => updateLT({ textColor: e.target.value })}
                      className="w-full h-8 bg-[#161e2e] border border-[#283652] rounded cursor-pointer"
                    />
                  </div>
                </div>
                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="text-slate-300">Show Church Logo</span>
                  <input
                    type="checkbox"
                    checked={element.lowerThird.showLogo}
                    onChange={(e) => updateLT({ showLogo: e.target.checked })}
                    className="accent-blue-500 w-4 h-4"
                  />
                </label>
              </div>
            )}

            {(element.type === 'presentation_frame' || element.type === 'slideshow_frame') && (
              <div className="p-2.5 rounded-lg bg-[#0b101b] border border-emerald-500/30">
                <DirectCaptureControls frameId={element.id} compact />
              </div>
            )}

            {/* Standalone Logo Color Adaptation */}
            {element.type === 'logo' && (
              <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  Logo Theme Adaptation
                </div>
                <select
                  value={element.logoColorMode ?? 'original'}
                  onChange={(e) =>
                    updateElement(element.id, {
                      logoColorMode: e.target.value as typeof element.logoColorMode,
                    })
                  }
                  className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                >
                  <option value="original">Original Logo Colors</option>
                  <option value="tint-accent">Adapt to Theme Accent</option>
                  <option value="tint-text">Adapt to Text Color</option>
                  <option value="tint-white">Pure White</option>
                  <option value="tint-dark">Dark Slate</option>
                  <option value="tint-primary">Adapt to Primary Color</option>
                </select>
              </div>
            )}

            {/* Text Content & Full Typography */}
            {element.type === 'text' && (
              <div className="space-y-2 pt-2 border-t border-[#1f2b42]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Text &amp; Typography
                </div>
                <textarea
                  rows={3}
                  value={element.text ?? ''}
                  onChange={(e) => updateElement(element.id, { text: e.target.value })}
                  className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                />
                <select
                  value={element.style.fontFamily}
                  onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                  className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                >
                  {BROADCAST_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <input
                  value={element.style.fontFamily}
                  onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                  placeholder="Custom installed font name..."
                  className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Size (px)</label>
                    <input
                      type="number"
                      value={element.style.fontSize}
                      onChange={(e) => updateStyle({ fontSize: Number(e.target.value) })}
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Weight</label>
                    <select
                      value={element.style.fontWeight}
                      onChange={(e) => updateStyle({ fontWeight: Number(e.target.value) })}
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                    >
                      {FONT_WEIGHTS.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Align</label>
                    <select
                      value={element.style.textAlign}
                      onChange={(e) =>
                        updateStyle({ textAlign: e.target.value as 'left' | 'center' | 'right' })
                      }
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Case</label>
                    <select
                      value={element.style.textTransform}
                      onChange={(e) =>
                        updateStyle({
                          textTransform: e.target.value as 'none' | 'uppercase' | 'lowercase' | 'capitalize',
                        })
                      }
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                    >
                      <option value="none">Normal</option>
                      <option value="uppercase">UPPERCASE</option>
                      <option value="capitalize">Capitalize</option>
                      <option value="lowercase">lowercase</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Letter Spacing</label>
                    <input
                      type="number"
                      step={0.5}
                      value={element.style.letterSpacing}
                      onChange={(e) => updateStyle({ letterSpacing: Number(e.target.value) })}
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Line Height</label>
                    <input
                      type="number"
                      step={0.05}
                      min={0.8}
                      max={3}
                      value={element.style.lineHeight}
                      onChange={(e) => updateStyle({ lineHeight: Number(e.target.value) })}
                      className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                    <input
                      type="checkbox"
                      checked={element.style.fontStyle === 'italic'}
                      onChange={(e) =>
                        updateStyle({ fontStyle: e.target.checked ? 'italic' : 'normal' })
                      }
                      className="accent-purple-500"
                    />
                    Italic
                  </label>
                  <input
                    type="color"
                    value={element.style.textColor}
                    onChange={(e) => updateStyle({ textColor: e.target.value })}
                    className="ml-auto w-8 h-6 rounded cursor-pointer bg-transparent"
                    title="Text Color"
                  />
                </div>
              </div>
            )}

            {/* Appearance & Gradient */}
            <div className="space-y-2.5 pt-2 border-t border-[#1f2b42]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Colors, Gradient &amp; Shape
              </div>

              {(element.type === 'rect' || element.type === 'circle') && (
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Shape Geometry</label>
                  <select
                    value={element.shapeKind ?? (element.type === 'circle' ? 'pill' : 'rect')}
                    onChange={(e) =>
                      updateElement(element.id, {
                        shapeKind: e.target.value as typeof element.shapeKind,
                      })
                    }
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                  >
                    <option value="rect">Rectangle</option>
                    <option value="pill">Pill / Capsule</option>
                    <option value="parallelogram">Parallelogram (TV Slant)</option>
                    <option value="accent_bar">Accent Bar</option>
                    <option value="triangle">Triangle</option>
                    <option value="diamond">Diamond</option>
                    <option value="hexagon">Hexagon</option>
                    <option value="star">Star</option>
                    <option value="cross">Cross</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Fill Mode</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['solid', 'gradient', 'transparent'] as const).map((fm) => (
                    <button
                      key={fm}
                      onClick={() => updateStyle({ fillType: fm })}
                      className={`py-1 rounded text-[10px] font-semibold capitalize border ${
                        element.style.fillType === fm
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-[#161e2e] border-[#283652] text-slate-300'
                      }`}
                    >
                      {fm}
                    </button>
                  ))}
                </div>
              </div>

              {element.style.fillType !== 'transparent' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      {element.style.fillType === 'gradient' ? 'Start Color' : 'Fill Color'}
                    </label>
                    <input
                      type="color"
                      value={element.style.fill.startsWith('#') ? element.style.fill : '#0f172a'}
                      onChange={(e) => updateStyle({ fill: e.target.value })}
                      className="w-full h-7 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  {element.style.fillType === 'gradient' && (
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">End Color</label>
                      <input
                        type="color"
                        value={
                          element.style.gradientEnd?.startsWith('#')
                            ? element.style.gradientEnd
                            : '#1e3a8a'
                        }
                        onChange={(e) => updateStyle({ gradientEnd: e.target.value })}
                        className="w-full h-7 rounded cursor-pointer bg-transparent"
                      />
                    </div>
                  )}
                </div>
              )}

              {element.style.fillType === 'gradient' && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Gradient Angle</span>
                    <span className="font-mono">{element.style.gradientAngle ?? 135}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={element.style.gradientAngle ?? 135}
                    onChange={(e) => updateStyle({ gradientAngle: Number(e.target.value) })}
                    className="w-full accent-cyan-500"
                  />
                  <div
                    className="h-3 rounded border border-white/10"
                    style={{
                      background: `linear-gradient(${element.style.gradientAngle ?? 135}deg, ${element.style.fill}, ${element.style.gradientEnd ?? '#1e3a8a'})`,
                    }}
                  />
                </div>
              )}

              {/* Picture / GIF Background for Any Element */}
              <div className="space-y-1.5 pt-1 border-t border-[#1f2b42]">
                <div className="text-[10px] text-slate-300 font-semibold">
                  Picture / GIF Background
                </div>
                <div className="flex gap-1.5">
                  <label className="flex-1 text-center py-1.5 rounded bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-blue-200 text-[10px] font-semibold cursor-pointer">
                    Upload Image / GIF
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.svg,.gif"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const asset = await api.uploadMedia(file, 'Backgrounds', 'element-bg');
                          if (element.type === 'logo') {
                            updateElement(element.id, { src: asset.url });
                          } else {
                            updateStyle({
                              backgroundImageUrl: asset.url,
                              backgroundImageFit: element.style.backgroundImageFit ?? 'cover',
                              backgroundImageOpacity: element.style.backgroundImageOpacity ?? 0.9,
                            });
                          }
                        } catch {
                          // ignore
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {element.style.backgroundImageUrl && (
                    <button
                      onClick={() => updateStyle({ backgroundImageUrl: '' })}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-red-600/40 text-slate-300 text-[10px]"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {element.style.backgroundImageUrl && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={element.style.backgroundImageFit ?? 'cover'}
                      onChange={(e) =>
                        updateStyle({
                          backgroundImageFit: e.target.value as 'cover' | 'contain' | 'fill',
                        })
                      }
                      className="bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white"
                    >
                      <option value="cover">Cover</option>
                      <option value="contain">Contain</option>
                      <option value="fill">Stretch</option>
                    </select>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={element.style.backgroundImageOpacity ?? 0.9}
                      onChange={(e) =>
                        updateStyle({ backgroundImageOpacity: Number(e.target.value) })
                      }
                      className="accent-blue-500"
                      title="Background Image/GIF Opacity"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">Border Color</label>
                <input
                  type="color"
                  value={
                    element.style.borderColor.startsWith('#')
                      ? element.style.borderColor
                      : '#3b82f6'
                  }
                  onChange={(e) => updateStyle({ borderColor: e.target.value })}
                  className="w-full h-7 rounded cursor-pointer bg-transparent"
                />
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  Blur ({element.style.blur}px)
                </label>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={element.style.blur}
                  onChange={(e) => updateStyle({ blur: Number(e.target.value) })}
                  className="w-full accent-purple-500"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  Opacity ({Math.round(element.style.opacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={element.style.opacity}
                  onChange={(e) => updateStyle({ opacity: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Border Width</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={element.style.borderWidth}
                    onChange={(e) => updateStyle({ borderWidth: Number(e.target.value) })}
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Radius</label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={element.style.borderRadius}
                    onChange={(e) => updateStyle({ borderRadius: Number(e.target.value) })}
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                  />
                </div>
              </div>
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={element.style.shadowEnabled}
                    onChange={(e) => updateStyle({ shadowEnabled: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Shadow
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={element.style.glowEnabled}
                    onChange={(e) => updateStyle({ glowEnabled: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Glow
                </label>
              </div>

              {element.style.glowEnabled && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Glow Color</label>
                    <input
                      type="color"
                      value={element.style.glowColor}
                      onChange={(e) => updateStyle({ glowColor: e.target.value })}
                      className="w-full h-7 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Glow Size ({element.style.glowIntensity}px)
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={40}
                      value={element.style.glowIntensity}
                      onChange={(e) => updateStyle({ glowIntensity: Number(e.target.value) })}
                      className="w-full accent-cyan-500 mt-1"
                    />
                  </div>
                </div>
              )}

              {element.style.shadowEnabled && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">Shadow Color</label>
                    <input
                      type="color"
                      value={
                        element.style.shadowColor.startsWith('#')
                          ? element.style.shadowColor
                          : '#000000'
                      }
                      onChange={(e) => updateStyle({ shadowColor: e.target.value })}
                      className="w-full h-7 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Shadow Blur ({element.style.shadowBlur}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={element.style.shadowBlur}
                      onChange={(e) => updateStyle({ shadowBlur: Number(e.target.value) })}
                      className="w-full accent-blue-500 mt-1"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Operator Hotkey */}
            <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Live Hotkey
              </div>
              <input
                value={element.hotkey ?? ''}
                onChange={(e) => updateElement(element.id, { hotkey: e.target.value })}
                placeholder="e.g. F1, F2, Ctrl+1"
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100 font-mono"
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
