import React from 'react';
import { Radio, FolderKanban, Subtitles, Wifi, Monitor, ArrowRight } from 'lucide-react';
import { getActiveProgram, useStudioStore } from '../../store/useStudioStore';

export const Dashboard: React.FC = () => {
  const programs = useStudioStore((s) => s.programs);
  const activeProgram = useStudioStore(getActiveProgram);
  const templates = useStudioStore((s) => s.templates);
  const media = useStudioStore((s) => s.media);
  const obsStatus = useStudioStore((s) => s.obsStatus);
  const settings = useStudioStore((s) => s.settings);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const outputUrl = `${window.location.origin}/output`;

  return (
    <div className="p-6 overflow-y-auto h-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            OBS Graphics Studio
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Broadcast Graphics Designer &amp; Live Production Controller for church services.
          </p>
        </div>
        <button
          onClick={() => setActiveSection('live')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold shadow-lg shadow-red-900/30"
        >
          <Radio className="w-4 h-4" />
          Open Live Controller
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Programs',
            value: programs.length,
            sub: `Active: ${activeProgram?.name ?? 'None'}`,
            icon: FolderKanban,
            color: 'text-blue-400',
          },
          {
            label: 'Templates',
            value: templates.length,
            sub: 'Lower thirds, scripture & frames',
            icon: Subtitles,
            color: 'text-amber-400',
          },
          {
            label: 'OBS Studio',
            value: obsStatus.connected ? 'Connected' : 'Offline',
            sub: obsStatus.obsVersion ? `v${obsStatus.obsVersion}` : 'Configure WebSocket',
            icon: Wifi,
            color: obsStatus.connected ? 'text-emerald-400' : 'text-slate-400',
          },
          {
            label: 'Output Resolution',
            value: `${settings.resolution.width}×${settings.resolution.height}`,
            sub: `${settings.targetFps} FPS • ${media.length} media assets`,
            icon: Monitor,
            color: 'text-cyan-400',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{card.label}</span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <div className="text-xl font-bold text-white">{card.value}</div>
              <div className="text-[11px] text-slate-500 truncate">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* OBS Browser Source Quick Copy */}
      <div className="bg-[#101622] border border-blue-500/30 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-blue-400">
            OBS Browser Source URL (Transparent)
          </div>
          <div className="font-mono text-sm text-white mt-1 select-all">{outputUrl}</div>
          <p className="text-xs text-slate-400 mt-1">
            Add as a Browser Source in OBS Studio at {settings.resolution.width}×{settings.resolution.height} with transparent background.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigator.clipboard?.writeText(outputUrl)}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            Copy URL
          </button>
          <a
            href="/output"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-600"
          >
            Preview /output
          </a>
        </div>
      </div>

      {/* Quick Launch Workflow Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: '1. Edit Lower Thirds & Logos',
            desc: 'Pick from 10 broadcast lower-third templates and customize speaker names, colors, and staggered motion.',
            action: () => setActiveSection('lowerthirds'),
          },
          {
            title: '2. Configure 3-Phase Animations',
            desc: 'Set independent Entrance, Show / Emphasis, and Exit animations with real keyframe timing.',
            action: () => setActiveSection('animation'),
          },
          {
            title: '3. Connect OBS & Go Live',
            desc: 'Pair with OBS Studio WebSocket, bind live PowerPoint Window Capture frames, and trigger safely.',
            action: () => setActiveSection('obs'),
          },
        ].map((step) => (
          <button
            key={step.title}
            onClick={step.action}
            className="text-left bg-[#101622] hover:bg-[#141c2d] border border-[#1f2b42] hover:border-blue-500/40 rounded-xl p-5 transition-all group"
          >
            <div className="text-sm font-bold text-white flex items-center justify-between">
              {step.title}
              <ArrowRight className="w-4 h-4 text-blue-400 group-hover:translate-x-1 transition-transform" />
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">{step.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};
