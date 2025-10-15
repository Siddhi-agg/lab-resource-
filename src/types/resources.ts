export interface Resource {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  slotDuration: number;
  startHour: number;
  endHour: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecurringRule {
  id: string;
  resourceId: string;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  startTime: string; // Format: "HH:MM"
  endTime: string; // Format: "HH:MM"
  startDate: Date;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TimeSlot {
  date: string; // Format: "YYYY-MM-DD"
  startTime: string; // Format: "HH:MM"
  endTime: string; // Format: "HH:MM"
  dayOfWeek: number;
  available: boolean;
  confirmedCount?: number; // Count of confirmed bookings for this slot
  waitlistCount?: number; // Count of waitlisted bookings for this slot
}

export interface CreateResourceRequest {
  name: string;
  description?: string;
  capacity: number;
  slotDuration?: number; // in minutes, default: 120
  startHour?: number; // default: 8
  endHour?: number; // default: 22
}

export interface CreateRecurringRuleRequest {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  startDate: string; // ISO date string
  endDate?: string; // ISO date string, optional
}

export interface ResourceResponse {
  success: boolean;
  message: string;
  resource?: Resource;
  resources?: Resource[];
}

export interface RecurringRuleResponse {
  success: boolean;
  message: string;
  rule?: RecurringRule;
  rules?: RecurringRule[];
}

export interface AvailabilityResponse {
  success: boolean;
  message: string;
  resource?: {
    id: string;
    name: string;
    capacity: number;
  };
  week?: string;
  slots?: TimeSlot[];
}
