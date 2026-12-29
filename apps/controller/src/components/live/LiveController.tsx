import React from 'react';
import { Radio, Eye, EyeOff, Edit3, Play, Square } from 'lucide-react';
import { getActiveLayout, getActiveProgram, useStudioStore } from '../../store/useStudioStore';
import { BroadcastStage } from '../monitors/BroadcastStage';

export const LiveController: React.FC = () => {
  const program = useStudioStore(getActiveProgram);
  const layout = useStudioStore(getActiveLayout);
  const setActiveLayout = useStudioStore((s) => s.setActiveLayout);
  const previewStates = useStudioStore((s) => s.previewStates);
  const programOutput = useStudioStore((s) => s.programOutput);
  const settings = useStudioStore((s) => s.settings);
  const previewElement = useStudioStore((s) => s.previewElement);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);
  const takeLayoutLive = useStudioStore((s) => s.takePreviewLayoutLive);
  const clearAllLive = useStudioStore((s) => s.clearAllLive);
  const selectElements = useStudioStore((s) => s.selectElements);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);

  const elements = layout?.elements ?? [];

  return (
    <div className="p-4 h-full flex flex-col gap-4 overflow-hidden">
      {/* Dual monitors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-64 shrink-0">
        <div className="rounded-xl border-2 border-emerald-500/60 overflow-hidden relative bg-[#090d16]">
          <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold tracking-wider">
            PREVIEW • {layout?.name}
          </div>
          <BroadcastStage
            elements={elements}
            resolution={settings.resolution}
            activeStates={previewStates}
            mode="preview"
          />
        </div>

        <div className="rounded-xl border-2 border-red-500/70 overflow-hidden relative bg-[#090d16]">
          <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-bold tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            PROGRAM (ON AIR)
          </div>
          <BroadcastStage
            elements={programOutput.elements}
            resolution={programOutput.resolution}
            activeStates={programOutput.activeStates}
            mode="program"
          />
        </div>
      </div>

      {/* Master Transport Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-[#101622] border border-[#1f2b42] rounded-xl p-3 shrink-0">
        <button
          onClick={() => takeLayoutLive({ type: 'cut', duration: 0.05 })}
          className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-500 text-white text-xs font-bold tracking-wide"
        >
          CUT
        </button>
        <button
          onClick={() => takeLayoutLive({ type: 'fade', duration: 0.5 })}
          className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold tracking-wide"
        >
          FADE LIVE
        </button>
        <button
          onClick={() => takeLayoutLive({ type: 'move', duration: 0.65, moveDirection: 'left' })}
          className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold tracking-wide"
        >
          MOVE LIVE
        </button>
        <button
          onClick={() => takeLayoutLive()}
          className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold tracking-wide inline-flex items-center gap-2 shadow-lg shadow-red-900/30"
        >
          <Radio className="w-4 h-4" />
          TAKE LAYOUT LIVE
        </button>
        <button
          onClick={() => clearAllLive(false)}
          className="ml-auto px-5 py-2.5 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-700/60 text-red-100 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <EyeOff className="w-4 h-4" />
          HIDE ALL (Exit Anim)
        </button>
        <button
          onClick={() => clearAllLive(true)}
          className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold"
        >
          PANIC CLEAR
        </button>
      </div>

      {/* Layout Quick Switcher */}
      <div className="flex flex-wrap gap-1.5 shrink-0">
        {(program?.layouts ?? []).map((l) => (
          <button
            key={l.id}
            onClick={() => setActiveLayout(l.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              l.id === layout?.id
                ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-200'
                : 'bg-[#101622] border-[#1f2b42] text-slate-400 hover:text-white'
            }`}
          >
            {l.name}
          </button>
        ))}
      </div>

      {/* Big Operator Cue Buttons */}
      <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 content-start">
        {elements.map((el) => {
          const isLive = programOutput.activeStates[el.id]?.target === 'VISIBLE';
          return (
            <div
              key={el.id}
              className={`rounded-xl p-4 border flex flex-col gap-3 transition-all ${
                isLive
                  ? 'bg-red-950/25 border-red-500/60 shadow-lg shadow-red-950/40'
                  : 'bg-[#101622] border-[#1f2b42]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isLive ? 'bg-red-500 animate-pulse' : 'bg-slate-600'
                      }`}
                    />
                    <span className="text-sm font-bold text-white truncate">{el.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 truncate">
                    {el.lowerThird?.mainTitle || el.text || el.type.replace('_', ' ')}
                  </div>
                </div>
                {el.hotkey && (
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px] text-blue-300">
                    {el.hotkey}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  onClick={() => triggerLive(el.id, 'SHOW')}
                  className="py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                >
                  <Play className="w-3 h-3" />
                  SHOW
                </button>
                <button
                  onClick={() => triggerLive(el.id, 'HIDE')}
                  className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1"
                >
                  <Square className="w-3 h-3" />
                  HIDE
                </button>
                <button
                  onClick={() => previewElement(el.id, 'VISIBLE')}
                  className="py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/40 text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Eye className="w-3 h-3" />
                  PRV
                </button>
                <button
                  onClick={() => {
                    selectElements([el.id]);
                    setActiveSection('editor');
                  }}
                  className="py-2 rounded-lg bg-[#161e2e] hover:bg-[#22304b] text-slate-300 border border-[#283652] text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Edit3 className="w-3 h-3" />
                  EDIT
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
