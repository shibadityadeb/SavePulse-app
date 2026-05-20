import { Server as SocketServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import logger from '../config/logger';

interface SocketUser {
  id: string;
  userType: string;
}

export const initSocket = (httpServer: HttpServer): SocketServer => {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Auth middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.query.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(
        token as string,
        process.env.JWT_SECRET || 'secret'
      ) as SocketUser;
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SocketUser;
    logger.info(`Socket connected: ${user.id} (${user.userType})`);

    // Join personal room for targeted notifications
    socket.join(`user:${user.id}`);

    // Join blood type room for broadcasts
    socket.on('join:bloodType', (bloodType: string) => {
      socket.join(`bloodType:${bloodType}`);
    });

    // Location update (for donors)
    socket.on('location:update', (data: { lat: number; lng: number }) => {
      if (user.userType === 'donor') {
        socket.to(`bloodType:${socket.data.bloodType}`).emit('donor:locationUpdate', {
          donorId: user.id,
          ...data,
        });
      }
    });

    // Join request room for real-time updates
    socket.on('join:request', (requestId: string) => {
      socket.join(`request:${requestId}`);
    });

    socket.on('leave:request', (requestId: string) => {
      socket.leave(`request:${requestId}`);
    });

    // Chat messages
    socket.on('chat:message', (data: { requestId: string; message: string }) => {
      io.to(`request:${data.requestId}`).emit('chat:message', {
        from: user.id,
        message: data.message,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${user.id}`);
    });
  });

  return io;
};
