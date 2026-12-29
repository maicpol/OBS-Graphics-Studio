import React from 'react';
import { Undo2, Redo2, Save, Radio, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { getActiveProgram, useStudioStore } from '../../store/useStudioStore';

export const TopBar: React.FC = () => {
  const programs = useStudioStore((s) => s.programs);
  const activeProgram = useStudioStore(getActiveProgram);
  const activeLayoutId = useStudioStore((s) => s.activeLayoutId);
  const setActiveProgram = useStudioStore((s) => s.setActiveProgram);
  const setActiveLayout = useStudioStore((s) => s.setActiveLayout);
  const resolution = useStudioStore((s) => s.settings.resolution);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const canUndo = useStudioStore((s) => s.past.length > 0);
  const canRedo = useStudioStore((s) => s.future.length > 0);
  const saveStatus = useStudioStore((s) => s.saveStatus);
  const saveNow = useStudioStore((s) => s.saveActiveProgramNow);
  const takeLive = useStudioStore((s) => s.takePreviewLayoutLive);
  const clearAll = useStudioStore((s) => s.clearAllLive);

  return (
    <header className="h-14 shrink-0 bg-[#101622] border-b border-[#1f2b42] px-4 flex items-center gap-3 justify-between">
      {/* Program & Layout pickers */}
      <div className="flex items-center gap-2 min-w-0">
        <select
          value={activeProgram?.id ?? ''}
          onChange={(e) => setActiveProgram(e.target.value)}
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-blue-500 max-w-[190px]"
          title="Active Program"
        >
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <span className="text-slate-600 text-xs">/</span>

        <select
          value={activeLayoutId}
          onChange={(e) => setActiveLayout(e.target.value)}
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 max-w-[170px]"
          title="Active Layout"
        >
          {(activeProgram?.layouts ?? []).map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>

        <span className="hidden lg:inline-flex items-center px-2 py-1 rounded bg-slate-800/80 border border-slate-700/70 text-[10px] font-mono text-slate-300">
          {resolution.width}×{resolution.height}
        </span>
      </div>

      {/* Center controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] disabled:opacity-35 text-slate-300 border border-[#283652]"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] disabled:opacity-35 text-slate-300 border border-[#283652]"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => saveNow()}
          title="Save Program"
          className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] text-xs text-slate-200 border border-[#283652]"
        >
          {saveStatus === 'saved' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : saveStatus === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 text-red-400" />
          ) : (
            <Save className="w-3.5 h-3.5 text-blue-400" />
          )}
          <span className="hidden sm:inline">
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Save'}
          </span>
        </button>
      </div>

      {/* Right broadcast triggers */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => takeLive()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold tracking-wide shadow-md shadow-red-900/30 transition-colors"
        >
          <Radio className="w-3.5 h-3.5" />
          TAKE LIVE
        </button>
        <button
          onClick={() => clearAll(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-600/70 transition-colors"
        >
          <EyeOff className="w-3.5 h-3.5" />
          CLEAR
        </button>
      </div>
    </header>
  );
};
