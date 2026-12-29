import { io, type Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getStudioSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(window.location.origin, {
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 8000,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}
