import React, { useState } from 'react';
import { Download, Upload, Moon, Sun } from 'lucide-react';
import { RESOLUTION_PRESETS, type ResolutionPreset } from '@ogs/shared';
import { api } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

export const SettingsPanel: React.FC = () => {
  const settings = useStudioStore((s) => s.settings);
  const updateSettings = useStudioStore((s) => s.updateSettings);
  const setResolution = useStudioStore((s) => s.setResolution);

  const [customW, setCustomW] = useState(settings.resolution.width);
  const [customH, setCustomH] = useState(settings.resolution.height);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleResolutionPreset = async (preset: ResolutionPreset) => {
    if (preset === 'custom') {
      await setResolution({ preset: 'custom', width: customW, height: customH });
    } else {
      const dims = RESOLUTION_PRESETS[preset];
      setCustomW(dims.width);
      setCustomH(dims.height);
      await setResolution({ preset, width: dims.width, height: dims.height });
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      await api.importBackup(json);
      setStatusMsg('Backup restored successfully. Reload to inspect updated data.');
    } catch {
      setStatusMsg('Invalid backup JSON file.');
    }
  };

  return (
    <div className="p-6 h-full overflow-y-auto space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-white">Studio Settings</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Output resolution, frame rate, safe areas, theme, autosave, and SQLite database backup.
        </p>
      </div>

      {/* Output Resolution */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-5 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-white">Output Resolution &amp; Frame Rate</h3>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(RESOLUTION_PRESETS) as Array<keyof typeof RESOLUTION_PRESETS>).map((key) => (
            <button
              key={key}
              onClick={() => handleResolutionPreset(key)}
              className={`px-3 py-2 rounded-lg border font-semibold ${
                settings.resolution.preset === key
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#161e2e] border-[#283652] text-slate-300'
              }`}
            >
              {RESOLUTION_PRESETS[key].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3 pt-1">
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Custom Width</label>
            <input
              type="number"
              value={customW}
              onChange={(e) => setCustomW(Number(e.target.value))}
              className="w-28 bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Custom Height</label>
            <input
              type="number"
              value={customH}
              onChange={(e) => setCustomH(Number(e.target.value))}
              className="w-28 bg-[#161e2e] border border-[#283652] rounded px-2.5 py-1.5 text-white font-mono"
            />
          </div>
          <button
            onClick={() => handleResolutionPreset('custom')}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-semibold"
          >
            Apply Custom
          </button>

          <div className="ml-auto">
            <label className="block text-[10px] text-slate-400 mb-1">Target FPS</label>
            <div className="flex gap-1.5">
              {([30, 60] as const).map((fps) => (
                <button
                  key={fps}
                  onClick={() => updateSettings({ targetFps: fps })}
                  className={`px-3 py-1.5 rounded-lg border font-bold ${
                    settings.targetFps === fps
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-[#161e2e] border-[#283652] text-slate-300'
                  }`}
                >
                  {fps} FPS
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Editor & Theme */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-5 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-white">Interface &amp; Editor Preferences</h3>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={settings.showSafeAreas}
              onChange={(e) => updateSettings({ showSafeAreas: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
            Show Broadcast Safe Areas
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={settings.snapToGrid}
              onChange={(e) => updateSettings({ snapToGrid: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
            Snap to Grid ({settings.gridSize}px)
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={settings.autosave}
              onChange={(e) => updateSettings({ autosave: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
            Autosave Changes
          </label>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <span className="text-slate-400">Theme:</span>
          <button
            onClick={() => updateSettings({ theme: 'dark' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
              settings.theme === 'dark'
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-[#161e2e] border-[#283652] text-slate-300'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
          <button
            onClick={() => updateSettings({ theme: 'light' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
              settings.theme === 'light'
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-[#161e2e] border-[#283652] text-slate-300'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light
          </button>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold text-white">Database Backup &amp; Restore (SQLite)</h3>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/backup/export"
            download="obs-graphics-studio-backup.json"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Export Full Backup (JSON)
          </a>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-slate-200 font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Restore Backup (JSON)
            <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
          </label>
        </div>
        {statusMsg && <div className="text-emerald-300">{statusMsg}</div>}
      </div>
    </div>
  );
};
