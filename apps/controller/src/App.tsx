import React, { useEffect } from 'react';
import { getActiveLayout, useStudioStore } from './store/useStudioStore';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { BottomPanel } from './components/layout/BottomPanel';
import { GraphicsEditor } from './components/editor/GraphicsEditor';
import { PropertiesPanel } from './components/editor/PropertiesPanel';
import { Dashboard } from './components/dashboard/Dashboard';
import { LiveController } from './components/live/LiveController';
import { LowerThirdDesigner } from './components/lowerthirds/LowerThirdDesigner';
import { ProgramManager } from './components/programs/ProgramManager';
import { TemplateManager } from './components/templates/TemplateManager';
import { MediaLibrary } from './components/media/MediaLibrary';
import { ObsPanel } from './components/obs/ObsPanel';
import { SettingsPanel } from './components/settings/SettingsPanel';
import { AnimationStudio } from './components/animation/AnimationStudio';
import { HymnalPanel } from './components/hymnal/HymnalPanel';
import { BiblePanel } from './components/bible/BiblePanel';
import { ChurchEditor } from './components/church/ChurchEditor';

export const App: React.FC = () => {
  const init = useStudioStore((s) => s.init);
  const activeSection = useStudioStore((s) => s.activeSection);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const triggerLive = useStudioStore((s) => s.triggerLiveElement);
  const clearAllLive = useStudioStore((s) => s.clearAllLive);
  const layout = useStudioStore(getActiveLayout);

  useEffect(() => {
    init();
  }, [init]);

  // Global keyboard shortcuts (Undo, Redo, Escape clear, and element F-key hotkeys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inInput) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inInput) {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === 'Escape' && !inInput) {
        clearAllLive(false);
        return;
      }
      if (!inInput && layout) {
        const matched = layout.elements.find(
          (el) => el.hotkey && el.hotkey.toLowerCase() === e.key.toLowerCase()
        );
        if (matched) {
          e.preventDefault();
          const isLive =
            useStudioStore.getState().programOutput.activeStates[matched.id]?.target === 'VISIBLE';
          triggerLive(matched.id, isLive ? 'HIDE' : 'SHOW');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, clearAllLive, triggerLive, layout]);

  const showEditorChrome = activeSection === 'editor';

  return (
    <div className="flex h-screen w-screen bg-[#0a0d14] text-slate-100 overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar />

        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main className="flex-1 min-w-0 overflow-hidden flex flex-col">
            <div className="flex-1 min-h-0 overflow-hidden">
              {activeSection === 'dashboard' && <Dashboard />}
              {activeSection === 'programs' && <ProgramManager />}
              {activeSection === 'editor' && <GraphicsEditor />}
              {activeSection === 'lowerthirds' && <LowerThirdDesigner />}
              {activeSection === 'templates' && <TemplateManager />}
              {activeSection === 'animation' && <AnimationStudio />}
              {activeSection === 'live' && <LiveController />}
              {activeSection === 'hymnal' && <HymnalPanel />}
              {activeSection === 'bible' && <BiblePanel />}
              {activeSection === 'church' && <ChurchEditor />}
              {activeSection === 'media' && <MediaLibrary />}
              {activeSection === 'obs' && <ObsPanel />}
              {activeSection === 'settings' && <SettingsPanel />}
            </div>

            {showEditorChrome && <BottomPanel />}
          </main>

          {showEditorChrome && <PropertiesPanel />}
        </div>
      </div>
    </div>
  );
};
