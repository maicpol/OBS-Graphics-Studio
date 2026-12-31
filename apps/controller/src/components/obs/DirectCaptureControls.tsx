import React, { useEffect, useState } from 'react';
import { Monitor, Video, Square } from 'lucide-react';
import {
  isCapturing,
  listVideoDevices,
  startCameraCapture,
  startDisplayCapture,
  stopCapture,
  subscribeDirectCapture,
  updateDisplayCursor,
} from '../../lib/directCapture';

export const DirectCaptureControls: React.FC<{ frameId: string; compact?: boolean }> = ({
  frameId,
  compact = false,
}) => {
  const [capturing, setCapturing] = useState(() => isCapturing(frameId));
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [includeCursor, setIncludeCursor] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('ogs_capture_cursor');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [cursorNote, setCursorNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setCapturing(isCapturing(frameId));
    const unsub = subscribeDirectCapture(() => setCapturing(isCapturing(frameId)));
    listVideoDevices()
      .then((list) => {
        setDevices(list);
        if (list[0]?.deviceId) setDeviceId((prev) => prev || list[0].deviceId);
      })
      .catch(() => {});
    return unsub;
  }, [frameId]);

  const handleDisplay = async () => {
    setErr(null);
    setCursorNote(null);
    try {
      const { cursorHonored } = await startDisplayCapture(frameId, includeCursor);
      if (!includeCursor && !cursorHonored) {
        setCursorNote(
          'Your browser still captures the OS cursor in Window/Screen mode. For a cursor-free window on Windows, use OBS Studio → Window Capture → uncheck "Capture Cursor".'
        );
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Window capture cancelled or blocked.');
    }
  };

  const handleToggleCursor = async (next: boolean) => {
    setIncludeCursor(next);
    setCursorNote(null);
    try {
      window.localStorage.setItem('ogs_capture_cursor', String(next));
    } catch {}
    if (capturing) {
      const applied = await updateDisplayCursor(frameId, next);
      if (!applied) {
        setCursorNote('Cursor setting will apply the next time you click Capture Window / Screen.');
      }
    }
  };

  const handleCamera = async () => {
    setErr(null);
    try {
      await startCameraCapture(frameId, deviceId || undefined);
      // Refresh device labels after permission granted
      const list = await listVideoDevices();
      setDevices(list);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Camera capture cancelled or blocked.');
    }
  };

  return (
    <div className="space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
          Direct Capture → OBS /output
        </span>
        {capturing && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600/25 border border-emerald-500/50 text-emerald-300 text-[9px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            LIVE
          </span>
        )}
      </div>

      <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5`}>
        <button
          onClick={handleDisplay}
          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[11px]"
        >
          <Monitor className="w-3.5 h-3.5" />
          Capture Window / Screen
        </button>
        <button
          onClick={handleCamera}
          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px]"
        >
          <Video className="w-3.5 h-3.5" />
          Capture Video / Camera
        </button>
      </div>

      <label className="flex items-center gap-2 px-1 py-0.5 text-[11px] text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={includeCursor}
          onChange={(e) => handleToggleCursor(e.target.checked)}
          className="accent-blue-500 w-3.5 h-3.5 rounded"
        />
        <span>Capture Mouse Cursor</span>
      </label>
      {cursorNote && <div className="text-[10px] text-amber-300/90 bg-amber-950/30 border border-amber-500/30 rounded px-2 py-1 leading-snug">{cursorNote}</div>}

      {devices.length > 0 && (
        <select
          value={deviceId}
          onChange={(e) => setDeviceId(e.target.value)}
          className="w-full bg-[#161e2e] border border-[#283652] rounded px-2 py-1 text-[11px] text-slate-200"
        >
          {devices.map((d, idx) => (
            <option key={d.deviceId || idx} value={d.deviceId}>
              {d.label || `Video Device ${idx + 1}`}
            </option>
          ))}
        </select>
      )}

      {capturing && (
        <button
          onClick={() => stopCapture(frameId)}
          className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white font-bold text-[11px]"
        >
          <Square className="w-3 h-3" />
          Stop Direct Capture
        </button>
      )}

      {err && <div className="text-[10px] text-amber-300">{err}</div>}
    </div>
  );
};
