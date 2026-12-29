import React, { useRef } from 'react';
import {
  Type,
  Square,
  Circle,
  Minus,
  Subtitles,
  Shield,
  MonitorPlay,
  Grid3X3,
  Frame,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import {
  createDefaultAnimation,
  createDefaultStyle,
  LOWER_THIRD_TEMPLATES,
  type ElementType,
  type GraphicElement,
} from '@ogs/shared';
import { getActiveLayout, getActiveProgram, useStudioStore } from '../../store/useStudioStore';
import { BroadcastStage } from '../monitors/BroadcastStage';

export const GraphicsEditor: React.FC = () => {
  const program = useStudioStore(getActiveProgram);
  const layout = useStudioStore(getActiveLayout);
  const selectedIds = useStudioStore((s) => s.selectedElementIds);
  const selectElements = useStudioStore((s) => s.selectElements);
  const addElement = useStudioStore((s) => s.addElement);
  const updateElement = useStudioStore((s) => s.updateElement);
  const alignSelected = useStudioStore((s) => s.alignSelected);
  const settings = useStudioStore((s) => s.settings);
  const updateSettings = useStudioStore((s) => s.updateSettings);
  const previewStates = useStudioStore((s) => s.previewStates);
  const programOutput = useStudioStore((s) => s.programOutput);

  const stageWrapRef = useRef<HTMLDivElement | null>(null);

  const theme = program?.theme ?? {
    primaryColor: '#11224e',
    secondaryColor: '#1d4ed8',
    accentColor: '#f59e0b',
    backgroundColor: '#0b1120',
    textColor: '#ffffff',
    fontHeading: 'Inter, system-ui, sans-serif',
    fontBody: 'Inter, system-ui, sans-serif',
  };

  const handleAdd = (type: ElementType, shapeKind?: GraphicElement['shapeKind']) => {
    const id = `el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const count = (layout?.elements.length ?? 0) + 1;
    let el: GraphicElement;

    if (type === 'lower_third') {
      const tpl = LOWER_THIRD_TEMPLATES[1].data;
      el = {
        id,
        name: `Lower Third ${count}`,
        type: 'lower_third',
        visible: true,
        locked: false,
        zIndex: count * 10,
        x: 96,
        y: 840,
        width: 820,
        height: 150,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        anchorX: 0,
        anchorY: 0.5,
        lowerThird: {
          ...tpl,
          eventTitle: program?.name ?? tpl.eventTitle,
          backgroundColor: theme.primaryColor,
          secondaryColor: theme.secondaryColor,
          accentColor: theme.accentColor,
          textColor: theme.textColor,
          titleFontFamily: theme.fontHeading,
          subtitleFontFamily: theme.fontBody,
        },
        style: createDefaultStyle({ fill: theme.primaryColor, borderRadius: 10 }),
        animation: createDefaultAnimation(),
      };
    } else if (type === 'presentation_frame') {
      el = {
        id,
        name: `Presentation Frame ${count}`,
        type: 'presentation_frame',
        visible: true,
        locked: false,
        zIndex: 5,
        x: 160,
        y: 90,
        width: 1600,
        height: 900,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        anchorX: 0.5,
        anchorY: 0.5,
        obsBinding: {
          sceneName: '',
          sourceName: '',
          cropLeft: 0,
          cropRight: 0,
          cropTop: 0,
          cropBottom: 0,
          preserveAspectRatio: true,
          syncVisibility: true,
        },
        style: createDefaultStyle({
          fill: 'rgba(15, 23, 42, 0.35)',
          borderColor: theme.accentColor,
          borderWidth: 3,
          borderRadius: 14,
        }),
        animation: createDefaultAnimation({
          entrance: {
            enabled: true,
            preset: 'zoomIn',
            duration: 0.55,
            delay: 0,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            direction: 'center',
            distance: 0,
            startOpacity: 0,
            startScale: 0.94,
            startRotation: 0,
            speed: 1,
            staggerInterval: 0,
            keyframes: [],
          },
        }),
      };
    } else if (type === 'logo') {
      el = {
        id,
        name: `Logo ${count}`,
        type: 'logo',
        logoRole: 'church',
        visible: true,
        locked: false,
        zIndex: count * 10,
        x: 1700,
        y: 70,
        width: 120,
        height: 120,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        anchorX: 0.5,
        anchorY: 0.5,
        svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
          <circle cx="60" cy="60" r="54" fill="#1e3a8a" stroke="#f59e0b" stroke-width="5"/>
          <path d="M60 24 L60 72 M42 42 L78 42" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>
          <path d="M30 84 Q60 66 90 84 L86 92 Q60 78 34 92 Z" fill="#f59e0b"/>
        </svg>`,
        style: createDefaultStyle({ fillType: 'transparent', fill: 'transparent' }),
        animation: createDefaultAnimation({
          entrance: {
            enabled: true,
            preset: 'scaleUp',
            duration: 0.55,
            delay: 0,
            easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            direction: 'center',
            distance: 0,
            startOpacity: 0,
            startScale: 0.6,
            startRotation: 0,
            speed: 1,
            staggerInterval: 0,
            keyframes: [],
          },
        }),
      };
    } else {
      el = {
        id,
        name: shapeKind ? `${shapeKind.replace('_', ' ')} ${count}` : `${type.charAt(0).toUpperCase() + type.slice(1)} ${count}`,
        type,
        shapeKind,
        visible: true,
        locked: false,
        zIndex: count * 10,
        x: type === 'line' ? 460 : shapeKind === 'accent_bar' ? 96 : 660,
        y: shapeKind === 'accent_bar' ? 830 : 440,
        width:
          type === 'circle' || shapeKind === 'star' || shapeKind === 'diamond' || shapeKind === 'hexagon' || shapeKind === 'cross'
            ? 200
            : type === 'line'
              ? 600
              : shapeKind === 'accent_bar'
                ? 14
                : 520,
        height:
          type === 'circle' || shapeKind === 'star' || shapeKind === 'diamond' || shapeKind === 'hexagon' || shapeKind === 'cross'
            ? 200
            : type === 'line'
              ? 16
              : shapeKind === 'accent_bar'
                ? 150
                : type === 'text'
                  ? 120
                  : shapeKind === 'pill'
                    ? 96
                    : 180,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        anchorX: 0.5,
        anchorY: 0.5,
        text: type === 'text' ? 'Edit text in Properties' : undefined,
        style: createDefaultStyle({
          fill:
            type === 'line' || shapeKind === 'accent_bar'
              ? theme.accentColor
              : theme.primaryColor,
          fillType: type === 'rect' || type === 'circle' ? 'gradient' : 'solid',
          gradientEnd: theme.secondaryColor,
          gradientAngle: 135,
          borderColor: theme.accentColor,
          borderWidth: type === 'line' ? 4 : shapeKind === 'accent_bar' ? 0 : 2,
          borderRadius: type === 'circle' || shapeKind === 'pill' ? 999 : 12,
          fontFamily: type === 'text' ? theme.fontHeading : theme.fontBody,
          textColor: theme.textColor,
          glowColor: theme.accentColor,
          textAlign: 'center',
        }),
        animation: createDefaultAnimation(),
      };
    }
    addElement(el);
  };

  const getScaleFactor = () => {
    const rect = stageWrapRef.current?.getBoundingClientRect();
    if (!rect) return 0.5;
    return Math.min(rect.width / 1920, rect.height / 1080);
  };

  const handlePointerDownElement = (e: React.PointerEvent, el: GraphicElement) => {
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    const scale = getScaleFactor();
    const snap = settings.snapToGrid ? settings.gridSize : 1;

    const onMove = (mv: PointerEvent) => {
      const dx = (mv.clientX - startX) / scale;
      const dy = (mv.clientY - startY) / scale;
      const nx = Math.round((origX + dx) / snap) * snap;
      const ny = Math.round((origY + dy) / snap) * snap;
      updateElement(el.id, { x: nx, y: ny }, false);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizeHandleDown = (e: React.PointerEvent, el: GraphicElement, handle: string) => {
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    const origW = el.width;
    const origH = el.height;
    const scale = getScaleFactor();

    const onMove = (mv: PointerEvent) => {
      const dx = (mv.clientX - startX) / scale;
      const dy = (mv.clientY - startY) / scale;
      let nextX = origX;
      let nextY = origY;
      let nextW = origW;
      let nextH = origH;
      if (handle.includes('e')) nextW = Math.max(40, Math.round(origW + dx));
      if (handle.includes('s')) nextH = Math.max(24, Math.round(origH + dy));
      if (handle.includes('w')) {
        nextW = Math.max(40, Math.round(origW - dx));
        nextX = Math.round(origX + (origW - nextW));
      }
      if (handle.includes('n')) {
        nextH = Math.max(24, Math.round(origH - dy));
        nextY = Math.round(origY + (origH - nextH));
      }
      updateElement(el.id, { x: nextX, y: nextY, width: nextW, height: nextH }, false);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="flex flex-col h-full gap-3 p-3 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#101622] border border-[#1f2b42] rounded-xl p-2 shrink-0">
        {[
          { type: 'lower_third' as const, label: 'Lower Third', icon: Subtitles },
          { type: 'text' as const, label: 'Text', icon: Type },
          { type: 'logo' as const, label: 'Logo', icon: Shield },
          { type: 'rect' as const, label: 'Rect', icon: Square },
          { type: 'circle' as const, label: 'Circle', icon: Circle },
          { type: 'line' as const, label: 'Line', icon: Minus },
          { type: 'presentation_frame' as const, label: 'OBS Frame', icon: MonitorPlay },
        ].map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.type}
              onClick={() => handleAdd(btn.type)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161e2e] hover:bg-blue-600/25 hover:text-blue-200 border border-[#283652] text-xs font-medium text-slate-200 transition-colors"
            >
              <Icon className="w-3.5 h-3.5" />
              {btn.label}
            </button>
          );
        })}

        <select
          defaultValue=""
          onChange={(e) => {
            const val = e.target.value as GraphicElement['shapeKind'];
            if (val) handleAdd('rect', val);
            e.target.value = '';
          }}
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-2 py-1.5 text-xs text-slate-200 hover:border-blue-500/60"
          title="Add Custom Shape"
        >
          <option value="">+ More Shapes</option>
          <option value="pill">Pill / Capsule</option>
          <option value="parallelogram">Parallelogram (TV Slant)</option>
          <option value="accent_bar">Accent Bar</option>
          <option value="triangle">Triangle</option>
          <option value="diamond">Diamond</option>
          <option value="hexagon">Hexagon</option>
          <option value="star">Star</option>
          <option value="cross">Cross</option>
        </select>

        <div className="w-px h-5 bg-[#283652] mx-1" />

        <button
          onClick={() => alignSelected('left')}
          title="Align Left"
          className="p-1.5 rounded bg-[#161e2e] hover:bg-[#1f2b42] text-slate-300 border border-[#283652]"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => alignSelected('center')}
          title="Align Center"
          className="p-1.5 rounded bg-[#161e2e] hover:bg-[#1f2b42] text-slate-300 border border-[#283652]"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => alignSelected('right')}
          title="Align Right"
          className="p-1.5 rounded bg-[#161e2e] hover:bg-[#1f2b42] text-slate-300 border border-[#283652]"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => updateSettings({ showGrid: !settings.showGrid })}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded text-[11px] border ${
              settings.showGrid
                ? 'bg-blue-600/25 border-blue-500/50 text-blue-300'
                : 'bg-[#161e2e] border-[#283652] text-slate-400'
            }`}
          >
            <Grid3X3 className="w-3 h-3" />
            Grid
          </button>
          <button
            onClick={() => updateSettings({ showSafeAreas: !settings.showSafeAreas })}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded text-[11px] border ${
              settings.showSafeAreas
                ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                : 'bg-[#161e2e] border-[#283652] text-slate-400'
            }`}
          >
            <Frame className="w-3 h-3" />
            Safe Area
          </button>
        </div>
      </div>

      {/* Main Canvas */}
      <div
        ref={stageWrapRef}
        className="flex-1 min-h-0 rounded-xl border border-[#23314c] overflow-hidden relative shadow-2xl"
      >
        <div className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-md bg-slate-950/80 border border-blue-500/40 text-[10px] font-bold tracking-wider uppercase text-blue-300">
          Graphics Canvas • {settings.resolution.width}×{settings.resolution.height}
        </div>
        <BroadcastStage
          elements={layout?.elements ?? []}
          resolution={settings.resolution}
          mode="editor"
          showGrid={settings.showGrid}
          gridSize={settings.gridSize}
          showSafeAreas={settings.showSafeAreas}
          selectedIds={selectedIds}
          onSelectElement={(id, multi) => {
            if (!id) selectElements([]);
            else if (multi) {
              selectElements(
                selectedIds.includes(id)
                  ? selectedIds.filter((i) => i !== id)
                  : [...selectedIds, id]
              );
            } else {
              selectElements([id]);
            }
          }}
          onPointerDownElement={handlePointerDownElement}
          onResizeHandleDown={handleResizeHandleDown}
        />
      </div>

      {/* Dual Preview & Program monitors strip */}
      <div className="grid grid-cols-2 gap-3 h-36 shrink-0">
        <div className="rounded-xl border border-emerald-500/40 overflow-hidden relative bg-[#090d16]">
          <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded bg-emerald-600/90 text-white text-[10px] font-bold tracking-wider">
            PREVIEW
          </div>
          <BroadcastStage
            elements={layout?.elements ?? []}
            resolution={settings.resolution}
            activeStates={previewStates}
            mode="preview"
          />
        </div>
        <div className="rounded-xl border border-red-500/50 overflow-hidden relative bg-[#090d16]">
          <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded bg-red-600/90 text-white text-[10px] font-bold tracking-wider flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            PROGRAM (LIVE)
          </div>
          <BroadcastStage
            elements={programOutput.elements}
            resolution={programOutput.resolution}
            activeStates={programOutput.activeStates}
            mode="program"
          />
        </div>
      </div>
    </div>
  );
};
