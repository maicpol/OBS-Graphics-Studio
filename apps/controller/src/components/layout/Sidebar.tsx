import React from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  PenTool,
  Subtitles,
  LayoutTemplate,
  Sparkles,
  Radio,
  Image as ImageIcon,
  Wifi,
  Settings,
  Tv,
  Music,
  BookOpen,
  Monitor,
} from 'lucide-react';
import { useStudioStore, type StudioSection } from '../../store/useStudioStore';

const NAV_ITEMS: Array<{ id: StudioSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'programs', label: 'Programs', icon: FolderKanban },
  { id: 'editor', label: 'Graphics Editor', icon: PenTool },
  { id: 'lowerthirds', label: 'Lower Thirds', icon: Subtitles },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'animation', label: 'Animation Studio', icon: Sparkles },
  { id: 'live', label: 'Live Controller', icon: Radio },
  { id: 'hymnal', label: 'Hymnal / Lyrics', icon: Music },
  { id: 'bible', label: 'Bible Verses', icon: BookOpen },
  { id: 'church', label: 'Church Editor', icon: Monitor },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'obs', label: 'OBS Connection', icon: Wifi },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const activeSection = useStudioStore((s) => s.activeSection);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const obsConnected = useStudioStore((s) => s.obsStatus.connected);
  const serverConnected = useStudioStore((s) => s.serverConnected);

  return (
    <aside className="w-56 shrink-0 bg-[#0d1320] border-r border-[#1f2b42] flex flex-col select-none">
      {/* Brand */}
      <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#1f2b42]">
        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-900/40">
          <Tv className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-white truncate">
            OBS Graphics Studio
          </div>
          <div className="text-[10px] text-blue-400 uppercase tracking-wider font-semibold">
            Broadcast Suite
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                active
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : ''}`} />
              <span className="truncate">{item.label}</span>
              {item.id === 'obs' && (
                <span
                  className={`ml-auto w-2 h-2 rounded-full ${
                    obsConnected ? 'bg-emerald-400' : 'bg-slate-600'
                  }`}
                />
              )}
              {item.id === 'live' && (
                <span className="ml-auto px-1.5 py-0.5 text-[9px] rounded bg-red-600/25 text-red-400 font-bold">
                  ON AIR
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom status strip */}
      <div className="p-3 border-t border-[#1f2b42] space-y-2 text-[11px]">
        <div className="flex items-center justify-between text-slate-400">
          <span>Server Sync</span>
          <span className={serverConnected ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
            {serverConnected ? 'Connected' : 'Local'}
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span>OBS Studio</span>
          <span className={obsConnected ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
            {obsConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        <a
          href="/output"
          target="_blank"
          rel="noreferrer"
          className="block w-full text-center py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/70 transition-colors"
        >
          Open /output URL
        </a>
      </div>
    </aside>
  );
};
