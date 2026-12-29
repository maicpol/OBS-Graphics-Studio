import React, { useState } from 'react';
import { Plus, Play, Square, Radio } from 'lucide-react';
import {
  createDefaultAnimation,
  createDefaultStyle,
  LOWER_THIRD_TEMPLATES,
  type GraphicElement,
} from '@ogs/shared';
import { getActiveLayout, useStudioStore } from '../../store/useStudioStore';
import { BroadcastStage } from '../monitors/BroadcastStage';

export const LowerThirdDesigner: React.FC = () => {
  const layout = useStudioStore(getActiveLayout);
  const addElement = useStudioStore((s) => s.addElement);
  const updateElement = useStudioStore((s) => s.updateElement);
  const previewElement = useStudioStore((s) => s.previewElement);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);
  const previewStates = useStudioStore((s) => s.previewStates);
  const settings = useStudioStore((s) => s.settings);

  const lowerThirds = (layout?.elements ?? []).filter((e) => e.type === 'lower_third');
  const [selectedId, setSelectedId] = useState<string>(lowerThirds[0]?.id ?? '');
  const activeLT = lowerThirds.find((e) => e.id === selectedId) ?? lowerThirds[0];

  const handleAddFromTemplate = (tplId: string) => {
    const tpl = LOWER_THIRD_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const id = `el-lt-${Date.now()}`;
    const el: GraphicElement = {
      id,
      name: `${tpl.name} Lower Third`,
      type: 'lower_third',
      visible: true,
      locked: false,
      zIndex: 25,
      x: 96,
      y: 840,
      width: 820,
      height: 150,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      anchorX: 0,
      anchorY: 0.5,
      lowerThird: { ...tpl.data },
      style: createDefaultStyle({ fill: tpl.data.backgroundColor, borderRadius: 10 }),
      animation: createDefaultAnimation(),
    };
    addElement(el);
    setSelectedId(id);
  };

  return (
    <div className="p-4 h-full flex flex-col gap-4 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-lg font-bold text-white">Lower Third Designer</h2>
          <p className="text-xs text-slate-400">
            10 editable church broadcast templates with independent Entrance, Show, and Exit animations.
          </p>
        </div>
        {activeLT && (
          <div className="flex gap-2">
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
          </div>
        )}
      </div>

      {/* Live Preview Stage */}
      <div className="h-56 shrink-0 rounded-xl border border-[#23314c] overflow-hidden checker-bg">
        <BroadcastStage
          elements={activeLT ? [activeLT] : []}
          resolution={settings.resolution}
          activeStates={previewStates}
          mode="preview"
        />
      </div>

      {/* Editor + Template Picker */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4 overflow-hidden">
        {/* Active Lower Third Form */}
        <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 overflow-y-auto space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Prepared Lower Thirds</span>
            <select
              value={activeLT?.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
            >
              {lowerThirds.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name}
                </option>
              ))}
            </select>
          </div>

          {activeLT?.lowerThird && (
            <div className="space-y-2.5">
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
                  <label className="block text-[10px] text-slate-400 mb-0.5">Subtitle / Designation</label>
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
                  <label className="block text-[10px] text-slate-400 mb-0.5">Event Title</label>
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
                  <label className="block text-[10px] text-slate-400 mb-0.5">Scripture Reference</label>
                  <input
                    value={activeLT.lowerThird.scriptureRef}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, scriptureRef: e.target.value },
                      })
                    }
                    className="w-full bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white"
                  />
                </div>
              </div>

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
                  <label className="block text-[10px] text-slate-400 mb-0.5">Layout Variant</label>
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
                    {['classic', 'modern', 'minimal', 'split', 'card', 'ribbon'].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeLT.lowerThird.showLogo}
                    onChange={(e) =>
                      updateElement(activeLT.id, {
                        lowerThird: { ...activeLT.lowerThird!, showLogo: e.target.checked },
                      })
                    }
                    className="accent-blue-500 w-4 h-4"
                  />
                  <span>Show Logo</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* 10 Template Cards */}
        <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 overflow-y-auto">
          <div className="text-xs font-bold text-white mb-3">
            10 Starter Templates (Click to Add)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {LOWER_THIRD_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => handleAddFromTemplate(tpl.id)}
                className="text-left p-3 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] hover:border-blue-500/50 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{tpl.name}</span>
                  <Plus className="w-3.5 h-3.5 text-blue-400 opacity-70 group-hover:opacity-100" />
                </div>
                <div
                  className="h-1.5 rounded-full mt-2 mb-1.5"
                  style={{ backgroundColor: tpl.data.accentColor }}
                />
                <p className="text-[10px] text-slate-400 line-clamp-2">{tpl.description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
