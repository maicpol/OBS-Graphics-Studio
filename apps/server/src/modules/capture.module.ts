import type { Server as SocketIOServer, Socket } from 'socket.io';

/**
 * Isolated WebRTC Direct Capture Signaling Module.
 * Tracks active screen/window/camera capture frameIds and relays SDP/ICE frames
 * between the controller tab and /output, /bible-output, and /church-output.
 */
export function createCaptureModule(io: SocketIOServer) {
  const activeCaptureFrames = new Map<string, string>(); // frameId -> ownerSocketId

  function attachSocket(socket: Socket): void {
    socket.emit('capture:activeList', Array.from(activeCaptureFrames.keys()));

    socket.on('capture:available', (payload: { frameId: string }) => {
      if (!payload?.frameId) return;
      activeCaptureFrames.set(payload.frameId, socket.id);
      socket.broadcast.emit('capture:available', { frameId: payload.frameId, ownerSocketId: socket.id });
    });

    socket.on('capture:stopped', (payload: { frameId: string }) => {
      if (!payload?.frameId) return;
      activeCaptureFrames.delete(payload.frameId);
      socket.broadcast.emit('capture:stopped', { frameId: payload.frameId });
    });

    socket.on('capture:request', (payload: { frameId: string }) => {
      const ownerId = activeCaptureFrames.get(payload?.frameId);
      if (ownerId) {
        io.to(ownerId).emit('capture:request', { frameId: payload.frameId, viewerSocketId: socket.id });
      }
    });

    socket.on('capture:offer', (payload: { frameId: string; viewerSocketId: string; sdp: unknown }) => {
      if (!payload?.viewerSocketId) return;
      io.to(payload.viewerSocketId).emit('capture:offer', {
        frameId: payload.frameId,
        ownerSocketId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('capture:answer', (payload: { frameId: string; ownerSocketId: string; sdp: unknown }) => {
      if (!payload?.ownerSocketId) return;
      io.to(payload.ownerSocketId).emit('capture:answer', {
        frameId: payload.frameId,
        viewerSocketId: socket.id,
        sdp: payload.sdp,
      });
    });

    socket.on('capture:ice', (payload: { frameId: string; targetSocketId: string; candidate: unknown }) => {
      if (!payload?.targetSocketId) return;
      io.to(payload.targetSocketId).emit('capture:ice', {
        frameId: payload.frameId,
        fromSocketId: socket.id,
        candidate: payload.candidate,
      });
    });

    socket.on('disconnect', () => {
      for (const [frameId, ownerId] of Array.from(activeCaptureFrames.entries())) {
        if (ownerId === socket.id) {
          activeCaptureFrames.delete(frameId);
          socket.broadcast.emit('capture:stopped', { frameId });
        }
      }
    });
  }

  return { attachSocket, activeCaptureFrames };
}
