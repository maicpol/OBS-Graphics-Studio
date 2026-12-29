import React from 'react';
import {
  Layers,
  Film,
  SlidersHorizontal,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  Trash2,
  Copy,
} from 'lucide-react';
import { getActiveLayout, useStudioStore } from '../../store/useStudioStore';
import { AnimationTimeline } from '../animation/AnimationTimeline';

export const BottomPanel: React.FC = () => {
  const bottomTab = useStudioStore((s) => s.bottomTab);
  const setBottomTab = useStudioStore((s) => s.setBottomTab);
  const layout = useStudioStore(getActiveLayout);
  const selectedIds = useStudioStore((s) => s.selectedElementIds);
  const selectElements = useStudioStore((s) => s.selectElements);
  const updateElement = useStudioStore((s) => s.updateElement);
  const reorderElement = useStudioStore((s) => s.reorderElement);
  const duplicateSelected = useStudioStore((s) => s.duplicateSelectedElements);
  const deleteSelected = useStudioStore((s) => s.deleteSelectedElements);
  const transition = useStudioStore((s) => s.transition);
  const setTransition = useStudioStore((s) => s.setTransition);
  const takeLive = useStudioStore((s) => s.takePreviewLayoutLive);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);

  const layers = [...(layout?.elements ?? [])].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <section className="h-52 shrink-0 bg-[#0d1320] border-t border-[#1f2b42] flex flex-col">
      {/* Tabs bar */}
      <div className="h-9 px-3 border-b border-[#1f2b42] flex items-center justify-between bg-[#101622]">
        <div className="flex items-center gap-1">
          {[
            { id: 'layers' as const, label: 'Layers', icon: Layers },
            { id: 'timeline' as const, label: 'Animation Timeline', icon: Film },
            { id: 'transitions' as const, label: 'Transitions', icon: SlidersHorizontal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = bottomTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setBottomTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={duplicateSelected}
            disabled={!selectedIds.length}
            title="Duplicate Selected"
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white disabled:opacity-30"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={deleteSelected}
            disabled={!selectedIds.length}
            title="Delete Selected"
            className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 disabled:opacity-30"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-2.5">
        {bottomTab === 'layers' && (
          <div className="space-y-1">
            {layers.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center">
                No elements in this layout yet. Add one from the Graphics Editor toolbar.
              </div>
            ) : (
              layers.map((el) => {
                const selected = selectedIds.includes(el.id);
                return (
                  <div
                    key={el.id}
                    onClick={() => selectElements([el.id])}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer border ${
                      selected
                        ? 'bg-blue-600/20 border-blue-500/40 text-white'
                        : 'bg-[#121a2b] border-transparent hover:border-[#283652] text-slate-300'
                    }`}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateElement(el.id, { visible: !el.visible }, true);
                      }}
                      className="text-slate-400 hover:text-white"
                      title="Toggle Visibility"
                    >
                      {el.visible ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateElement(el.id, { locked: !el.locked }, true);
                      }}
                      className="text-slate-400 hover:text-white"
                      title="Toggle Lock"
                    >
                      {el.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400 uppercase font-mono">
                      {el.type.replace('_', ' ')}
                    </span>
                    <span className="font-medium truncate flex-1">{el.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {el.animation.entrance.preset} / {el.animation.exit.preset}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          reorderElement(el.id, 'forward');
                        }}
                        className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-white"
                        title="Bring Forward"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          reorderElement(el.id, 'backward');
                        }}
                        className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-white"
                        title="Send Backward"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerLive(el.id, 'SHOW');
                        }}
                        className="ml-1 px-2 py-0.5 rounded bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-[10px] font-bold"
                      >
                        LIVE
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {bottomTab === 'timeline' && <AnimationTimeline compact />}

        {bottomTab === 'transitions' && (
          <div className="flex flex-wrap items-center gap-4 p-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Transition Type</label>
              <div className="flex gap-1.5">
                {(['cut', 'fade', 'move', 'custom'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTransition({ type: t })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase border ${
                      transition.type === t
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#161e2e] text-slate-300 border-[#283652]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {transition.type === 'move' && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Move Direction</label>
                <select
                  value={transition.moveDirection ?? 'left'}
                  onChange={(e) =>
                    setTransition({
                      moveDirection: e.target.value as 'left' | 'right' | 'top' | 'bottom' | 'center',
                    })
                  }
                  className="bg-[#161e2e] border border-[#283652] rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="left">From Left</option>
                  <option value="right">From Right</option>
                  <option value="top">From Top</option>
                  <option value="bottom">From Bottom</option>
                  <option value="center">Zoom / Morph</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Duration ({transition.duration.toFixed(2)}s)
              </label>
              <input
                type="range"
                min={0.1}
                max={3}
                step={0.05}
                value={transition.duration}
                onChange={(e) => setTransition({ duration: Number(e.target.value) })}
                className="w-44 accent-blue-500"
              />
            </div>

            <div className="flex items-end gap-2 ml-auto">
              <button
                onClick={() => takeLive({ type: 'cut', duration: 0.05 })}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white"
              >
                CUT TO LIVE
              </button>
              <button
                onClick={() => takeLive({ type: 'move', duration: transition.duration, moveDirection: transition.moveDirection ?? 'left' })}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white"
              >
                MOVE TO LIVE
              </button>
              <button
                onClick={() => takeLive({ type: 'fade', duration: transition.duration })}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white"
              >
                FADE TO LIVE
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
