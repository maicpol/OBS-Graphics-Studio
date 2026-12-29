import OBSWebSocket from 'obs-websocket-js';
import type { ObsConnectionConfig, ObsSceneItemInfo, ObsStatus } from '@ogs/shared';

export type ObsStatusListener = (status: ObsStatus) => void;

export interface FrameTransformInput {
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
}

/**
 * Real OBS Studio WebSocket v5 integration client.
 * - No hardcoded credentials.
 * - Graceful disconnect & exponential backoff auto-reconnect.
 * - Scene/source discovery, visibility, and transform mapping for Presentation Frames.
 * - Never mutates unrelated OBS scenes or sources.
 */
export class ObsStudioClient {
  private obs = new OBSWebSocket();
  private listeners = new Set<ObsStatusListener>();
  private config: ObsConnectionConfig | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private intentionalDisconnect = false;

  private status: ObsStatus = {
    connected: false,
    connecting: false,
    reconnecting: false,
    scenes: [],
    sceneItems: [],
  };

  constructor() {
    this.obs.on('ConnectionClosed', () => {
      this.status = {
        ...this.status,
        connected: false,
        connecting: false,
      };
      this.emit();
      if (!this.intentionalDisconnect && this.config?.autoReconnect) {
        this.scheduleReconnect();
      }
    });

    this.obs.on('CurrentProgramSceneChanged', ({ sceneName }) => {
      this.status = { ...this.status, currentScene: sceneName };
      this.refreshSceneItems(sceneName).catch(() => {});
    });

    this.obs.on('SceneListChanged', () => {
      this.refreshScenes().catch(() => {});
    });
  }

  subscribe(listener: ObsStatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => this.listeners.delete(listener);
  }

  getStatus(): ObsStatus {
    return { ...this.status };
  }

  private emit(): void {
    const snap = this.getStatus();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    this.reconnectAttempt += 1;
    const delayMs = Math.min(30000, 1000 * Math.pow(2, Math.min(this.reconnectAttempt - 1, 5)));
    this.status = {
      ...this.status,
      reconnecting: true,
      reconnectAttempt: this.reconnectAttempt,
    };
    this.emit();

    this.reconnectTimer = setTimeout(() => {
      if (this.config && !this.intentionalDisconnect) {
        this.connect(this.config, true).catch(() => {});
      }
    }, delayMs);
  }

  async connect(config: ObsConnectionConfig, isRetry = false): Promise<ObsStatus> {
    this.intentionalDisconnect = false;
    this.config = config;
    this.clearReconnectTimer();

    this.status = {
      ...this.status,
      connecting: true,
      reconnecting: isRetry,
      error: undefined,
    };
    this.emit();

    const url = `ws://${config.host}:${config.port}`;
    try {
      await this.obs.connect(url, config.password || undefined);
      this.reconnectAttempt = 0;

      const versionInfo = await this.obs.call('GetVersion');
      this.status = {
        ...this.status,
        connected: true,
        connecting: false,
        reconnecting: false,
        reconnectAttempt: 0,
        obsVersion: versionInfo.obsVersion,
        lastConnectedAt: new Date().toISOString(),
        error: undefined,
      };
      await this.refreshScenes();
      return this.getStatus();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.status = {
        ...this.status,
        connected: false,
        connecting: false,
        error: `OBS connection failed (${url}): ${message}`,
      };
      this.emit();
      if (config.autoReconnect && !this.intentionalDisconnect) {
        this.scheduleReconnect();
      }
      throw err;
    }
  }

  async disconnect(): Promise<ObsStatus> {
    this.intentionalDisconnect = true;
    this.clearReconnectTimer();
    try {
      await this.obs.disconnect();
    } catch {
      // Ignore disconnect errors if already closed
    }
    this.status = {
      connected: false,
      connecting: false,
      reconnecting: false,
      reconnectAttempt: 0,
      scenes: [],
      sceneItems: [],
    };
    this.emit();
    return this.getStatus();
  }

  async refreshScenes(): Promise<string[]> {
    if (!this.status.connected) return [];
    const res = await this.obs.call('GetSceneList');
    const scenes = (res.scenes as Array<{ sceneName: string }>).map((s) => s.sceneName);
    const currentScene = res.currentProgramSceneName;
    this.status = { ...this.status, scenes, currentScene };
    this.emit();
    if (currentScene) {
      await this.refreshSceneItems(currentScene);
    }
    return scenes;
  }

