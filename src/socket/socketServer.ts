import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { SocketEvents, SocketRooms } from '../types/socket';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

interface AuthenticatedSocket extends Socket {
  userId?: number;
  userRole?: string;
}

export function setupSocketIO(httpServer: HTTPServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Authentication middleware
  io.use((socket: AuthenticatedSocket, next) => {
    const token =
      socket.handshake.auth.token ||
      socket.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication token required'));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as {
        userId: number;
        role: string;
      };
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  // Connection handling
  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`User ${socket.userId} connected (Socket ID: ${socket.id})`);

    // Join user-specific room
    if (socket.userId) {
      socket.join(SocketRooms.user(socket.userId));
      console.log(`User ${socket.userId} joined personal room`);
    }

    // Handle joining resource rooms
    socket.on('join-resource', (resourceId: number) => {
      socket.join(SocketRooms.resource(resourceId));
      console.log(`User ${socket.userId} joined resource room: ${resourceId}`);
    });

    // Handle leaving resource rooms
    socket.on('leave-resource', (resourceId: number) => {
      socket.leave(SocketRooms.resource(resourceId));
      console.log(`User ${socket.userId} left resource room: ${resourceId}`);
    });

    // Handle joining specific slot rooms
    socket.on(
      'join-slot',
      (data: { resourceId: number; startTime: string; endTime: string }) => {
        const slotRoom = SocketRooms.slot(
          data.resourceId,
          data.startTime,
          data.endTime
        );
        socket.join(slotRoom);
        console.log(`User ${socket.userId} joined slot room: ${slotRoom}`);
      }
    );

    // Handle leaving slot rooms
    socket.on(
      'leave-slot',
      (data: { resourceId: number; startTime: string; endTime: string }) => {
        const slotRoom = SocketRooms.slot(
          data.resourceId,
          data.startTime,
          data.endTime
        );
        socket.leave(slotRoom);
        console.log(`User ${socket.userId} left slot room: ${slotRoom}`);
      }
    );

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(
        `User ${socket.userId} disconnected (Socket ID: ${socket.id})`
      );
    });
  });

  return io;
}

// Global Socket.IO instance
let ioInstance: Server | null = null;

export function initializeSocketIO(httpServer: HTTPServer): Server {
  if (!ioInstance) {
    ioInstance = setupSocketIO(httpServer);
  }
  return ioInstance;
}

export function getSocketIO(): Server {
  if (!ioInstance) {
    throw new Error(
      'Socket.IO not initialized. Call initializeSocketIO first.'
    );
  }
  return ioInstance;
}
