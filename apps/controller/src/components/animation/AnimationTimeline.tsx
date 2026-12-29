import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Plus, Repeat } from 'lucide-react';
import { createKeyframe } from '@ogs/animation-engine';
import type { AnimatedProperty } from '@ogs/shared';
import { getActiveLayout, useStudioStore } from '../../store/useStudioStore';

interface AnimationTimelineProps {
  compact?: boolean;
}

export const AnimationTimeline: React.FC<AnimationTimelineProps> = ({ compact = false }) => {
  const layout = useStudioStore(getActiveLayout);
  const selectedIds = useStudioStore((s) => s.selectedElementIds);
  const selectElements = useStudioStore((s) => s.selectElements);
  const updateElement = useStudioStore((s) => s.updateElement);
  const previewElement = useStudioStore((s) => s.previewElement);

  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [zoomPx, setZoomPx] = useState(110); // px per second
  const totalSec = 8;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPlayhead((t) => {
        const next = t + 0.05;
        if (next >= totalSec) {
          if (loop) return 0;
          setPlaying(false);
          return totalSec;
        }
        return next;
      });
    }, 50);
    return () => clearInterval(id);
  }, [playing, loop]);

  const elements = layout?.elements ?? [];
  const selectedEl = elements.find((e) => selectedIds.includes(e.id)) ?? elements[0];

  const handleAddKeyframe = (property: AnimatedProperty) => {
    if (!selectedEl) return;
    const currentVal = property === 'opacity' ? 1 : 0;
    const tracks = [...selectedEl.animation.entrance.keyframes];
    let track = tracks.find((t) => t.property === property);
    if (!track) {
      track = { id: `tr-${Date.now()}`, property, keyframes: [] };
      tracks.push(track);
    }
    track.keyframes = [...track.keyframes, createKeyframe(property, playhead, currentVal)];
    updateElement(selectedEl.id, {
      animation: {
        ...selectedEl.animation,
        entrance: {
          ...selectedEl.animation.entrance,
          preset: 'custom',
          keyframes: tracks,
        },
      },
    });
  };

  return (
    <div className="flex flex-col h-full text-xs">
      {/* Transport bar */}
      <div className="flex items-center gap-2 pb-2 border-b border-[#1f2b42] mb-2">
        <button
          onClick={() => {
            if (!playing && selectedEl) previewElement(selectedEl.id, 'VISIBLE');
            setPlaying((p) => !p);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          onClick={() => {
            setPlaying(false);
            setPlayhead(0);
          }}
          className="p-1 rounded bg-[#161e2e] hover:bg-[#1e293d] text-slate-300 border border-[#283652]"
          title="Stop & Reset"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setLoop((l) => !l)}
          className={`p-1 rounded border ${
            loop
              ? 'bg-blue-600/25 border-blue-500/50 text-blue-300'
              : 'bg-[#161e2e] border-[#283652] text-slate-400'
          }`}
          title="Loop Playback"
        >
          <Repeat className="w-3.5 h-3.5" />
        </button>

        <span className="font-mono text-[11px] text-blue-300 ml-1">
          {playhead.toFixed(2)}s / {totalSec}.00s
        </span>

        {!compact && selectedEl && (
          <div className="flex items-center gap-1 ml-4">
            <span className="text-slate-500 text-[11px]">Add KF:</span>
            {(['opacity', 'x', 'y', 'scaleX', 'rotation'] as AnimatedProperty[]).map((prop) => (
              <button
                key={prop}
                onClick={() => handleAddKeyframe(prop)}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-[#161e2e] hover:bg-[#22304b] border border-[#283652] text-[10px] text-slate-200"
              >
                <Plus className="w-2.5 h-2.5" />
                {prop}
              </button>
            ))}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[10px] text-slate-400">Zoom</span>
          <input
            type="range"
            min={60}
            max={220}
            value={zoomPx}
            onChange={(e) => setZoomPx(Number(e.target.value))}
            className="w-24 accent-blue-500"
          />
        </div>
      </div>

      {/* Ruler & Tracks */}
      <div className="flex-1 overflow-auto relative">
        <div style={{ minWidth: `${180 + totalSec * zoomPx}px` }}>
          {/* Ruler */}
          <div className="flex h-6 border-b border-[#1f2b42] sticky top-0 bg-[#0d1320] z-10">
            <div className="w-44 shrink-0 px-2 flex items-center text-[10px] uppercase tracking-wider text-slate-500 border-r border-[#1f2b42]">
              Element Track
            </div>
            <div
              className="relative flex-1 cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / (totalSec * zoomPx)));
                setPlayhead(ratio * totalSec);
              }}
            >
              {Array.from({ length: totalSec + 1 }).map((_, sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 border-l border-slate-700/60 text-[9px] text-slate-500 pl-1"
                  style={{ left: `${sec * zoomPx}px` }}
                >
                  {sec}s
                </div>
              ))}
              {/* Playhead marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20"
                style={{ left: `${playhead * zoomPx}px` }}
              />
            </div>
          </div>

          {/* Element rows */}
          <div className="divide-y divide-[#1a2438]">
            {elements.map((el) => {
              const selected = selectedIds.includes(el.id);
              const entStart = el.animation.entrance.delay;
              const entDur = el.animation.entrance.enabled ? el.animation.entrance.duration : 0;
              const showStart = entStart + entDur + el.animation.show.delay;
              const showDur = el.animation.show.enabled ? el.animation.show.duration : 0;
              const exitStart = Math.max(entStart + entDur + 1.2, showStart + (showDur ? Math.min(showDur, 2.5) : 1.2));
              const exitDur = el.animation.exit.enabled ? el.animation.exit.duration : 0;

              return (
                <div
                  key={el.id}
                  onClick={() => selectElements([el.id])}
                  className={`flex h-9 cursor-pointer ${
                    selected ? 'bg-blue-600/10' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="w-44 shrink-0 px-2 flex items-center truncate border-r border-[#1f2b42] text-[11px] font-medium text-slate-200">
                    {el.name}
                  </div>
                  <div className="relative flex-1">
                    {entDur > 0 && (
                      <div
                        className="absolute top-2 h-5 rounded bg-emerald-600/75 border border-emerald-400/60 text-[9px] text-white font-semibold px-1.5 flex items-center truncate"
                        style={{ left: `${entStart * zoomPx}px`, width: `${Math.max(24, entDur * zoomPx)}px` }}
                        title={`Entrance: ${el.animation.entrance.preset}`}
                      >
                        IN: {el.animation.entrance.preset}
                      </div>
                    )}
                    {showDur > 0 && (
                      <div
                        className="absolute top-2 h-5 rounded bg-amber-600/65 border border-amber-400/60 text-[9px] text-white font-semibold px-1.5 flex items-center truncate"
                        style={{
                          left: `${showStart * zoomPx}px`,
                          width: `${Math.max(30, Math.min(showDur, 2.5) * zoomPx)}px`,
                        }}
                        title={`Show: ${el.animation.show.preset}`}
                      >
                        SHOW: {el.animation.show.preset}
                      </div>
                    )}
                    {exitDur > 0 && (
                      <div
                        className="absolute top-2 h-5 rounded bg-red-600/70 border border-red-400/60 text-[9px] text-white font-semibold px-1.5 flex items-center truncate"
                        style={{ left: `${exitStart * zoomPx}px`, width: `${Math.max(24, exitDur * zoomPx)}px` }}
                        title={`Exit: ${el.animation.exit.preset}`}
                      >
                        OUT: {el.animation.exit.preset}
                      </div>
                    )}

                    {/* Custom keyframe diamonds */}
                    {el.animation.entrance.keyframes.flatMap((tr) =>
                      tr.keyframes.map((kf) => (
                        <div
                          key={kf.id}
                          className="absolute top-3 w-3 h-3 rotate-45 bg-blue-400 border border-white"
                          style={{ left: `${kf.time * zoomPx - 6}px` }}
                          title={`${kf.property}: ${kf.value} @ ${kf.time}s`}
                        />
                      ))
                    )}

                    {/* Playhead line */}
                    <div
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-red-500/70"
                      style={{ left: `${playhead * zoomPx}px` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