  async refreshSceneItems(sceneName: string): Promise<ObsSceneItemInfo[]> {
    if (!this.status.connected || !sceneName) return [];
    const res = await this.obs.call('GetSceneItemList', { sceneName });
    const items: ObsSceneItemInfo[] = (res.sceneItems as Array<Record<string, unknown>>).map((it) => {
      const tf = (it.sceneItemTransform ?? {}) as Record<string, number>;
      return {
        sceneItemId: Number(it.sceneItemId),
        sourceName: String(it.sourceName),
        sourceKind: String(it.inputKind ?? it.sourceType ?? 'unknown'),
        sceneItemEnabled: Boolean(it.sceneItemEnabled),
        transform: {
          positionX: Number(tf.positionX ?? 0),
          positionY: Number(tf.positionY ?? 0),
          width: Number(tf.width ?? 0),
          height: Number(tf.height ?? 0),
          scaleX: Number(tf.scaleX ?? 1),
          scaleY: Number(tf.scaleY ?? 1),
          cropLeft: Number(tf.cropLeft ?? 0),
          cropRight: Number(tf.cropRight ?? 0),
          cropTop: Number(tf.cropTop ?? 0),
          cropBottom: Number(tf.cropBottom ?? 0),
          rotation: Number(tf.rotation ?? 0),
        },
      };
    });
    if (!this.status.currentScene || this.status.currentScene === sceneName) {
      this.status = { ...this.status, currentScene: sceneName, sceneItems: items };
      this.emit();
    }
    return items;
  }

  async setCurrentScene(sceneName: string): Promise<void> {
    if (!this.status.connected) throw new Error('Not connected to OBS Studio');
    await this.obs.call('SetCurrentProgramScene', { sceneName });
  }

  async setSceneItemVisible(sceneName: string, sceneItemId: number, visible: boolean): Promise<void> {
    if (!this.status.connected) throw new Error('Not connected to OBS Studio');
    await this.obs.call('SetSceneItemEnabled', {
      sceneName,
      sceneItemId,
      sceneItemEnabled: visible,
    });
    await this.refreshSceneItems(sceneName);
  }

  /**
   * Maps a Presentation Frame element's editor coordinates to an OBS Scene Item transform.
   */
  async syncPresentationFrame(input: FrameTransformInput): Promise<void> {
    if (!this.status.connected) throw new Error('Not connected to OBS Studio');
    const idRes = await this.obs.call('GetSceneItemId', {
      sceneName: input.sceneName,
      sourceName: input.sourceName,
    });
    const sceneItemId = idRes.sceneItemId;

    await this.obs.call('SetSceneItemTransform', {
      sceneName: input.sceneName,
      sceneItemId,
      sceneItemTransform: {
        alignment: 5,
        positionX: Math.round(input.x),
        positionY: Math.round(input.y),
        boundsType: 'OBS_BOUNDS_SCALE_INNER',
        boundsWidth: Math.max(10, Math.round(input.width)),
        boundsHeight: Math.max(10, Math.round(input.height)),
        cropLeft: Math.max(0, Math.round(input.cropLeft ?? 0)),
        cropRight: Math.max(0, Math.round(input.cropRight ?? 0)),
        cropTop: Math.max(0, Math.round(input.cropTop ?? 0)),
        cropBottom: Math.max(0, Math.round(input.cropBottom ?? 0)),
      },
    });

    if (typeof input.visible === 'boolean') {
      await this.obs.call('SetSceneItemEnabled', {
        sceneName: input.sceneName,
        sceneItemId,
        sceneItemEnabled: input.visible,
      });
    }
    await this.refreshSceneItems(input.sceneName);
  }

  /**
   * Ensures a Browser Source pointing to the Studio transparent output URL exists in the target scene.
   */
  /**
   * Captures a real live frame thumbnail of an OBS source (Window Capture, Display Capture, etc.)
   * using OBS WebSocket v5 GetSourceScreenshot.
   */
  async getSourceScreenshot(
    sourceName: string,
    imageWidth = 960,
    imageHeight = 540
  ): Promise<string> {
    if (!this.status.connected) throw new Error('Not connected to OBS Studio');
    const res = await this.obs.call('GetSourceScreenshot', {
      sourceName,
      imageFormat: 'jpeg',
      imageWidth,
      imageHeight,
      imageCompressionQuality: 70,
    });
    return res.imageData;
  }

  async createOrUpdateBrowserSource(
    sceneName: string,
    sourceName: string,
    url: string,
    width: number,
    height: number
  ): Promise<void> {
    if (!this.status.connected) throw new Error('Not connected to OBS Studio');
    try {
      await this.obs.call('SetInputSettings', {
        inputName: sourceName,
        inputSettings: {
          url,
          width,
          height,
          reroute_audio: false,
        },
        overlay: true,
      });
    } catch {
      await this.obs.call('CreateInput', {
        sceneName,
        inputName: sourceName,
        inputKind: 'browser_source',
        inputSettings: {
          url,
          width,
          height,
          css: 'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }',
          shutdown: false,
        },
        sceneItemEnabled: true,
      });
    }
    await this.refreshSceneItems(sceneName);
  }
}
