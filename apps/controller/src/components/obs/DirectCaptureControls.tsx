import React, { useEffect, useState } from 'react';
import { Monitor, Video, Square, Radio, ExternalLink } from 'lucide-react';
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
  const [ndiStatus, setNdiStatus] = useState<{
    available: boolean;
    webcamExe: string | null;
    studioMonitorExe: string | null;
  } | null>(null);
  const [ndiBusy, setNdiBusy] = useState(false);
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
    fetch('/api/ndi/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setNdiStatus(d))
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

  const ndiDevice = devices.find((d) => /ndi/i.test(d.label));

  const handleCaptureNdi = async () => {
    setErr(null);
    setCursorNote(null);
    setNdiBusy(true);
    try {
      let list = await listVideoDevices();
      let found = list.find((d) => /ndi/i.test(d.label));
      if (!found) {
        // Request permission once so browser reveals device labels
        try {
          const temp = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          temp.getTracks().forEach((t) => t.stop());
        } catch {}
        list = await listVideoDevices();
        setDevices(list);
        found = list.find((d) => /ndi/i.test(d.label));
      }
      if (!found) {
        // Launch NDI Webcam Input if available
        if (ndiStatus?.webcamExe) {
          await fetch('/api/ndi/launch-webcam', { method: 'POST' });
          setErr('Launched NDI Webcam Input. Select your NDI source there, then click Capture NDI again.');
        } else {
          setErr('No NDI virtual camera found. Install NDI Tools (Webcam Input) first.');
        }
        return;
      }
      setDeviceId(found.deviceId);
      await startCameraCapture(frameId, found.deviceId);
      const updated = await listVideoDevices();
      setDevices(updated);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to start NDI capture.');
    } finally {
      setNdiBusy(false);
    }
  };

  const handleLaunchNdiTool = async (kind: 'webcam' | 'monitor') => {
    setErr(null);
    try {
      const res = await fetch(kind === 'webcam' ? '/api/ndi/launch-webcam' : '/api/ndi/launch-monitor', {
        method: 'POST',
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        setErr(b.error || `Failed to launch NDI ${kind}.`);
      }
    } catch {
      setErr(`Failed to launch NDI ${kind}.`);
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

      {/* NDI Source Capture */}
      <div className="pt-1.5 border-t border-[#1f2b42] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1">
            <Radio className="w-3 h-3" />
            NDI Source
          </span>
          {ndiDevice ? (
            <span className="px-1.5 py-0.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-bold">
              READY
            </span>
          ) : ndiStatus?.available ? (
            <span className="px-1.5 py-0.5 rounded bg-purple-600/20 border border-purple-500/40 text-purple-200 text-[9px] font-bold">
              NDI 6 FOUND
            </span>
          ) : (
            <span className="text-[9px] text-slate-500">NDI Tools needed</span>
          )}
        </div>
        <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5`}>
          <button
            type="button"
            disabled={ndiBusy}
            onClick={handleCaptureNdi}
            className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white font-semibold text-[11px]"
          >
            <Radio className="w-3.5 h-3.5" />
            {ndiBusy ? 'Connecting…' : 'Capture NDI'}
          </button>
          <button
            type="button"
            onClick={() => handleLaunchNdiTool('webcam')}
            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#1c263b] hover:bg-[#263450] border border-[#2f4162] text-slate-200 font-semibold text-[10px]"
            title="Open NDI 6 Webcam Input to choose which NDI source feeds into OBS Graphics Studio"
          >
            <ExternalLink className="w-3 h-3" />
            Open NDI Webcam
          </button>
        </div>
      </div>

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
