import type {
  AnimationPresetRecord,
  GraphicTemplate,
  MediaAsset,
  ObsConnectionConfig,
  ObsStatus,
  OutputState,
  Program,
  StudioSettings,
} from '@ogs/shared';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ ok: boolean; obsConnected: boolean; connectedClients: number }>('/api/health'),

  getPrograms: () => request<Program[]>('/api/programs'),
  saveProgram: (program: Program) =>
    request<Program>(`/api/programs/${encodeURIComponent(program.id)}`, {
      method: 'PUT',
      body: JSON.stringify(program),
    }),
  createProgram: (program: Program) =>
    request<Program>('/api/programs', {
      method: 'POST',
      body: JSON.stringify(program),
    }),
  deleteProgram: (id: string) =>
    request<{ ok: boolean }>(`/api/programs/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getTemplates: () => request<GraphicTemplate[]>('/api/templates'),
  saveTemplate: (tpl: GraphicTemplate) =>
    request<GraphicTemplate>('/api/templates', {
      method: 'POST',
      body: JSON.stringify(tpl),
    }),
  deleteTemplate: (id: string) =>
    request<{ ok: boolean }>(`/api/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getAnimationPresets: () => request<AnimationPresetRecord[]>('/api/animation-presets'),
  saveAnimationPreset: (preset: AnimationPresetRecord) =>
    request<AnimationPresetRecord>('/api/animation-presets', {
      method: 'POST',
      body: JSON.stringify(preset),
    }),
  deleteAnimationPreset: (id: string) =>
    request<{ ok: boolean }>(`/api/animation-presets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getMedia: () => request<MediaAsset[]>('/api/media'),
  uploadMedia: async (file: File, category: string, tags: string): Promise<MediaAsset> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('tags', tags);
    const res = await fetch('/api/media/upload', { method: 'POST', body: formData });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(errBody.error ?? 'Upload failed');
    }
    return res.json() as Promise<MediaAsset>;
  },
  updateMedia: (id: string, patch: Partial<MediaAsset>) =>
    request<MediaAsset>(`/api/media/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  deleteMedia: (id: string) =>
    request<{ ok: boolean }>(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getSettings: () => request<StudioSettings>('/api/settings'),
  saveSettings: (settings: StudioSettings) =>
    request<StudioSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  getOutputState: () => request<OutputState>('/api/output/state'),

  importBackup: (data: unknown) =>
    request<{ ok: boolean; programs: Program[]; templates: GraphicTemplate[] }>(
      '/api/backup/import',
      { method: 'POST', body: JSON.stringify(data) }
    ),

  getObsConfig: () => request<ObsConnectionConfig>('/api/obs/config'),
  getObsStatus: () => request<ObsStatus>('/api/obs/status'),
  connectObs: (cfg: {
    host: string;
    port: number;
    password?: string;
    autoConnect?: boolean;
    autoReconnect?: boolean;
  }) => request<ObsStatus>('/api/obs/connect', { method: 'POST', body: JSON.stringify(cfg) }),
  disconnectObs: () => request<ObsStatus>('/api/obs/disconnect', { method: 'POST' }),
  setObsScene: (sceneName: string) =>
    request<{ ok: boolean; status: ObsStatus }>('/api/obs/scene', {
      method: 'POST',
      body: JSON.stringify({ sceneName }),
    }),
  getObsSceneItems: (sceneName: string) =>
    request<ObsStatus['sceneItems']>('/api/obs/scene-items', {
      method: 'POST',
      body: JSON.stringify({ sceneName }),
    }),
  setObsSceneItemVisibility: (sceneName: string, sceneItemId: number, visible: boolean) =>
    request<{ ok: boolean; status: ObsStatus }>('/api/obs/scene-item-visibility', {
      method: 'POST',
      body: JSON.stringify({ sceneName, sceneItemId, visible }),
    }),
  syncObsFrame: (payload: {
    sceneName: string;
    sourceName: string;
    x: number;
    y: number;
    width: number;
    height: number;
    cropLeft?: number;
    cropRight?: number;
    cropTop?: number;
    cropBottom?: number;
    visible?: boolean;
  }) => request<{ ok: boolean; status: ObsStatus }>('/api/obs/sync-frame', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  createObsBrowserSource: (payload: {
    sceneName: string;
    sourceName: string;
    url: string;
    width: number;
    height: number;
  }) => request<{ ok: boolean; status: ObsStatus }>('/api/obs/browser-source', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
};
