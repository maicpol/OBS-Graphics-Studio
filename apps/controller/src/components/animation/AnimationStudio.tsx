import React from 'react';
import { Trash2 } from 'lucide-react';
import { getActiveLayout, useStudioStore } from '../../store/useStudioStore';
import { AnimationInspector } from './AnimationInspector';
import { AnimationTimeline } from './AnimationTimeline';
import { BroadcastStage } from '../monitors/BroadcastStage';

export const AnimationStudio: React.FC = () => {
  const layout = useStudioStore(getActiveLayout);
  const selectedIds = useStudioStore((s) => s.selectedElementIds);
  const selectElements = useStudioStore((s) => s.selectElements);
  const updateElement = useStudioStore((s) => s.updateElement);
  const previewStates = useStudioStore((s) => s.previewStates);
  const settings = useStudioStore((s) => s.settings);
  const presets = useStudioStore((s) => s.animationPresets);
  const deletePreset = useStudioStore((s) => s.deleteAnimationPreset);

  const element = layout?.elements.find((e) => selectedIds.includes(e.id)) ?? layout?.elements[0];

  return (
    <div className="p-4 h-full flex flex-col gap-3 overflow-hidden">
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-4 overflow-hidden">
        {/* Stage Preview */}
        <div className="lg:col-span-2 flex flex-col gap-3 min-h-0">
          <div className="flex-1 min-h-0 rounded-xl border border-[#23314c] overflow-hidden checker-bg relative">
            <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded bg-emerald-600/90 text-white text-[10px] font-bold tracking-wider">
              ANIMATION PREVIEW STAGE
            </div>
            <BroadcastStage
              elements={element ? [element] : []}
              resolution={settings.resolution}
              activeStates={previewStates}
              mode="preview"
            />
          </div>

          {/* Element selector strip */}
          <div className="flex flex-wrap gap-1.5 shrink-0">
            {(layout?.elements ?? []).map((el) => (
              <button
                key={el.id}
                onClick={() => selectElements([el.id])}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  el.id === element?.id
                    ? 'bg-blue-600/25 border-blue-500/50 text-blue-200'
                    : 'bg-[#101622] border-[#1f2b42] text-slate-400 hover:text-white'
                }`}
              >
                {el.name}
              </button>
            ))}
          </div>
        </div>

        {/* Inspector + Saved Presets */}
        <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 overflow-y-auto space-y-4">
          {element ? (
            <AnimationInspector element={element} />
          ) : (
            <div className="text-xs text-slate-500 text-center py-8">
              Add an element to configure animations.
            </div>
          )}

          {presets.length > 0 && element && (
            <div className="pt-3 border-t border-[#1f2b42] space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Saved Animation Presets
              </div>
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between bg-[#161e2e] px-2.5 py-1.5 rounded-lg text-xs"
                >
                  <button
                    onClick={() =>
                      updateElement(element.id, {
                        animation: JSON.parse(JSON.stringify(p.animation)),
                      })
                    }
                    className="text-blue-300 hover:text-blue-200 font-medium text-left flex-1 truncate"
                  >
                    Apply: {p.name}
                  </button>
                  <button
                    onClick={() => deletePreset(p.id)}
                    className="text-slate-500 hover:text-red-400 ml-2"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Timeline */}
      <div className="h-56 shrink-0 bg-[#0d1320] border border-[#1f2b42] rounded-xl p-3">
        <AnimationTimeline />
      </div>
    </div>
  );
};
