import React, { useState } from 'react';
import { Play, Square, Sparkles, Save } from 'lucide-react';
import {
  EASING_OPTIONS,
  ENTRANCE_PRESETS,
  EXIT_PRESETS,
  SHOW_PRESETS,
  type EasingOption,
  type EntrancePreset,
  type ExitPreset,
  type GraphicElement,
  type ShowPreset,
} from '@ogs/shared';
import { useStudioStore } from '../../store/useStudioStore';

interface AnimationInspectorProps {
  element: GraphicElement;
}

export const AnimationInspector: React.FC<AnimationInspectorProps> = ({ element }) => {
  const [phase, setPhase] = useState<'entrance' | 'show' | 'exit'>('entrance');
  const [presetName, setPresetName] = useState('');
  const updateElement = useStudioStore((s) => s.updateElement);
  const previewElement = useStudioStore((s) => s.previewElement);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);
  const saveAnimationPreset = useStudioStore((s) => s.saveAnimationPreset);

  const anim = element.animation;

  const updateEntrance = (patch: Partial<GraphicElement['animation']['entrance']>) => {
    updateElement(element.id, {
      animation: { ...anim, entrance: { ...anim.entrance, ...patch } },
    });
  };
  const updateShow = (patch: Partial<GraphicElement['animation']['show']>) => {
    updateElement(element.id, {
      animation: { ...anim, show: { ...anim.show, ...patch } },
    });
  };
  const updateExit = (patch: Partial<GraphicElement['animation']['exit']>) => {
    updateElement(element.id, {
      animation: { ...anim, exit: { ...anim.exit, ...patch } },
    });
  };

  const handleSavePreset = async () => {
    const name = presetName.trim() || `${element.name} Anim`;
    await saveAnimationPreset({
      id: `ap-${Date.now()}`,
      name,
      animation: JSON.parse(JSON.stringify(anim)),
      createdAt: new Date().toISOString(),
    });
    setPresetName('');
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Preview / Trigger row */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => previewElement(element.id, 'VISIBLE')}
          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/40 font-semibold"
        >
          <Play className="w-3 h-3" />
          Preview In
        </button>
        <button
          onClick={() => previewElement(element.id, 'HIDDEN')}
          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600/60 font-semibold"
        >
          <Square className="w-3 h-3" />
          Preview Out
        </button>
        <button
          onClick={() => triggerLive(element.id, 'SHOW')}
          className="py-1.5 px-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold"
        >
          SHOW LIVE
        </button>
        <button
          onClick={() => triggerLive(element.id, 'HIDE')}
          className="py-1.5 px-2 rounded-lg bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-700/60 font-semibold"
        >
          HIDE LIVE
        </button>
      </div>

      {/* Phase selector */}
      <div className="grid grid-cols-3 gap-1 bg-[#0a0f1a] p-1 rounded-lg border border-[#1f2b42]">
        {(
          [
            { id: 'entrance', label: '1. Entrance', on: anim.entrance.enabled },
            { id: 'show', label: '2. Show', on: anim.show.enabled },
            { id: 'exit', label: '3. Exit', on: anim.exit.enabled },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setPhase(tab.id)}
            className={`py-1.5 rounded text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
              phase === tab.id
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${tab.on ? 'bg-emerald-300' : 'bg-slate-600'}`}
            />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Phase Controls */}
      {phase === 'entrance' && (
        <div className="space-y-2.5 bg-[#0f1625] p-3 rounded-lg border border-[#1f2b42]">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-200">Enable Entrance Animation</span>
            <input
              type="checkbox"
              checked={anim.entrance.enabled}
              onChange={(e) => updateEntrance({ enabled: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
          </label>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Preset</label>
            <select
              value={anim.entrance.preset}
              onChange={(e) => updateEntrance({ preset: e.target.value as EntrancePreset })}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
            >
              {ENTRANCE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.group}: {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Duration ({anim.entrance.duration.toFixed(2)}s)
              </label>
              <input
                type="number"
                min={0.05}
                max={10}
                step={0.05}
                value={anim.entrance.duration}
                onChange={(e) => updateEntrance({ duration: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Delay ({anim.entrance.delay.toFixed(2)}s)
              </label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.05}
                value={anim.entrance.delay}
                onChange={(e) => updateEntrance({ delay: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Easing</label>
            <select
              value={anim.entrance.easing}
              onChange={(e) => updateEntrance({ easing: e.target.value as EasingOption })}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
            >
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Distance (px)</label>
              <input
                type="number"
                min={0}
                max={1920}
                step={10}
                value={anim.entrance.distance}
                onChange={(e) => updateEntrance({ distance: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Start Scale</label>
              <input
                type="number"
                min={0.1}
                max={2}
                step={0.05}
                value={anim.entrance.startScale}
                onChange={(e) => updateEntrance({ startScale: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Start Opacity</label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={anim.entrance.startOpacity}
                onChange={(e) => updateEntrance({ startOpacity: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Speed</label>
              <input
                type="number"
                min={0.25}
                max={3}
                step={0.25}
                value={anim.entrance.speed}
                onChange={(e) => updateEntrance({ speed: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
          </div>
        </div>
      )}

      {phase === 'show' && (
        <div className="space-y-2.5 bg-[#0f1625] p-3 rounded-lg border border-[#1f2b42]">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Enable Show / Emphasis
            </span>
            <input
              type="checkbox"
              checked={anim.show.enabled}
              onChange={(e) => updateShow({ enabled: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
          </label>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Emphasis Preset</label>
            <select
              value={anim.show.preset}
              onChange={(e) => updateShow({ preset: e.target.value as ShowPreset })}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
            >
              {SHOW_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.group}: {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Cycle Duration (s)</label>
              <input
                type="number"
                min={0.3}
                max={20}
                step={0.1}
                value={anim.show.duration}
                onChange={(e) => updateShow({ duration: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Intensity</label>
              <input
                type="range"
                min={0.1}
                max={2}
                step={0.05}
                value={anim.show.intensity}
                onChange={(e) => updateShow({ intensity: Number(e.target.value) })}
                className="w-full accent-blue-500 mt-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Loop Mode</label>
              <select
                value={anim.show.loopMode}
                onChange={(e) =>
                  updateShow({ loopMode: e.target.value as 'continuous' | 'once' | 'count' })
                }
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              >
                <option value="continuous">Continuous</option>
                <option value="once">Play Once</option>
                <option value="count">Repeat Count</option>
              </select>
            </div>
            {anim.show.loopMode === 'count' && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Repeats</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={anim.show.repeatCount}
                  onChange={(e) => updateShow({ repeatCount: Number(e.target.value) })}
                  className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={anim.show.paused}
                onChange={(e) => updateShow({ paused: e.target.checked })}
                className="accent-blue-500"
              />
              Paused
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={anim.show.reverse}
                onChange={(e) => updateShow({ reverse: e.target.checked })}
                className="accent-blue-500"
              />
              Reverse
            </label>
          </div>
        </div>
      )}

      {phase === 'exit' && (
        <div className="space-y-2.5 bg-[#0f1625] p-3 rounded-lg border border-[#1f2b42]">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-200">Enable Exit Animation</span>
            <input
              type="checkbox"
              checked={anim.exit.enabled}
              onChange={(e) => updateExit({ enabled: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
          </label>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Preset</label>
            <select
              value={anim.exit.preset}
              onChange={(e) => updateExit({ preset: e.target.value as ExitPreset })}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
            >
              {EXIT_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.group}: {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Duration ({anim.exit.duration.toFixed(2)}s)
              </label>
              <input
                type="number"
                min={0.05}
                max={10}
                step={0.05}
                value={anim.exit.duration}
                onChange={(e) => updateExit({ duration: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Delay ({anim.exit.delay.toFixed(2)}s)
              </label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.05}
                value={anim.exit.delay}
                onChange={(e) => updateExit({ delay: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Easing</label>
            <select
              value={anim.exit.easing}
              onChange={(e) => updateExit({ easing: e.target.value as EasingOption })}
              className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1.5 text-slate-100"
            >
              {EASING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Distance (px)</label>
              <input
                type="number"
                min={0}
                max={1920}
                step={10}
                value={anim.exit.distance}
                onChange={(e) => updateExit({ distance: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">End Scale</label>
              <input
                type="number"
                min={0.1}
                max={2}
                step={0.05}
                value={anim.exit.endScale}
                onChange={(e) => updateExit({ endScale: Number(e.target.value) })}
                className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-slate-100"
              />
            </div>
          </div>
        </div>
      )}

      {/* Save animation as reusable preset */}
      <div className="flex gap-1.5 pt-1">
        <input
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="Save animation preset name..."
          className="flex-1 bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] text-slate-100"
        />
        <button
          onClick={handleSavePreset}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600/25 hover:bg-blue-600 text-blue-200 hover:text-white border border-blue-500/40 text-[11px] font-medium"
        >
          <Save className="w-3 h-3" />
          Save
        </button>
      </div>
    </div>
  );
};
