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
export declare class ObsStudioClient {
    private obs;
    private listeners;
    private config;
    private reconnectTimer;
    private reconnectAttempt;
    private intentionalDisconnect;
    private status;
    constructor();
    subscribe(listener: ObsStatusListener): () => void;
    getStatus(): ObsStatus;
    private emit;
    private clearReconnectTimer;
    private scheduleReconnect;
    connect(config: ObsConnectionConfig, isRetry?: boolean): Promise<ObsStatus>;
    disconnect(): Promise<ObsStatus>;
    refreshScenes(): Promise<string[]>;
    refreshSceneItems(sceneName: string): Promise<ObsSceneItemInfo[]>;
    setCurrentScene(sceneName: string): Promise<void>;
    setSceneItemVisible(sceneName: string, sceneItemId: number, visible: boolean): Promise<void>;
    /**
     * Maps a Presentation Frame element's editor coordinates to an OBS Scene Item transform.
     */
    syncPresentationFrame(input: FrameTransformInput): Promise<void>;
    /**
     * Ensures a Browser Source pointing to the Studio transparent output URL exists in the target scene.
     */
    /**
     * Captures a real live frame thumbnail of an OBS source (Window Capture, Display Capture, etc.)
     * using OBS WebSocket v5 GetSourceScreenshot.
     */
    getSourceScreenshot(sourceName: string, imageWidth?: number, imageHeight?: number): Promise<string>;
    createOrUpdateBrowserSource(sceneName: string, sourceName: string, url: string, width: number, height: number): Promise<void>;
}
//# sourceMappingURL=client.d.ts.map