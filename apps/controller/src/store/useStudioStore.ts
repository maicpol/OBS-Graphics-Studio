import { create } from 'zustand';
import {
  DEFAULT_PROGRAMS,
  DEFAULT_SETTINGS,
  STARTER_TEMPLATES,
  type AnimationPresetRecord,
  type BroadcastSyncMessage,
  type GraphicElement,
  type GraphicTemplate,
  type Layout,
  type MediaAsset,
  type ObsStatus,
  type OutputState,
  type Program,
  type Resolution,
  type StudioSettings,
  type TransitionConfig,
} from '@ogs/shared';
import { api } from '../lib/api';
import { getStudioSocket } from '../lib/socket';

export type StudioSection =
  | 'dashboard'
  | 'programs'
  | 'editor'
  | 'lowerthirds'
  | 'templates'
  | 'animation'
  | 'live'
  | 'hymnal'
  | 'bible'
  | 'church'
  | 'media'
  | 'obs'
  | 'settings';

export type BottomTab = 'layers' | 'timeline' | 'transitions';

interface HistorySnapshot {
  programId: string;
  layoutId: string;
  elements: GraphicElement[];
}

interface StudioState {
  initialized: boolean;
  serverConnected: boolean;
  activeSection: StudioSection;
  bottomTab: BottomTab;
  programs: Program[];
  activeProgramId: string;
  activeLayoutId: string;
  selectedElementIds: string[];
  templates: GraphicTemplate[];
  media: MediaAsset[];
  animationPresets: AnimationPresetRecord[];
  settings: StudioSettings;
  obsStatus: ObsStatus;

  // Isolated Preview & Program output states
  previewStates: Record<string, { target: 'VISIBLE' | 'HIDDEN'; seq: number }>;
  programOutput: OutputState;
  transition: TransitionConfig;

  // Editor state
  zoom: number;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastError?: string;

  // Actions
  init: () => Promise<void>;
  setActiveSection: (s: StudioSection) => void;
  setBottomTab: (t: BottomTab) => void;
  setZoom: (z: number) => void;
  setTransition: (t: Partial<TransitionConfig>) => void;

  // Program & Layout CRUD
  setActiveProgram: (programId: string) => void;
  setActiveLayout: (layoutId: string) => void;
  addProgram: (program: Program) => Promise<void>;
  updateProgram: (program: Program) => Promise<void>;
  deleteProgram: (programId: string) => Promise<void>;
  duplicateProgram: (programId: string) => Promise<void>;
  addLayout: (name: string) => Promise<void>;
  deleteLayout: (layoutId: string) => Promise<void>;

