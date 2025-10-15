# Slot Capacity Fix - October 15, 2025

## Problem

When booking a slot, the availability/capacity at that slot wasn't getting decreased in the UI. The weekly grid always showed slots as available (green) even after bookings were made.

## Root Cause

The `/api/resources/:id/availability` endpoint was only generating static "virtual slots" based on recurring rules, without querying actual bookings from the database. It returned slots with `available: true/false` based on schedule rules, but no `confirmedCount` or `waitlistCount`.

## Solution

### Backend Changes

**File: `src/routes/resources.ts`**

- Enhanced the GET `/api/resources/:id/availability?week=YYYY-WW` endpoint
- After generating slots from recurring rules, now enriches each slot with:
  - `confirmedCount`: Count of CONFIRMED bookings for that exact slot
  - `waitlistCount`: Count of WAITLISTED bookings for that exact slot
- Uses `Promise.all` to query booking counts in parallel for all slots in the week

**File: `src/types/resources.ts`**

- Updated `TimeSlot` interface to include:
  ```typescript
  confirmedCount?: number;
  waitlistCount?: number;
  ```

### Frontend (Already Working)

**File: `client/src/components/SlotGrid.jsx`**

- Already mapped `confirmedCount` and `waitlistCount` from server response
- Already computed slot status based on these counts:
  - `available` (green): confirmedCount < capacity
  - `partial` (yellow): confirmedCount > 0 && confirmedCount < capacity
  - `full` (red): confirmedCount >= capacity
  - `unavailable` (gray): slot not in recurring rules
- No frontend changes needed!

## How It Works Now

1. User opens weekly grid → fetches `/api/resources/:id/availability?week=2025-W42`
2. Server:
   - Generates slots from recurring rules (8am-10pm, 2-hour slots)
   - For each slot, queries:
     ```sql
     SELECT COUNT(*) FROM bookings
     WHERE resourceId = ?
       AND status = 'CONFIRMED'
       AND startTime = ?
       AND endTime = ?
     ```
   - Returns enriched slots with real-time counts
3. Frontend:

   - Maps slots to UI
   - Colors based on confirmedCount vs capacity
   - Shows "X/Y booked" under each slot
   - Shows "+N wait" if waitlistCount > 0

4. When user books:
   - Booking created in DB
   - Socket.IO events trigger slot refresh
   - Next fetch returns updated confirmedCount
   - UI updates color (green → yellow → red as capacity fills)

## Testing

1. Login as student1@lab.com / student123
2. Select "Computer Lab A" (capacity: 20)
3. Pick a green slot in current week
4. Book it → slot should show "1/20 booked" and stay green
5. Book 19 more times (or with different users) → slot turns red when 20/20
6. Cancel a booking → count decreases, color updates

## Performance Note

The endpoint now makes N+1 queries (1 for resource + N for slot counts). For a week with 7 days × 7 slots/day = 49 slots, this is 50 queries. Consider optimizing with a single aggregation query if performance becomes an issue for larger date ranges.

Possible optimization:

```typescript
const bookingCounts = await prisma.booking.groupBy({
  by: ['startTime', 'endTime', 'status'],
  where: {
    resourceId: id,
    startTime: { gte: startDate },
    endTime: { lte: endDate },
  },
  _count: { _all: true },
});
// Then map counts to slots in-memory
```

## Files Changed

- `src/routes/resources.ts` (enhanced availability endpoint)
- `src/types/resources.ts` (added optional count fields to TimeSlot)

## Build & Deploy

```powershell
npm run build
npm run start
```

Frontend will automatically pick up the new fields from the API response.
