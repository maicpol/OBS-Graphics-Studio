import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff, RefreshCw, Eye, EyeOff, MonitorPlay, PlusSquare } from 'lucide-react';
import { api } from '../../lib/api';
import { getActiveLayout, useStudioStore } from '../../store/useStudioStore';
import { DirectCaptureControls } from './DirectCaptureControls';

export const ObsPanel: React.FC = () => {
  const obsStatus = useStudioStore((s) => s.obsStatus);
  const settings = useStudioStore((s) => s.settings);
  const layout = useStudioStore(getActiveLayout);
  const updateElement = useStudioStore((s) => s.updateElement);

  const [host, setHost] = useState('127.0.0.1');
  const [port, setPort] = useState(4455);
  const [password, setPassword] = useState('');
  const [autoReconnect, setAutoReconnect] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sceneItemsByScene, setSceneItemsByScene] = useState<Record<string, typeof obsStatus.sceneItems>>({});
  const [previewThumb, setPreviewThumb] = useState<Record<string, string>>({});

  const loadItemsForScene = async (sceneName: string) => {
    if (!sceneName || !obsStatus.connected) return;
    try {
      const items = await api.getObsSceneItems(sceneName);
      setSceneItemsByScene((prev) => ({ ...prev, [sceneName]: items }));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    api
      .getObsConfig()
      .then((cfg) => {
        setHost(cfg.host);
        setPort(cfg.port);
        setAutoReconnect(cfg.autoReconnect);
      })
      .catch(() => {});
  }, []);

  const handleConnect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.connectObs({ host, port, password: password || undefined, autoReconnect });
      setPassword('');
      setMessage({ type: 'ok', text: 'Connected to OBS Studio WebSocket.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to connect to OBS Studio.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    await api.disconnectObs();
    setMessage({ type: 'ok', text: 'Disconnected from OBS Studio.' });
    setBusy(false);
  };

  const handleAddBrowserSource = async () => {
    if (!obsStatus.currentScene) return;
    try {
      await api.createObsBrowserSource({
        sceneName: obsStatus.currentScene,
        sourceName: 'OBS Graphics Studio Output',
        url: `${window.location.origin}/output`,
        width: settings.resolution.width,
        height: settings.resolution.height,
      });
      setMessage({
        type: 'ok',
        text: `Browser Source added/updated in scene "${obsStatus.currentScene}".`,
      });
    } catch (err) {
      setMessage({ type: 'err', text: String(err) });
    }
  };

  const presentationFrames = (layout?.elements ?? []).filter(
    (e) => e.type === 'presentation_frame' || e.type === 'slideshow_frame'
  );

  return (
    <div className="p-6 h-full overflow-y-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">OBS Studio Integration</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real obs-websocket-js v5 connection with auto-reconnect, scene discovery, and live PowerPoint frame sync.
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${
            obsStatus.connected
              ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
              : obsStatus.reconnecting
                ? 'bg-amber-600/20 border-amber-500/50 text-amber-300'
                : 'bg-slate-800 border-slate-600 text-slate-400'
          }`}
        >
          {obsStatus.connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {obsStatus.connected
            ? `Connected ${obsStatus.obsVersion ? `(OBS ${obsStatus.obsVersion})` : ''}`
            : obsStatus.reconnecting
              ? `Reconnecting (attempt ${obsStatus.reconnectAttempt ?? 1})...`
              : 'Disconnected'}
        </div>
      </div>

      {/* Connection Form */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Host</label>
            <input
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="w-full bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">WebSocket Port</label>
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(Number(e.target.value))}
              className="w-full bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Server Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter OBS WebSocket password"
              className="w-full bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoReconnect}
              onChange={(e) => setAutoReconnect(e.target.checked)}
              className="accent-blue-500 w-4 h-4"
            />
            Auto-reconnect with exponential backoff
          </label>
          <div className="flex gap-2">
            {obsStatus.connected ? (
              <button
                onClick={handleDisconnect}
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold"
              >
                Disconnect
              </button>
            ) : (
              <button
                onClick={handleConnect}
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
              >
                {busy ? 'Connecting...' : 'Connect to OBS'}
              </button>
            )}
          </div>
        </div>

        {(message || obsStatus.error) && (
          <div
            className={`p-3 rounded-lg text-xs border ${
              message?.type === 'ok'
                ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-200'
                : 'bg-red-950/50 border-red-700/50 text-red-200'
            }`}
          >
            {message?.text || obsStatus.error}
          </div>
        )}
      </div>

      {/* Scenes & Sources */}
      {obsStatus.connected && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">OBS Scenes</h3>
              <button
                onClick={handleAddBrowserSource}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
              >
                <PlusSquare className="w-3.5 h-3.5" />
                Add /output Browser Source
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {obsStatus.scenes.map((scene) => (
                <button
                  key={scene}
                  onClick={() => api.setObsScene(scene)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium border ${
                    obsStatus.currentScene === scene
                      ? 'bg-red-600/20 border-red-500/50 text-red-200'
                      : 'bg-[#161e2e] border-transparent hover:border-[#283652] text-slate-300'
                  }`}
                >
                  {scene}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Sources in {obsStatus.currentScene}
              </h3>
              <button
                onClick={() => obsStatus.currentScene && api.getObsSceneItems(obsStatus.currentScene)}
                className="p-1.5 rounded bg-[#161e2e] hover:bg-[#1e293d] text-slate-300"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {obsStatus.sceneItems.map((item) => (
                <div
                  key={item.sceneItemId}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#161e2e] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-white truncate">{item.sourceName}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{item.sourceKind}</div>
                  </div>
                  <button
                    onClick={() =>
                      obsStatus.currentScene &&
                      api.setObsSceneItemVisibility(
                        obsStatus.currentScene,
                        item.sceneItemId,
                        !item.sceneItemEnabled
                      )
                    }
                    className={`p-1.5 rounded ${
                      item.sceneItemEnabled
                        ? 'bg-emerald-600/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {item.sceneItemEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Presentation Capture Binding */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <MonitorPlay className="w-4 h-4 text-blue-400" />
          Live Presentation Capture Frame Binding
        </div>
        <p className="text-xs text-slate-400">
          Browsers cannot silently capture arbitrary desktop windows. Bind your editor&apos;s Presentation Frame
          to a real OBS Window Capture or Display Capture source (e.g., PowerPoint Slide Show) so position, size,
          crop, and visibility stay synchronized in OBS.
        </p>

        {presentationFrames.length === 0 ? (
          <div className="text-xs text-slate-500 italic">
            Add an &quot;OBS Frame&quot; element in the Graphics Editor to assign a live capture source.
          </div>
        ) : (
          <div className="space-y-2.5">
            {presentationFrames.map((frame) => (
              <div
                key={frame.id}
                className="p-3 rounded-lg bg-[#161e2e] border border-[#283652] flex flex-wrap items-center gap-3 text-xs"
              >
                <div className="w-full pb-2 mb-1 border-b border-[#23314c]">
                  <DirectCaptureControls frameId={frame.id} />
                </div>
                <span className="font-bold text-white min-w-[140px]">{frame.name}</span>
                <select
                  value={frame.obsBinding?.sceneName ?? ''}
                  onChange={(e) => {
                    const chosenScene = e.target.value;
                    updateElement(frame.id, {
                      obsBinding: {
                        sceneName: chosenScene,
                        sourceName: '',
                        cropLeft: frame.obsBinding?.cropLeft ?? 0,
                        cropRight: frame.obsBinding?.cropRight ?? 0,
                        cropTop: frame.obsBinding?.cropTop ?? 0,
                        cropBottom: frame.obsBinding?.cropBottom ?? 0,
                        preserveAspectRatio: true,
                        syncVisibility: true,
                      },
                    });
                    loadItemsForScene(chosenScene);
                  }}
                  className="bg-[#101622] border border-[#283652] rounded px-2 py-1 text-slate-200"
                >
                  <option value="">Select OBS Scene...</option>
                  {obsStatus.scenes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={frame.obsBinding?.sourceName ?? ''}
                  onChange={(e) =>
                    updateElement(frame.id, {
                      obsBinding: {
                        sceneName: frame.obsBinding?.sceneName || obsStatus.currentScene || '',
                        sourceName: e.target.value,
                        cropLeft: frame.obsBinding?.cropLeft ?? 0,
                        cropRight: frame.obsBinding?.cropRight ?? 0,
                        cropTop: frame.obsBinding?.cropTop ?? 0,
                        cropBottom: frame.obsBinding?.cropBottom ?? 0,
                        preserveAspectRatio: true,
                        syncVisibility: true,
                      },
                    })
                  }
                  className="bg-[#101622] border border-[#283652] rounded px-2 py-1 text-slate-200"
                >
                  <option value="">Select Window/Display Source...</option>
                  {(sceneItemsByScene[frame.obsBinding?.sceneName || obsStatus.currentScene || ''] ?? obsStatus.sceneItems).map((it) => (
                    <option key={it.sceneItemId} value={it.sourceName}>
                      {it.sourceName} ({it.sourceKind})
                    </option>
                  ))}
                </select>
                <button
                  disabled={!obsStatus.connected || !frame.obsBinding?.sourceName}
                  onClick={() => {
                    if (!frame.obsBinding) return;
                    api
                      .syncObsFrame({
                        sceneName: frame.obsBinding.sceneName,
                        sourceName: frame.obsBinding.sourceName,
                        x: frame.x,
                        y: frame.y,
                        width: frame.width,
                        height: frame.height,
                        visible: frame.visible,
                      })
                      .then(() =>
                        setMessage({
                          type: 'ok',
                          text: `Synced "${frame.obsBinding!.sourceName}" transform to OBS.`,
                        })
                      )
                      .catch((err) => setMessage({ type: 'err', text: String(err) }));
                  }}
                  className="ml-auto px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-semibold"
                >
                  Sync Transform
                </button>
                <button
                  disabled={!obsStatus.connected || !frame.obsBinding?.sourceName}
                  onClick={() => {
                    const srcName = frame.obsBinding?.sourceName;
                    if (!srcName) return;
                    fetch(`/api/obs/screenshot?sourceName=${encodeURIComponent(srcName)}&width=640&height=360`)
                      .then(async (r) => {
                        const d = await r.json();
                        if (!r.ok) throw new Error(d.error ?? 'Failed to capture preview');
                        setPreviewThumb((prev) => ({ ...prev, [frame.id]: d.imageData }));
                        setMessage({ type: 'ok', text: `Captured live frame from "${srcName}".` });
                      })
                      .catch((err) => setMessage({ type: 'err', text: String(err) }));
                  }}
                  className="px-3 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 disabled:opacity-40 text-emerald-300 font-semibold"
                >
                  Test Preview
                </button>
                {previewThumb[frame.id] && (
                  <img
                    src={previewThumb[frame.id]}
                    alt="OBS source preview"
                    className="w-full max-w-sm rounded-lg border border-emerald-500/40 mt-1"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