  // Element Editing (NEVER automatically affects Program!)
  selectElements: (ids: string[]) => void;
  addElement: (element: GraphicElement) => void;
  updateElement: (id: string, patch: Partial<GraphicElement>, pushHistory?: boolean) => void;
  updateElementsBatch: (updater: (els: GraphicElement[]) => GraphicElement[], pushHistory?: boolean) => void;
  deleteSelectedElements: () => void;
  duplicateSelectedElements: () => void;
  reorderElement: (id: string, action: 'front' | 'back' | 'forward' | 'backward') => void;
  alignSelected: (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Preview & Live Broadcast Controls
  previewElement: (elementId: string, target: 'VISIBLE' | 'HIDDEN') => void;
  triggerLiveElement: (elementId: string, action: 'SHOW' | 'HIDE' | 'TAKE_LIVE' | 'FORCE_HIDE') => void;
  takePreviewLayoutLive: (transition?: TransitionConfig) => void;
  clearAllLive: (forceImmediate?: boolean) => void;

  // Persistence
  saveActiveProgramNow: () => Promise<void>;
  updateSettings: (patch: Partial<StudioSettings>) => Promise<void>;
  setResolution: (resolution: Resolution) => Promise<void>;

  // Templates & Media & Presets
  saveTemplate: (tpl: GraphicTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  refreshMedia: () => Promise<void>;
  deleteMedia: (id: string) => Promise<void>;
  saveAnimationPreset: (preset: AnimationPresetRecord) => Promise<void>;
  deleteAnimationPreset: (id: string) => Promise<void>;
}

let previewSeq = 0;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function cloneElements(els: GraphicElement[]): GraphicElement[] {
  return JSON.parse(JSON.stringify(els)) as GraphicElement[];
}

export const useStudioStore = create<StudioState>((set, get) => {
  const scheduleAutosave = () => {
    if (!get().settings.autosave) return;
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      get().saveActiveProgramNow().catch(() => {});
    }, 1200);
  };

  return {
    initialized: false,
    serverConnected: false,
    activeSection: 'editor',
    bottomTab: 'layers',
    programs: DEFAULT_PROGRAMS,
    activeProgramId: DEFAULT_PROGRAMS[1].id, // Divine Worship default
    activeLayoutId: DEFAULT_PROGRAMS[1].layouts[0].id,
    selectedElementIds: [DEFAULT_PROGRAMS[1].layouts[0].elements[0].id],
    templates: STARTER_TEMPLATES,
    media: [],
    animationPresets: [],
    settings: DEFAULT_SETTINGS,
    obsStatus: {
      connected: false,
      connecting: false,
      reconnecting: false,
      scenes: [],
      sceneItems: [],
    },
    previewStates: {},
    programOutput: {
      resolution: DEFAULT_SETTINGS.resolution,
      elements: [],
      activeStates: {},
      transition: { type: 'fade', duration: 0.5 },
      updatedAt: Date.now(),
    },
    transition: { type: 'fade', duration: 0.5 },
    zoom: 0.52,
    past: [],
    future: [],
    saveStatus: 'idle',

    init: async () => {
      if (get().initialized) return;

      const socket = getStudioSocket();
      socket.on('connect', () => set({ serverConnected: true }));
      socket.on('disconnect', () => set({ serverConnected: false }));
      socket.on('obs:status', (status: ObsStatus) => set({ obsStatus: status }));
      socket.on('broadcast:sync', (msg: BroadcastSyncMessage) => {
        if (msg.state) {
          set({ programOutput: msg.state });
        }
      });

      try {
        const [programs, templates, media, settings, obsStatus, animPresets, outputState] =
          await Promise.all([
            api.getPrograms(),
            api.getTemplates(),
            api.getMedia(),
            api.getSettings(),
            api.getObsStatus(),
            api.getAnimationPresets(),
            api.getOutputState(),
          ]);

        const chosenProgram = programs.find((p) => p.id === 'prog-divine-worship') ?? programs[0];
        const chosenLayout = chosenProgram?.layouts[0];
        const firstElId = chosenLayout?.elements[0]?.id;

        if (settings.theme === 'light') {
          document.documentElement.classList.remove('dark');
        } else {
          document.documentElement.classList.add('dark');
        }

        set({
          initialized: true,
          serverConnected: socket.connected,
          programs: programs.length ? programs : DEFAULT_PROGRAMS,
          activeProgramId: chosenProgram?.id ?? DEFAULT_PROGRAMS[0].id,
          activeLayoutId: chosenLayout?.id ?? DEFAULT_PROGRAMS[0].layouts[0].id,
          selectedElementIds: firstElId ? [firstElId] : [],
          templates: templates.length ? templates : STARTER_TEMPLATES,
          media,
          settings,
          obsStatus,
          animationPresets: animPresets,
          programOutput: outputState,
        });
      } catch (err) {
        set({
          initialized: true,
          lastError: err instanceof Error ? err.message : 'Unable to reach studio server',
        });
      }
    },

    setActiveSection: (activeSection) => set({ activeSection }),
    setBottomTab: (bottomTab) => set({ bottomTab }),
    setZoom: (zoom) => set({ zoom: Math.max(0.2, Math.min(2, zoom)) }),
    setTransition: (t) => set((s) => ({ transition: { ...s.transition, ...t } })),

    setActiveProgram: (programId) => {
      const prog = get().programs.find((p) => p.id === programId);
      if (!prog) return;
      const layout = prog.layouts[0];
      set({
        activeProgramId: prog.id,
        activeLayoutId: layout?.id ?? '',
        selectedElementIds: layout?.elements[0] ? [layout.elements[0].id] : [],
      });
    },

    setActiveLayout: (layoutId) => {
      const prog = get().programs.find((p) => p.id === get().activeProgramId);
      const layout = prog?.layouts.find((l) => l.id === layoutId);
      if (!layout) return;
      set({
        activeLayoutId: layout.id,
        selectedElementIds: layout.elements[0] ? [layout.elements[0].id] : [],
      });
    },

    addProgram: async (program) => {
      set((s) => ({
        programs: [...s.programs, program],
        activeProgramId: program.id,
        activeLayoutId: program.layouts[0]?.id ?? '',
      }));
      await api.createProgram(program).catch(() => {});
    },

    updateProgram: async (program) => {
      set((s) => ({
        programs: s.programs.map((p) => (p.id === program.id ? program : p)),
      }));
      await api.saveProgram(program).catch(() => {});
    },

    deleteProgram: async (programId) => {
      const remaining = get().programs.filter((p) => p.id !== programId);
      if (!remaining.length) return;
      const next = remaining[0];
      set({
        programs: remaining,
        activeProgramId: next.id,
        activeLayoutId: next.layouts[0]?.id ?? '',
      });
      await api.deleteProgram(programId).catch(() => {});
    },

    duplicateProgram: async (programId) => {
      const src = get().programs.find((p) => p.id === programId);
      if (!src) return;
      const copyId = `prog-${Date.now()}`;
      const copy: Program = {
        ...(JSON.parse(JSON.stringify(src)) as Program),
        id: copyId,
        name: `${src.name} (Copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      copy.layouts = copy.layouts.map((l, idx) => ({
        ...l,
        id: `${copyId}-layout-${idx + 1}`,
        programId: copyId,
      }));
      await get().addProgram(copy);
    },

    addLayout: async (name) => {
      const prog = get().programs.find((p) => p.id === get().activeProgramId);
      if (!prog) return;
      const now = new Date().toISOString();
      const layout: Layout = {
        id: `${prog.id}-layout-${Date.now()}`,
        programId: prog.id,
        name,
        order: prog.layouts.length,
        elements: [],
        createdAt: now,
        updatedAt: now,
      };
      const updated: Program = { ...prog, layouts: [...prog.layouts, layout], updatedAt: now };
      await get().updateProgram(updated);
      set({ activeLayoutId: layout.id, selectedElementIds: [] });
    },

    deleteLayout: async (layoutId) => {
      const prog = get().programs.find((p) => p.id === get().activeProgramId);
      if (!prog || prog.layouts.length <= 1) return;
      const layouts = prog.layouts.filter((l) => l.id !== layoutId);
      const updated: Program = { ...prog, layouts, updatedAt: new Date().toISOString() };
      await get().updateProgram(updated);
      if (get().activeLayoutId === layoutId) {
        set({ activeLayoutId: layouts[0].id, selectedElementIds: [] });
      }
    },

    selectElements: (ids) => set({ selectedElementIds: ids }),

    addElement: (element) => {
      get().updateElementsBatch((els) => [...els, element], true);
      set({ selectedElementIds: [element.id] });
    },

    updateElement: (id, patch, pushHistory = false) => {
      get().updateElementsBatch(
        (els) => els.map((el) => (el.id === id ? { ...el, ...patch } : el)),
        pushHistory
      );
    },

    updateElementsBatch: (updater, pushHistory = true) => {
      const state = get();
      const prog = state.programs.find((p) => p.id === state.activeProgramId);
      if (!prog) return;
      const layout = prog.layouts.find((l) => l.id === state.activeLayoutId);
      if (!layout) return;

      const nextElements = updater(layout.elements);
      const updatedProg: Program = {
        ...prog,
        updatedAt: new Date().toISOString(),
        layouts: prog.layouts.map((l) =>
          l.id === layout.id ? { ...l, elements: nextElements, updatedAt: new Date().toISOString() } : l
        ),
      };

      set({
        programs: state.programs.map((p) => (p.id === updatedProg.id ? updatedProg : p)),
        past: pushHistory
          ? [
              ...state.past.slice(-39),
              { programId: prog.id, layoutId: layout.id, elements: cloneElements(layout.elements) },
            ]
          : state.past,
        future: pushHistory ? [] : state.future,
      });
      scheduleAutosave();
    },

    deleteSelectedElements: () => {
      const ids = new Set(get().selectedElementIds);
      if (!ids.size) return;
      get().updateElementsBatch((els) => els.filter((e) => !ids.has(e.id)), true);
      set({ selectedElementIds: [] });
    },

    duplicateSelectedElements: () => {
      const ids = new Set(get().selectedElementIds);
      if (!ids.size) return;
      const newIds: string[] = [];
      get().updateElementsBatch((els) => {
        const copies: GraphicElement[] = [];
        for (const el of els) {
          if (ids.has(el.id)) {
            const copyId = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            newIds.push(copyId);
            copies.push({
              ...(JSON.parse(JSON.stringify(el)) as GraphicElement),
              id: copyId,
              name: `${el.name} Copy`,
              x: el.x + 28,
              y: el.y + 28,
              zIndex: els.length + copies.length + 1,
            });
          }
        }
        return [...els, ...copies];
      }, true);
      set({ selectedElementIds: newIds });
    },

    reorderElement: (id, action) => {
      get().updateElementsBatch((els) => {
        const sorted = [...els].sort((a, b) => a.zIndex - b.zIndex);
        const idx = sorted.findIndex((e) => e.id === id);
        if (idx < 0) return els;
        const [item] = sorted.splice(idx, 1);
        if (action === 'front') sorted.push(item);
        else if (action === 'back') sorted.unshift(item);
        else if (action === 'forward') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
        else if (action === 'backward') sorted.splice(Math.max(0, idx - 1), 0, item);
        return sorted.map((e, i) => ({ ...e, zIndex: (i + 1) * 10 }));
      }, true);
    },

    alignSelected: (mode) => {
      const ids = new Set(get().selectedElementIds);
      const { width, height } = get().settings.resolution;
      get().updateElementsBatch((els) =>
        els.map((el) => {
          if (!ids.has(el.id)) return el;
          if (mode === 'left') return { ...el, x: 96 };
          if (mode === 'center') return { ...el, x: Math.round((width - el.width) / 2) };
          if (mode === 'right') return { ...el, x: Math.round(width - el.width - 96) };
          if (mode === 'top') return { ...el, y: 64 };
          if (mode === 'middle') return { ...el, y: Math.round((height - el.height) / 2) };
          if (mode === 'bottom') return { ...el, y: Math.round(height - el.height - 64) };
          return el;
        })
      );
    },

    undo: () => {
      const { past, future, programs } = get();
      if (!past.length) return;
      const prev = past[past.length - 1];
      const prog = programs.find((p) => p.id === prev.programId);
      const layout = prog?.layouts.find((l) => l.id === prev.layoutId);
      if (!prog || !layout) return;

      const updatedProg: Program = {
        ...prog,
        layouts: prog.layouts.map((l) =>
          l.id === prev.layoutId ? { ...l, elements: prev.elements } : l
        ),
      };
      set({
        programs: programs.map((p) => (p.id === updatedProg.id ? updatedProg : p)),
        past: past.slice(0, -1),
        future: [
          { programId: prog.id, layoutId: layout.id, elements: cloneElements(layout.elements) },
          ...future.slice(0, 39),
        ],
      });
      scheduleAutosave();
    },

    redo: () => {
      const { past, future, programs } = get();
      if (!future.length) return;
      const next = future[0];
      const prog = programs.find((p) => p.id === next.programId);
      const layout = prog?.layouts.find((l) => l.id === next.layoutId);
      if (!prog || !layout) return;

      const updatedProg: Program = {
        ...prog,
        layouts: prog.layouts.map((l) =>
          l.id === next.layoutId ? { ...l, elements: next.elements } : l
        ),
      };
      set({
        programs: programs.map((p) => (p.id === updatedProg.id ? updatedProg : p)),
        future: future.slice(1),
        past: [
          ...past.slice(-39),
          { programId: prog.id, layoutId: layout.id, elements: cloneElements(layout.elements) },
        ],
      });
      scheduleAutosave();
    },

    previewElement: (elementId, target) => {
      previewSeq += 1;
      set((s) => ({
        previewStates: {
          ...s.previewStates,
          [elementId]: { target, seq: previewSeq },
        },
      }));
    },

    triggerLiveElement: (elementId, action) => {
      const prog = get().programs.find((p) => p.id === get().activeProgramId);
      const layout = prog?.layouts.find((l) => l.id === get().activeLayoutId);
      const el = layout?.elements.find((e) => e.id === elementId);
      const socket = getStudioSocket();
      socket.emit('live:trigger', {
        elementId,
        action,
        element: el ? JSON.parse(JSON.stringify(el)) : undefined,
        transition: get().transition,
      });
    },

    takePreviewLayoutLive: (transition) => {
      const prog = get().programs.find((p) => p.id === get().activeProgramId);
      const layout = prog?.layouts.find((l) => l.id === get().activeLayoutId);
      if (!prog || !layout) return;
      getStudioSocket().emit('live:takeLayout', {
        elements: JSON.parse(JSON.stringify(layout.elements)),
        programId: prog.id,
        layoutId: layout.id,
        transition: transition ?? get().transition,
      });
    },

    clearAllLive: (forceImmediate = false) => {
      getStudioSocket().emit('live:clearAll', { forceImmediate });
    },

    saveActiveProgramNow: async () => {
      const prog = get().programs.find((p) => p.id === get().activeProgramId);
      if (!prog) return;
      set({ saveStatus: 'saving' });
      try {
        await api.saveProgram(prog);
        set({ saveStatus: 'saved' });
        setTimeout(() => {
          if (get().saveStatus === 'saved') set({ saveStatus: 'idle' });
        }, 1800);
      } catch {
        set({ saveStatus: 'error' });
      }
    },

    updateSettings: async (patch) => {
      const merged = { ...get().settings, ...patch };
      if (merged.theme === 'light') {
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
      }
      set({ settings: merged });
      await api.saveSettings(merged).catch(() => {});
    },

    setResolution: async (resolution) => {
      await get().updateSettings({ resolution });
      getStudioSocket().emit('live:setResolution', resolution);
    },

    saveTemplate: async (tpl) => {
      set((s) => ({
        templates: [tpl, ...s.templates.filter((t) => t.id !== tpl.id)],
      }));
      await api.saveTemplate(tpl).catch(() => {});
    },

    deleteTemplate: async (id) => {
      set((s) => ({ templates: s.templates.filter((t) => t.id !== id) }));
      await api.deleteTemplate(id).catch(() => {});
    },

    refreshMedia: async () => {
      const media = await api.getMedia().catch(() => []);
      set({ media });
    },

    deleteMedia: async (id) => {
      set((s) => ({ media: s.media.filter((m) => m.id !== id) }));
      await api.deleteMedia(id).catch(() => {});
    },

    saveAnimationPreset: async (preset) => {
      set((s) => ({
        animationPresets: [preset, ...s.animationPresets.filter((p) => p.id !== preset.id)],
      }));
      await api.saveAnimationPreset(preset).catch(() => {});
    },

    deleteAnimationPreset: async (id) => {
      set((s) => ({ animationPresets: s.animationPresets.filter((p) => p.id !== id) }));
      await api.deleteAnimationPreset(id).catch(() => {});
    },
  };
});

export function getActiveLayout(state: StudioState): Layout | undefined {
  const prog = state.programs.find((p) => p.id === state.activeProgramId);
  return prog?.layouts.find((l) => l.id === state.activeLayoutId);
}

export function getActiveProgram(state: StudioState): Program | undefined {
  return state.programs.find((p) => p.id === state.activeProgramId);
}
