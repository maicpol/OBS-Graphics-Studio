import React, { useState } from 'react';
import { Plus, Copy, Trash2, Download, Upload, FolderOpen } from 'lucide-react';
import type { Program } from '@ogs/shared';
import { useStudioStore } from '../../store/useStudioStore';

export const ProgramManager: React.FC = () => {
  const programs = useStudioStore((s) => s.programs);
  const activeProgramId = useStudioStore((s) => s.activeProgramId);
  const setActiveProgram = useStudioStore((s) => s.setActiveProgram);
  const addProgram = useStudioStore((s) => s.addProgram);
  const duplicateProgram = useStudioStore((s) => s.duplicateProgram);
  const deleteProgram = useStudioStore((s) => s.deleteProgram);
  const addLayout = useStudioStore((s) => s.addLayout);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Special Ceremonies');
  const [newLayoutName, setNewLayoutName] = useState('');

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    const id = `prog-${Date.now()}`;
    const now = new Date().toISOString();
    const prog: Program = {
      id,
      name,
      category: newCategory,
      theme: {
        primaryColor: '#0f172a',
        secondaryColor: '#1e3a8a',
        accentColor: '#3b82f6',
        backgroundColor: '#020617',
        textColor: '#ffffff',
        fontHeading: 'Inter, system-ui, sans-serif',
        fontBody: 'Inter, system-ui, sans-serif',
      },
      defaultResolution: { preset: '1920x1080', width: 1920, height: 1080 },
      layouts: [
        {
          id: `${id}-layout-1`,
          programId: id,
          name: 'Opening',
          order: 0,
          elements: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await addProgram(prog);
    setNewName('');
  };

  const handleExportProgram = (p: Program) => {
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProgram = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Program;
        if (parsed.name && Array.isArray(parsed.layouts)) {
          addProgram({ ...parsed, id: `prog-${Date.now()}` });
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="p-6 h-full overflow-y-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Program Preset Manager</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            9 default church service presets with independent layouts, lower thirds, themes, and animations.
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-xs font-medium text-slate-200 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          Import JSON
          <input type="file" accept=".json" onChange={handleImportProgram} className="hidden" />
        </label>
      </div>

      {/* Add new program */}
      <div className="flex flex-wrap gap-2 bg-[#101622] border border-[#1f2b42] rounded-xl p-3">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New program name (e.g. Pathfinder Investiture)"
          className="flex-1 min-w-[200px] bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-xs text-white"
        />
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-xs text-slate-200"
        >
          <option>Weekly Worship</option>
          <option>Youth</option>
          <option>Special Ceremonies</option>
          <option>Events</option>
        </select>
        <button
          onClick={handleCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Program
        </button>
      </div>

      {/* Programs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {programs.map((prog) => {
          const active = prog.id === activeProgramId;
          return (
            <div
              key={prog.id}
              className={`rounded-xl p-4 border flex flex-col gap-3 transition-all ${
                active
                  ? 'bg-blue-950/25 border-blue-500/60'
                  : 'bg-[#101622] border-[#1f2b42]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: prog.theme.accentColor }}
                    />
                    <h3 className="text-sm font-bold text-white">{prog.name}</h3>
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">
                    {prog.category} • {prog.layouts.length} layouts
                  </div>
                </div>
                {active && (
                  <span className="px-2 py-0.5 rounded bg-blue-600/30 text-blue-300 text-[10px] font-bold">
                    ACTIVE
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-400 line-clamp-2">{prog.description}</p>

              <div className="flex flex-wrap gap-1">
                {prog.layouts.slice(0, 6).map((l) => (
                  <span
                    key={l.id}
                    className="px-2 py-0.5 rounded bg-slate-800/80 text-[10px] text-slate-300"
                  >
                    {l.name}
                  </span>
                ))}
                {prog.layouts.length > 6 && (
                  <span className="px-2 py-0.5 rounded bg-slate-800/50 text-[10px] text-slate-500">
                    +{prog.layouts.length - 6} more
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-1 mt-auto">
                <button
                  onClick={() => {
                    setActiveProgram(prog.id);
                    setActiveSection('editor');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Open
                </button>
                <button
                  onClick={() => duplicateProgram(prog.id)}
                  title="Duplicate"
                  className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] text-slate-300 border border-[#283652]"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleExportProgram(prog)}
                  title="Export JSON"
                  className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] text-slate-300 border border-[#283652]"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Delete program "${prog.name}"?`)) deleteProgram(prog.id);
                  }}
                  title="Delete"
                  className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-red-600/30 text-slate-300 hover:text-red-300 border border-[#283652]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Layout to Active Program */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-300 mr-2">
          Add layout to active program:
        </span>
        <input
          value={newLayoutName}
          onChange={(e) => setNewLayoutName(e.target.value)}
          placeholder="Layout name (e.g. Special Music)"
          className="flex-1 min-w-[180px] bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-1.5 text-xs text-white"
        />
        <button
          onClick={async () => {
            if (!newLayoutName.trim()) return;
            await addLayout(newLayoutName.trim());
            setNewLayoutName('');
          }}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
        >
          Add Layout
        </button>
      </div>
    </div>
  );
};
