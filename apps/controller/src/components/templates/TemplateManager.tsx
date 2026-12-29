import React, { useState } from 'react';
import { Plus, Trash2, Download, Upload, Save } from 'lucide-react';
import type { GraphicTemplate } from '@ogs/shared';
import { getActiveLayout, useStudioStore } from '../../store/useStudioStore';

export const TemplateManager: React.FC = () => {
  const templates = useStudioStore((s) => s.templates);
  const layout = useStudioStore(getActiveLayout);
  const selectedIds = useStudioStore((s) => s.selectedElementIds);
  const addElement = useStudioStore((s) => s.addElement);
  const saveTemplate = useStudioStore((s) => s.saveTemplate);
  const deleteTemplate = useStudioStore((s) => s.deleteTemplate);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);

  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');

  const categories = [
    'All',
    'Lower Thirds',
    'Logos',
    'Titles',
    'Announcements',
    'Scripture Graphics',
    'Presentation Frames',
    'Full-Screen Graphics',
    'Special Event Graphics',
  ];

  const filtered = templates.filter(
    (t) =>
      (category === 'All' || t.category === category) &&
      (t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.description.toLowerCase().includes(search.toLowerCase()))
  );

  const handleSaveSelectedAsTemplate = async () => {
    const el = layout?.elements.find((e) => selectedIds.includes(e.id));
    if (!el) return;
    const { id: _ignore, ...rest } = JSON.parse(JSON.stringify(el));
    const now = new Date().toISOString();
    await saveTemplate({
      id: `tpl-${Date.now()}`,
      name: `${el.name} Template`,
      category: el.type === 'lower_third' ? 'Lower Thirds' : 'Special Event Graphics',
      description: `Saved from ${el.name}`,
      tags: [el.type],
      element: rest,
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleLoad = (tpl: GraphicTemplate) => {
    addElement({
      ...(JSON.parse(JSON.stringify(tpl.element)) as GraphicTemplate['element']),
      id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    });
    setActiveSection('editor');
  };

  const handleExport = (tpl: GraphicTemplate) => {
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tpl.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as GraphicTemplate;
        if (parsed.name && parsed.element) {
          saveTemplate({ ...parsed, id: `tpl-${Date.now()}` });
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
          <h2 className="text-xl font-bold text-white">Template Library</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Reusable, fully editable templates for lower thirds, scripture cards, announcements, and OBS frames.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleSaveSelectedAsTemplate}
            disabled={!selectedIds.length}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            Save Selected as Template
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-[#283652] text-xs text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search templates..."
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-1.5 text-xs text-white w-56"
        />
        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                category === cat
                  ? 'bg-blue-600/25 border-blue-500/50 text-blue-200'
                  : 'bg-[#101622] border-[#1f2b42] text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 flex flex-col gap-3"
          >
            <div>
              <span className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold">
                {tpl.category}
              </span>
              <h3 className="text-sm font-bold text-white mt-0.5">{tpl.name}</h3>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2">{tpl.description}</p>
            </div>
            <div className="flex gap-1.5 mt-auto">
              <button
                onClick={() => handleLoad(tpl)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Load to Canvas
              </button>
              <button
                onClick={() => handleExport(tpl)}
                className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] text-slate-300 border border-[#283652]"
                title="Export JSON"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => deleteTemplate(tpl.id)}
                className="p-1.5 rounded-lg bg-[#161e2e] hover:bg-red-600/30 text-slate-300 hover:text-red-300 border border-[#283652]"
                title="Delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
