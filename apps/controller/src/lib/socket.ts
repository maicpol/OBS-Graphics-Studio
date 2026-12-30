import { io, type Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getStudioSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(window.location.origin, {
      reconnection: true,
      reconnectionDelay: 250,
      reconnectionDelayMax: 2500,
      timeout: 5000,
      transports: ['websocket', 'polling'],
      upgrade: true,
    });
  }
  return socketInstance;
}
