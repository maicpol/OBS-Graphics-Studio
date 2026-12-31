import { getStudioSocket } from './socket';

type StreamListener = () => void;

const localStreams = new Map<string, MediaStream>();
const senderPeers = new Map<string, RTCPeerConnection>(); // key: `${frameId}:${viewerSocketId}`
const listeners = new Set<StreamListener>();
let signalingInitialized = false;

function notify(): void {
  for (const fn of listeners) fn();
}

function peerKey(frameId: string, viewerSocketId: string): string {
  return `${frameId}:${viewerSocketId}`;
}

function closePeer(frameId: string, viewerSocketId: string): void {
  const key = peerKey(frameId, viewerSocketId);
  const pc = senderPeers.get(key);
  if (pc) {
    pc.close();
    senderPeers.delete(key);
  }
}

function ensureSignaling(): void {
  if (signalingInitialized) return;
  signalingInitialized = true;
  const socket = getStudioSocket();

  socket.on(
    'capture:request',
    async ({ frameId, viewerSocketId }: { frameId: string; viewerSocketId: string }) => {
      const stream = localStreams.get(frameId);
      if (!stream || !viewerSocketId) return;

      closePeer(frameId, viewerSocketId);
      const pc = new RTCPeerConnection({ iceServers: [] });
      senderPeers.set(peerKey(frameId, viewerSocketId), pc);

      for (const track of stream.getVideoTracks()) {
        pc.addTrack(track, stream);
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit('capture:ice', {
            frameId,
            targetSocketId: viewerSocketId,
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          senderPeers.delete(peerKey(frameId, viewerSocketId));
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('capture:offer', {
        frameId,
        viewerSocketId,
        sdp: pc.localDescription,
      });
    }
  );

  socket.on(
    'capture:answer',
    async ({
      frameId,
      viewerSocketId,
      sdp,
    }: {
      frameId: string;
      viewerSocketId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      const pc = senderPeers.get(peerKey(frameId, viewerSocketId));
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(sdp)).catch(() => {});
    }
  );

  socket.on(
    'capture:ice',
    async ({
      frameId,
      fromSocketId,
      candidate,
    }: {
      frameId: string;
      fromSocketId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      const pc = senderPeers.get(peerKey(frameId, fromSocketId));
      if (!pc) return;
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    }
  );
}

export function subscribeDirectCapture(listener: StreamListener): () => void {
  ensureSignaling();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLocalCaptureStream(frameId: string): MediaStream | undefined {
  return localStreams.get(frameId);
}

export function isCapturing(frameId: string): boolean {
  return localStreams.has(frameId);
}

export async function listVideoDevices(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === 'videoinput');
}

function attachStream(frameId: string, stream: MediaStream): void {
  ensureSignaling();
  stopCapture(frameId);
  localStreams.set(frameId, stream);

  const [videoTrack] = stream.getVideoTracks();
  if (videoTrack) {
    videoTrack.addEventListener('ended', () => {
      if (localStreams.get(frameId) === stream) {
        stopCapture(frameId);
      }
    });
  }

  getStudioSocket().emit('capture:available', { frameId });
  notify();
}

export async function startDisplayCapture(
  frameId: string,
  includeCursor = true
): Promise<{ stream: MediaStream; cursorHonored: boolean }> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Screen/Window Capture requires localhost or HTTPS in a modern browser.');
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: { ideal: 60, max: 60 },
      cursor: includeCursor ? 'always' : 'never',
    } as MediaTrackConstraints,
    audio: false,
  });
  const track = stream.getVideoTracks()[0];
  const settings = track?.getSettings?.() as (MediaTrackSettings & { cursor?: string }) | undefined;
  const cursorHonored = includeCursor ? true : settings?.cursor === 'never';
  attachStream(frameId, stream);
  return { stream, cursorHonored };
}

export async function updateDisplayCursor(
  frameId: string,
  includeCursor: boolean
): Promise<boolean> {
  const stream = localStreams.get(frameId);
  const track = stream?.getVideoTracks()[0];
  if (!track || !track.applyConstraints) return false;
  try {
    await track.applyConstraints({
      cursor: includeCursor ? 'always' : 'never',
    } as MediaTrackConstraints);
    return true;
  } catch {
    return false;
  }
}

export async function startCameraCapture(
  frameId: string,
  deviceId?: string
): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Video/Camera Capture requires localhost or HTTPS in a modern browser.');
  }
  const videoConstraints: MediaTrackConstraints = deviceId
    ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
    : { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const stream = await navigator.mediaDevices.getUserMedia({
    video: videoConstraints,
    audio: false,
  });
  attachStream(frameId, stream);
  return stream;
}

export function stopCapture(frameId: string): void {
  const existing = localStreams.get(frameId);
  if (existing) {
    for (const track of existing.getTracks()) track.stop();
    localStreams.delete(frameId);
  }
  for (const key of Array.from(senderPeers.keys())) {
    if (key.startsWith(`${frameId}:`)) {
      senderPeers.get(key)?.close();
      senderPeers.delete(key);
    }
  }
  getStudioSocket().emit('capture:stopped', { frameId });
  notify();
}
