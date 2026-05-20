import { io, Socket } from 'socket.io-client';
import { Notification } from '../types';

let socket: Socket | null = null;

export const connectSocket = (token: string): Socket => {
  if (socket?.connected) return socket;

  socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5,
  });

  socket.on('connect', () => console.log('Socket connected:', socket?.id));
  socket.on('disconnect', (reason) => console.log('Socket disconnected:', reason));
  socket.on('connect_error', (err) => console.error('Socket error:', err.message));

  return socket;
};

export const disconnectSocket = (): void => {
  socket?.disconnect();
  socket = null;
};

export const getSocket = (): Socket | null => socket;

export const joinRequestRoom = (requestId: string): void => {
  socket?.emit('join:request', requestId);
};

export const leaveRequestRoom = (requestId: string): void => {
  socket?.emit('leave:request', requestId);
};

export const sendChatMessage = (requestId: string, message: string): void => {
  socket?.emit('chat:message', { requestId, message });
};

export const onNotification = (cb: (n: Notification) => void): void => {
  socket?.on('notification', cb);
};

export const offNotification = (cb: (n: Notification) => void): void => {
  socket?.off('notification', cb);
};

export const onChatMessage = (cb: (data: { from: string; message: string; timestamp: string }) => void): void => {
  socket?.on('chat:message', cb);
};

export const offChatMessage = (cb: (data: { from: string; message: string; timestamp: string }) => void): void => {
  socket?.off('chat:message', cb);
};
