import express, { Application, Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import resourceRoutes from './routes/resources';
import adminRoutes from './routes/admin';
import bookingRoutes from './routes/bookings';
import recurringBookingRoutes from './routes/recurringBookings';
import { errorHandler } from './utils/errorHandler';
import { authenticateJWT, authorizeRole } from './middleware/auth';
import { Role } from './types';
import { initializeSocketIO } from './socket/socketServer';

// Load environment variables
dotenv.config();

const app: Application = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 3000;

// Initialize Socket.IO
const io = initializeSocketIO(httpServer);
console.log('✅ Socket.IO initialized');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/bookings', recurringBookingRoutes); // Recurring booking endpoints
app.use('/api/admin', adminRoutes);

// Protected route examples
app.get('/api/student', authenticateJWT, (req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'This is a protected route accessible by all authenticated users',
  });
});

app.get(
  '/api/ta',
  authenticateJWT,
  authorizeRole(Role.TA, Role.ADMIN),
  (req: Request, res: Response) => {
    res.json({
      success: true,
      message: 'This route is only accessible by TAs and Admins',
    });
  }
);

app.get(
  '/api/admin',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  (req: Request, res: Response) => {
    res.json({
      success: true,
      message: 'This route is only accessible by Admins',
    });
  }
);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
httpServer.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`🔌 Socket.IO ready for connections`);
});

export default app;
