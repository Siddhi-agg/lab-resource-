import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface UtilizationItem {
  resourceId: string;
  resourceName: string;
  totalSlots: number;
  bookedSlots: number;
  utilizationPercent: number;
}

export interface PopularSlotItem {
  resourceId: string;
  resourceName: string;
  startHour: number; // 0-23
  bookingsCount: number;
}

export interface WaitlistItem {
  resourceId: string;
  resourceName: string;
  averageWaitlist: number;
}

export class AnalyticsService {
  // Utilization over a date range: confirmed bookings vs potential slots
  static async utilization(start: Date, end: Date): Promise<UtilizationItem[]> {
    const resources = await prisma.resource.findMany();

    // Count bookings per resource within range
    const bookings = await prisma.booking.groupBy({
      by: ['resourceId'],
      where: {
        status: 'CONFIRMED',
        startTime: { gte: start },
        endTime: { lte: end },
      },
      _count: { _all: true },
    });

    const mapCount = new Map<string, number>(
      bookings.map((b: any) => [b.resourceId, b._count._all])
    );

    // Estimate total slots based on resource operating hours and fixed 2-hour slots
    const dayCount =
      Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1;

    return resources.map((r: any) => {
      const hoursPerDay = Math.max(0, r.endHour - r.startHour);
      const slotsPerDay = Math.floor((hoursPerDay * 60) / 120);
      const totalSlots = slotsPerDay * dayCount;
      const bookedSlots = mapCount.get(r.id) || 0;
      const utilizationPercent =
        totalSlots > 0
          ? Math.min(100, Math.round((bookedSlots / totalSlots) * 100))
          : 0;
      return {
        resourceId: r.id,
        resourceName: r.name,
        totalSlots,
        bookedSlots,
        utilizationPercent,
      };
    });
  }

  // Popular time slots: group confirmed bookings by start hour
  static async popularSlots(
    start: Date,
    end: Date
  ): Promise<PopularSlotItem[]> {
    const confirmed = await prisma.booking.findMany({
      where: {
        status: 'CONFIRMED',
        startTime: { gte: start },
        endTime: { lte: end },
      },
      include: { resource: { select: { id: true, name: true } } },
    });

    const bucket = new Map<
      string,
      {
        resourceId: string;
        resourceName: string;
        startHour: number;
        count: number;
      }
    >();
    for (const b of confirmed) {
      const h = new Date(b.startTime).getHours();
      const key = `${b.resourceId}:${h}`;
      const cur = bucket.get(key) || {
        resourceId: b.resourceId,
        resourceName: (b as any).resource.name,
        startHour: h,
        count: 0,
      };
      cur.count += 1;
      bucket.set(key, cur);
    }

    return Array.from(bucket.values())
      .sort((a, b) => b.count - a.count)
      .map((v) => ({
        resourceId: v.resourceId,
        resourceName: v.resourceName,
        startHour: v.startHour,
        bookingsCount: v.count,
      }));
  }

  // Average waitlist length per resource over range
  static async averageWaitlist(
    start: Date,
    end: Date
  ): Promise<WaitlistItem[]> {
    const resources = await prisma.resource.findMany({
      select: { id: true, name: true },
    });
    const results: WaitlistItem[] = [];
    for (const r of resources) {
      const waitlisted = await prisma.booking.findMany({
        where: {
          resourceId: r.id,
          status: 'WAITLISTED',
          startTime: { gte: start },
          endTime: { lte: end },
        },
        select: { waitlistPosition: true },
      });
      const avg = waitlisted.length
        ? waitlisted.reduce(
            (sum: number, b: any) => sum + (b.waitlistPosition || 0),
            0
          ) / waitlisted.length
        : 0;
      results.push({
        resourceId: r.id,
        resourceName: r.name,
        averageWaitlist: Number(avg.toFixed(2)),
      });
    }
    return results;
  }
}
