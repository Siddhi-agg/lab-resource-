import { Router, Request, Response } from 'express';
import { authenticateJWT, authorizeRole } from '../middleware/auth';
import { Role } from '../types';
import { AnalyticsService } from '../services/analyticsService';
import { asyncHandler } from '../utils/errorHandler';

const router = Router();

router.get(
  '/analytics',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { start, end } = req.query;
    const startDate = start ? new Date(String(start)) : new Date();
    const endDate = end ? new Date(String(end)) : new Date();
    if (!start) startDate.setDate(startDate.getDate() - 7); // default: past week

    const [utilization, popularSlots, averageWaitlist] = await Promise.all([
      AnalyticsService.utilization(startDate, endDate),
      AnalyticsService.popularSlots(startDate, endDate),
      AnalyticsService.averageWaitlist(startDate, endDate),
    ]);

    res.json({
      success: true,
      data: { utilization, popularSlots, averageWaitlist },
      range: { start: startDate, end: endDate },
    });
  })
);

export default router;
