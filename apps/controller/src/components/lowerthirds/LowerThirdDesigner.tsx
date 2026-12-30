import React, { useState } from 'react';
import { Plus, Play, Square, Radio, Upload, Copy, Trash2, Clock } from 'lucide-react';
import {
  createDefaultAnimation,
  createDefaultStyle,
  LOWER_THIRD_TEMPLATES,
  type GraphicElement,
  type LogoColorMode,
  type LowerThirdPosition,
} from '@ogs/shared';
import { BROADCAST_FONTS, FONT_WEIGHTS } from '../../lib/fonts';
import { api } from '../../lib/api';
import { getActiveLayout, getActiveProgram, useStudioStore } from '../../store/useStudioStore';
import { BroadcastStage } from '../monitors/BroadcastStage';

const LOGO_MODES: Array<{ value: LogoColorMode; label: string }> = [
  { value: 'tint-accent', label: 'Adapt to Theme Accent' },
  { value: 'tint-text', label: 'Adapt to Text Color' },
  { value: 'tint-white', label: 'Pure White' },
  { value: 'tint-dark', label: 'Dark Slate' },
  { value: 'original', label: 'Original Logo Colors' },
];

export const LowerThirdDesigner: React.FC = () => {
  const program = useStudioStore(getActiveProgram);
  const layout = useStudioStore(getActiveLayout);
  const addElement = useStudioStore((s) => s.addElement);
  const updateElement = useStudioStore((s) => s.updateElement);
  const updateElementsBatch = useStudioStore((s) => s.updateElementsBatch);
  const previewElement = useStudioStore((s) => s.previewElement);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);
  const previewStates = useStudioStore((s) => s.previewStates);
  const programOutput = useStudioStore((s) => s.programOutput);
  const settings = useStudioStore((s) => s.settings);
  const refreshMedia = useStudioStore((s) => s.refreshMedia);

  const lowerThirds = (layout?.elements ?? []).filter((e) => e.type === 'lower_third');
  const [selectedId, setSelectedId] = useState<string>(lowerThirds[0]?.id ?? '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const activeLT = lowerThirds.find((e) => e.id === selectedId) ?? lowerThirds[0];

  const handleAddBlankOrTemplate = (tplId: string) => {
    const tpl = LOWER_THIRD_TEMPLATES.find((t) => t.id === tplId) ?? LOWER_THIRD_TEMPLATES[0];
    const id = `el-lt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const accent = program?.theme.accentColor ?? tpl.data.accentColor;
    const el: GraphicElement = {
      id,
      name: `${layout?.name ?? 'Part'} • Entry ${lowerThirds.length + 1}`,
      type: 'lower_third',
      visible: lowerThirds.length === 0,
      locked: false,
      zIndex: 20 + lowerThirds.length,
      x: tpl.data.layoutVariant.startsWith('tv-') ? 320 : 96,
      y: tpl.data.layoutVariant.startsWith('tv-') ? 825 : 840,
      width: tpl.data.layoutVariant.startsWith('tv-') ? 1280 : 820,
      height: tpl.data.layoutVariant.startsWith('tv-') ? 180 : 150,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      anchorX: 0,
      anchorY: 0.5,
      lowerThird: {
        ...tpl.data,
        eventTitle: program?.name ?? tpl.data.eventTitle,
        programPart: layout?.name ?? 'Main',
        accentColor: accent,
        logoColorMode: 'tint-accent',
        autoShowEnabled: false,
        autoShowDelay: 1.5,
        autoHideEnabled: true,
        autoHideDuration: 8,
        cueOrder: lowerThirds.length + 1,
      },
      style: createDefaultStyle({ fill: tpl.data.backgroundColor, borderRadius: 10 }),
      animation: createDefaultAnimation(),
    };
    addElement(el);
    setSelectedId(id);
  };

  const applyPosition = (lt: GraphicElement, pos: LowerThirdPosition) => {
    const x =
      pos === 'bottom-left'
        ? 96
        : pos === 'bottom-center'
          ? Math.round((1920 - lt.width) / 2)
          : Math.round(1920 - lt.width - 96);
    const y = 840;
    const textAlign = pos === 'bottom-center' ? 'center' : pos === 'bottom-right' ? 'right' : 'left';
    updateElement(lt.id, {
      x,
      y,
      lowerThird: { ...lt.lowerThird!, position: pos, textAlign },
    });
  };

  const handleDuplicate = (lt: GraphicElement) => {
    const id = `el-lt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const copy: GraphicElement = {
      ...(JSON.parse(JSON.stringify(lt)) as GraphicElement),
      id,
      name: `${lt.name} (Copy)`,
      visible: false,
    };
    addElement(copy);
    setSelectedId(id);
  };

  const handleDelete = (id: string) => {
    updateElementsBatch((els) => els.filter((e) => e.id !== id), true);
    if (selectedId === id) {
      const next = lowerThirds.find((e) => e.id !== id);
      setSelectedId(next?.id ?? '');
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeLT?.lowerThird) return;
    setUploadingLogo(true);
    try {
      const asset = await api.uploadMedia(file, 'Logos', 'lower-third,logo');
      await refreshMedia();
      updateElement(activeLT.id, {
        lowerThird: {
          ...activeLT.lowerThird,
          showLogo: true,
          logoUrl: asset.url,
          logoColorMode: activeLT.lowerThird.logoColorMode ?? 'tint-accent',
        },
      });
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  return (
    <div className="p-4 h-full flex flex-col gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-lg font-bold text-white">
            Lower Third Designer — {layout?.name}
          </h2>
          <p className="text-xs text-slate-400">
            Multiple entries per program part, theme-adaptive uploaded logos, and automatic Show/Hide timing.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleAddBlankOrTemplate(LOWER_THIRD_TEMPLATES[1].id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Entry
          </button>
          {activeLT && (
            <>
              <button
                onClick={() => previewElement(activeLT.id, 'VISIBLE')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Preview In
              </button>
              <button
                onClick={() => previewElement(activeLT.id, 'HIDDEN')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-slate-200 text-xs font-semibold"
              >
                <Square className="w-3.5 h-3.5" />
                Preview Out
              </button>
              <button
                onClick={() => triggerLive(activeLT.id, 'SHOW')}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
              >
                <Radio className="w-3.5 h-3.5" />
                TAKE LIVE
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Preview Stage */}
      <div className="h-48 shrink-0 rounded-xl border border-[#23314c] overflow-hidden checker-bg">
        <BroadcastStage
          elements={activeLT ? [activeLT] : []}
          resolution={settings.resolution}
          activeStates={previewStates}
          mode="preview"
        />
      </div>

      {/* Three-column workspace: Cue Queue | Active Editor | Templates */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
        {/* Column 1: Multiple Entries for this Program Part */}
        <div className="lg:col-span-3 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 overflow-y-auto space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              Entries ({lowerThirds.length})
            </span>
            <button
              onClick={() => handleAddBlankOrTemplate(LOWER_THIRD_TEMPLATES[0].id)}
              className="text-[10px] px-2 py-0.5 rounded bg-blue-600/20 text-blue-300 border border-blue-500/40 font-semibold"
            >
              + New
            </button>
          </div>
          {lowerThirds.length === 0 ? (
            <div className="text-[11px] text-slate-500 text-center py-6">
              Click &quot;Add Entry&quot; or choose a template.
            </div>
          ) : (
            lowerThirds.map((lt, idx) => {
              const selected = lt.id === activeLT?.id;
              const isLive = programOutput.activeStates[lt.id]?.target === 'VISIBLE';
              return (
                <div
                  key={lt.id}
                  onClick={() => setSelectedId(lt.id)}
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all space-y-1.5 ${
                    selected
                      ? 'bg-blue-600/20 border-blue-500/50'
                      : 'bg-[#161e2e] border-transparent hover:border-[#283652]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isLive ? 'bg-red-500 animate-pulse' : 'bg-slate-600'
                        }`}
                      />
                      <span className="text-xs font-semibold text-white truncate">
                        {idx + 1}. {lt.lowerThird?.mainTitle || lt.name}
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {lt.lowerThird?.subtitle || lt.lowerThird?.programPart || layout?.name}
                  </div>
                  {(lt.lowerThird?.autoShowEnabled || lt.lowerThird?.autoHideEnabled) && (
                    <div className="flex items-center gap-1.5 text-[9px] text-amber-300">
                      <Clock className="w-2.5 h-2.5" />
                      {lt.lowerThird.autoShowEnabled && `In: ${lt.lowerThird.autoShowDelay ?? 1.5}s`}
                      {lt.lowerThird.autoHideEnabled && `Out: ${lt.lowerThird.autoHideDuration ?? 8}s`}
                      {lt.lowerThird.autoLoopEnabled && lt.lowerThird.autoShowEnabled && lt.lowerThird.autoHideEnabled && (
                        <span className="px-1 rounded bg-emerald-500/20 text-emerald-300 font-semibold">Loop</span>
                      )}
                    </div>
                  )}
                  <div className="flex gap-1 pt-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerLive(lt.id, isLive ? 'HIDE' : 'SHOW');
                      }}
                      className={`flex-1 py-0.5 rounded text-[10px] font-bold ${
                        isLive
                          ? 'bg-slate-800 text-slate-200'
                          : 'bg-red-600/80 hover:bg-red-600 text-white'
                      }`}
                    >
                      {isLive ? 'HIDE' : 'SHOW'}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicate(lt);
                      }}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title="Duplicate Entry"
                    >
                      <Copy className="w-2.5 h-2.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(lt.id);
                      }}
                      className="p-1 rounded bg-slate-800 hover:bg-red-600/40 text-slate-300 hover:text-red-200"
                      title="Delete Entry"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Column 2: Active Entry Editor + Logo Upload + Auto Timing */}
        <div className="lg:col-span-5 bg-[#101622] border border-[#1f2b42] rounded-xl p-4 overflow-y-auto space-y-3 text-xs">
          {activeLT?.lowerThird ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Main Title / Speaker</label>
                  <input
                    value={activeLT.lowerThird.mainTitle}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: {
                          ...activeLT.lowerThird!,
                          mainTitle: e.target.value,
                          speakerName: e.target.value,
                        },
                      })
                    }
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Subtitle / Role</label>
                  <input
                    value={activeLT.lowerThird.subtitle}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, subtitle: e.target.value },
                      })
                    }
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Event / Program Label</label>
                  <input
                    value={activeLT.lowerThird.eventTitle}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, eventTitle: e.target.value },
                      })
                    }
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Program Part Tag</label>
                  <input
                    value={activeLT.lowerThird.programPart ?? layout?.name ?? ''}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, programPart: e.target.value },
                      })
                    }
                    placeholder="e.g. Sermon, Special Music"
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>

              {/* Theme Colors & Variant */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Accent Color</label>
                  <input
                    type="color"
                    value={activeLT.lowerThird.accentColor}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, accentColor: e.target.value },
                      })
                    }
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Text Color</label>
                  <input
                    type="color"
                    value={activeLT.lowerThird.textColor}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, textColor: e.target.value },
                      })
                    }
                    className="w-full h-8 rounded cursor-pointer bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-0.5">Style Variant</label>
                  <select
                    value={activeLT.lowerThird.layoutVariant}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: {
                          ...activeLT.lowerThird!,
                          layoutVariant: e.target.value as NonNullable<
                            typeof activeLT.lowerThird
                          >['layoutVariant'],
                        },
                      })
                    }
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
                  >
                    {['classic', 'modern', 'minimal', 'split', 'card', 'ribbon', 'tv-headline', 'tv-live-ticker', 'tv-channel-split'].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Lower Third Position (Bottom-Left / Bottom-Center / Bottom-Right) */}
              <div className="p-2.5 rounded-lg bg-[#0b101b] border border-[#1f2b42] space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                  Screen Position
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'bottom-left', label: 'Bottom Left' },
                    { id: 'bottom-center', label: 'Bottom Center' },
                    { id: 'bottom-right', label: 'Bottom Right' },
                  ] as const).map((opt) => {
                    const active = (activeLT.lowerThird?.position ?? 'bottom-left') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => applyPosition(activeLT, opt.id)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          active
                            ? 'bg-blue-600 border-blue-400 text-white'
                            : 'bg-[#161e2e] border-[#283652] text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TV Broadcast Options */}
              {activeLT.lowerThird.layoutVariant.startsWith('tv-') && (
                <div className="p-2.5 rounded-lg bg-[#0b101b] border border-cyan-500/35 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    TV Broadcast Controls
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-200">
                      <input
                        type="checkbox"
                        checked={activeLT.lowerThird.showLiveBadge ?? activeLT.lowerThird.layoutVariant === 'tv-live-ticker'}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              showLiveBadge: e.target.checked,
                            },
                          })
                        }
                        className="accent-cyan-500"
                      />
                      LIVE Badge
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(activeLT.lowerThird.showClock)}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              showClock: e.target.checked,
                            },
                          })
                        }
                        className="accent-cyan-500"
                      />
                      Live Clock
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Badge Text</label>
                      <input
                        value={activeLT.lowerThird.liveBadgeText ?? 'LIVE'}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              liveBadgeText: e.target.value,
                            },
                          })
                        }
                        className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Channel Label</label>
                      <input
                        value={activeLT.lowerThird.channelLabel ?? 'CHANNEL'}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              channelLabel: e.target.value,
                            },
                          })
                        }
                        className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">
                      Slant Angle ({activeLT.lowerThird.skewAngle ?? -24}°)
                    </label>
                    <input
                      type="range"
                      min={-36}
                      max={0}
                      value={activeLT.lowerThird.skewAngle ?? -24}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            skewAngle: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-cyan-500"
                    />
                  </div>
                </div>
              )}

              {/* Full Font Customization */}
              <div className="p-2.5 rounded-lg bg-[#0b101b] border border-[#1f2b42] space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                  Typography (Fully Customizable)
                </div>

                {/* Title Font */}
                <div className="space-y-1.5">
                  <div className="text-[10px] text-slate-400 font-semibold">Title Font</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={activeLT.lowerThird.titleFontFamily ?? 'Inter, system-ui, sans-serif'}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: { ...activeLT.lowerThird!, titleFontFamily: e.target.value },
                        })
                      }
                      className="bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                    >
                      {BROADCAST_FONTS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={activeLT.lowerThird.titleFontFamily ?? ''}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: { ...activeLT.lowerThird!, titleFontFamily: e.target.value },
                        })
                      }
                      placeholder="Custom font name..."
                      className="bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <input
                      type="number"
                      min={14}
                      max={120}
                      value={activeLT.lowerThird.titleFontSize ?? 42}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            titleFontSize: Number(e.target.value),
                          },
                        })
                      }
                      title="Title Size (px)"
                      className="bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white font-mono"
                    />
                    <select
                      value={activeLT.lowerThird.titleFontWeight ?? 700}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            titleFontWeight: Number(e.target.value),
                          },
                        })
                      }
                      className="bg-[#161e2e] border border-[#283652] rounded px-1 py-1 text-[10px] text-white"
                    >
                      {FONT_WEIGHTS.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.value}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activeLT.lowerThird.titleTextTransform ?? 'none'}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            titleTextTransform: e.target.value as 'none' | 'uppercase' | 'lowercase' | 'capitalize',
                          },
                        })
                      }
                      className="bg-[#161e2e] border border-[#283652] rounded px-1 py-1 text-[10px] text-white"
                    >
                      <option value="none">Normal</option>
                      <option value="uppercase">ABC</option>
                      <option value="capitalize">Abc</option>
                      <option value="lowercase">abc</option>
                    </select>
                    <button
                      onClick={() =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            titleFontStyle:
                              activeLT.lowerThird!.titleFontStyle === 'italic' ? 'normal' : 'italic',
                          },
                        })
                      }
                      className={`rounded border text-[10px] font-serif italic ${
                        activeLT.lowerThird.titleFontStyle === 'italic'
                          ? 'bg-purple-600 border-purple-400 text-white'
                          : 'bg-[#161e2e] border-[#283652] text-slate-300'
                      }`}
                    >
                      Italic
                    </button>
                  </div>
                </div>

                {/* Subtitle Font */}
                <div className="space-y-1.5 pt-1.5 border-t border-[#1f2b42]">
                  <div className="text-[10px] text-slate-400 font-semibold">Subtitle Font</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={
                        activeLT.lowerThird.subtitleFontFamily ??
                        activeLT.lowerThird.titleFontFamily ??
                        'Inter, system-ui, sans-serif'
                      }
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            subtitleFontFamily: e.target.value,
                          },
                        })
                      }
                      className="bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                    >
                      {BROADCAST_FONTS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={activeLT.lowerThird.subtitleFontFamily ?? ''}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            subtitleFontFamily: e.target.value,
                          },
                        })
                      }
                      placeholder="Custom font name..."
                      className="bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[10px] text-white"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <input
                      type="number"
                      min={10}
                      max={80}
                      value={activeLT.lowerThird.subtitleFontSize ?? 23}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            subtitleFontSize: Number(e.target.value),
                          },
                        })
                      }
                      title="Subtitle Size (px)"
                      className="bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white font-mono"
                    />
                    <select
                      value={activeLT.lowerThird.subtitleFontWeight ?? 500}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            subtitleFontWeight: Number(e.target.value),
                          },
                        })
                      }
                      className="bg-[#161e2e] border border-[#283652] rounded px-1 py-1 text-[10px] text-white"
                    >
                      {FONT_WEIGHTS.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.value}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step={0.5}
                      min={-2}
                      max={20}
                      value={activeLT.lowerThird.subtitleLetterSpacing ?? 0}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            subtitleLetterSpacing: Number(e.target.value),
                          },
                        })
                      }
                      title="Letter Spacing (px)"
                      className="bg-[#161e2e] border border-[#283652] rounded px-1.5 py-1 text-[10px] text-white font-mono"
                    />
                    <button
                      onClick={() =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            subtitleFontStyle:
                              activeLT.lowerThird!.subtitleFontStyle === 'italic' ? 'normal' : 'italic',
                          },
                        })
                      }
                      className={`rounded border text-[10px] font-serif italic ${
                        activeLT.lowerThird.subtitleFontStyle === 'italic'
                          ? 'bg-purple-600 border-purple-400 text-white'
                          : 'bg-[#161e2e] border-[#283652] text-slate-300'
                      }`}
                    >
                      Italic
                    </button>
                  </div>
                </div>
              </div>

              {/* Upload Logo & Theme Color Adaptation */}
              <div className="p-3 rounded-lg bg-[#0b101b] border border-[#1f2b42] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">Custom Logo (Theme-Adaptive)</span>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={activeLT.lowerThird.showLogo}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: { ...activeLT.lowerThird!, showLogo: e.target.checked },
                        })
                      }
                      className="accent-blue-500"
                    />
                    Show
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingLogo ? 'Uploading...' : 'Upload My Logo'}
                    <input
                      type="file"
                      accept=".png,.svg,.webp,.jpg,.jpeg,.gif"
                      onChange={handleUploadLogo}
                      className="hidden"
                    />
                  </label>
                  <select
                    value={activeLT.lowerThird.logoColorMode ?? 'tint-accent'}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: {
                          ...activeLT.lowerThird!,
                          logoColorMode: e.target.value as LogoColorMode,
                        },
                      })
                    }
                    className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-[11px] text-slate-100"
                  >
                    {LOGO_MODES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Lower Third Background Picture / GIF */}
                <div className="space-y-1.5 pt-2 border-t border-[#1f2b42]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-blue-300">
                      Background Picture / GIF
                    </span>
                    {activeLT.lowerThird.backgroundImageUrl && (
                      <button
                        onClick={() =>
                          updateElement(activeLT.id, {
                            lowerThird: { ...activeLT.lowerThird!, backgroundImageUrl: '' },
                          })
                        }
                        className="text-[10px] text-red-300 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-semibold text-slate-100 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      Upload BG Image / GIF
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.svg,.gif"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !activeLT?.lowerThird) return;
                          try {
                            const asset = await api.uploadMedia(file, 'Backgrounds', 'lower-third-bg');
                            await refreshMedia();
                            updateElement(activeLT.id, {
                              lowerThird: {
                                ...activeLT.lowerThird,
                                backgroundImageUrl: asset.url,
                                backgroundImageFit: 'cover',
                                backgroundImageOpacity: 0.9,
                              },
                            });
                          } finally {
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {activeLT.lowerThird.backgroundImageUrl && (
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={activeLT.lowerThird.backgroundImageOpacity ?? 0.9}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              backgroundImageOpacity: Number(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-blue-500"
                        title="Background Image/GIF Opacity"
                      />
                    )}
                  </div>
                </div>

                {/* Logo Glow & Shadow Customization */}
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#1f2b42]">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-cyan-300">
                      <input
                        type="checkbox"
                        checked={Boolean(activeLT.lowerThird.logoGlowEnabled)}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              logoGlowEnabled: e.target.checked,
                              logoGlowColor:
                                activeLT.lowerThird!.logoGlowColor ||
                                activeLT.lowerThird!.accentColor,
                            },
                          })
                        }
                        className="accent-cyan-500"
                      />
                      Logo Glow
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        disabled={!activeLT.lowerThird.logoGlowEnabled}
                        value={
                          activeLT.lowerThird.logoGlowColor || activeLT.lowerThird.accentColor
                        }
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              logoGlowColor: e.target.value,
                            },
                          })
                        }
                        className="w-8 h-6 rounded cursor-pointer bg-transparent disabled:opacity-40"
                      />
                      <input
                        type="range"
                        min={2}
                        max={36}
                        disabled={!activeLT.lowerThird.logoGlowEnabled}
                        value={activeLT.lowerThird.logoGlowIntensity ?? 12}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              logoGlowIntensity: Number(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-cyan-500 disabled:opacity-40"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(activeLT.lowerThird.logoShadowEnabled)}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              logoShadowEnabled: e.target.checked,
                              logoShadowColor:
                                activeLT.lowerThird!.logoShadowColor || '#000000',
                            },
                          })
                        }
                        className="accent-blue-500"
                      />
                      Logo Shadow
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        disabled={!activeLT.lowerThird.logoShadowEnabled}
                        value={activeLT.lowerThird.logoShadowColor || '#000000'}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              logoShadowColor: e.target.value,
                            },
                          })
                        }
                        className="w-8 h-6 rounded cursor-pointer bg-transparent disabled:opacity-40"
                      />
                      <input
                        type="range"
                        min={0}
                        max={36}
                        disabled={!activeLT.lowerThird.logoShadowEnabled}
                        value={activeLT.lowerThird.logoShadowBlur ?? 10}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              logoShadowBlur: Number(e.target.value),
                            },
                          })
                        }
                        className="flex-1 accent-blue-500 disabled:opacity-40"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Cinematic Section Stagger Timing */}
              <div className="p-2.5 rounded-lg bg-[#0b101b] border border-purple-500/30 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                    Cinematic Section Stagger
                  </span>
                  <span className="text-[10px] font-mono text-slate-300">
                    {((activeLT.lowerThird.staggerDelay ?? 0.09) * 1000).toFixed(0)}ms / section
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.28}
                  step={0.01}
                  value={activeLT.lowerThird.staggerDelay ?? 0.09}
                  onChange={(e) =>
                    updateElement(activeLT.id, {
                      lowerThird: {
                        ...activeLT.lowerThird!,
                        staggerDelay: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-purple-500"
                />
              </div>

              {/* Automatic Show / Automatic Hide Timing */}
              <div className="p-3 rounded-lg bg-[#0b101b] border border-amber-500/30 space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-amber-300">
                  <Clock className="w-3.5 h-3.5" />
                  Automatic Show &amp; Hide Timing
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(activeLT.lowerThird.autoShowEnabled)}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              autoShowEnabled: e.target.checked,
                              autoShowDelay: activeLT.lowerThird!.autoShowDelay ?? 1.5,
                            },
                          })
                        }
                        className="accent-emerald-500 w-3.5 h-3.5"
                      />
                      Auto-Show Delay
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      step={0.5}
                      disabled={!activeLT.lowerThird.autoShowEnabled}
                      value={activeLT.lowerThird.autoShowDelay ?? 1.5}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            autoShowDelay: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full bg-[#161e2e] border border-[#283652] disabled:opacity-40 rounded px-2 py-1 text-white font-mono"
                    />
                    <span className="text-[10px] text-slate-500">Seconds after layout goes live</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(activeLT.lowerThird.autoHideEnabled)}
                        onChange={(e) =>
                          updateElement(activeLT.id, {
                            lowerThird: {
                              ...activeLT.lowerThird!,
                              autoHideEnabled: e.target.checked,
                              autoHideDuration: activeLT.lowerThird!.autoHideDuration ?? 8,
                            },
                          })
                        }
                        className="accent-red-500 w-3.5 h-3.5"
                      />
                      Auto-Hide After
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      step={0.5}
                      disabled={!activeLT.lowerThird.autoHideEnabled}
                      value={activeLT.lowerThird.autoHideDuration ?? 8}
                      onChange={(e) =>
                        updateElement(activeLT.id, {
                          lowerThird: {
                            ...activeLT.lowerThird!,
                            autoHideDuration: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full bg-[#161e2e] border border-[#283652] disabled:opacity-40 rounded px-2 py-1 text-white font-mono"
                    />
                    <span className="text-[10px] text-slate-500">Triggers Exit animation automatically</span>
                  </div>
                </div>
                <label className="flex items-center gap-2 pt-1.5 border-t border-[#1f2b42] cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    disabled={!activeLT.lowerThird.autoShowEnabled || !activeLT.lowerThird.autoHideEnabled}
                    checked={Boolean(activeLT.lowerThird.autoLoopEnabled)}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: {
                          ...activeLT.lowerThird!,
                          autoLoopEnabled: e.target.checked,
                        },
                      })
                    }
                    className="accent-blue-500 w-3.5 h-3.5 disabled:opacity-40"
                  />
                  <span className={(!activeLT.lowerThird.autoShowEnabled || !activeLT.lowerThird.autoHideEnabled) ? 'opacity-50' : ''}>
                    Auto-Loop Show / Hide
                  </span>
                  <span className="text-[10px] text-slate-500 ml-auto">
                    Repeats until hidden manually
                  </span>
                </label>
              </div>
            </>
          ) : (
            <div className="text-slate-500 text-center py-8">
              Select or add a lower third entry to edit.
            </div>
          )}
        </div>

        {/* Column 3: 10 Starter Templates */}
        <div className="lg:col-span-4 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 overflow-y-auto">
          <div className="text-xs font-bold text-white mb-2">
            13 Broadcast Templates (Click to Add)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {LOWER_THIRD_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => handleAddBlankOrTemplate(tpl.id)}
                className="text-left p-2.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] hover:border-blue-500/50 transition-all group"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-white truncate">{tpl.name}</span>
                  <Plus className="w-3 h-3 text-blue-400 shrink-0" />
                </div>
                <div
                  className="h-1 rounded-full mt-1.5"
                  style={{ backgroundColor: tpl.data.accentColor }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
