# Recurring Bookings Feature

## Overview
The recurring bookings feature allows users to book the same time slot every week for multiple consecutive weeks (up to 12 weeks).

## How It Works

### Backend
1. **Database Schema**: Added two new fields to the `Booking` model:
   - `recurringBookingId`: A UUID that links all bookings in a series
   - `occurrenceNumber`: Sequential number (1, 2, 3...) indicating which week in the series

2. **API Endpoints**:
   - `POST /api/bookings/recurring` - Create recurring bookings
   - `GET /api/bookings/recurring/:recurringBookingId` - Get all bookings in a series
   - `DELETE /api/bookings/recurring/:recurringBookingId` - Cancel entire series

3. **Smart Booking Creation**:
   - Creates bookings for each week
   - Validates capacity for each individual week
   - Handles conflicts gracefully (skips weeks where user already booked)
   - Returns detailed summary: confirmed, waitlisted, and failed bookings
   - Sends email notification for the series

### Frontend
1. **Booking Panel UI**:
   - Checkbox: "Repeat weekly (recurring booking)"
   - Input: Number of weeks (1-12)
   - Shows preview: "This will book the same time slot every [Day] for [N] weeks"

2. **User Flow**:
   - Select a time slot from the calendar
   - Check "Repeat weekly"
   - Enter number of weeks (e.g., 8 for an 8-week semester)
   - Click "Confirm Booking"
   - See success message with summary

## Usage Example

### Creating a Recurring Booking

**Frontend:**
```jsx
// User checks "Repeat weekly" and enters 8 weeks
// Then clicks "Confirm Booking"
```

**API Request:**
```bash
POST /api/bookings/recurring
{
  "resourceId": "comp-lab-a",
  "startTime": "2025-10-14T14:00:00.000Z",
  "endTime": "2025-10-14T16:00:00.000Z",
  "numberOfWeeks": 8
}
```

**API Response:**
```json
{
  "success": true,
  "message": "Created 8 out of 8 requested bookings",
  "recurringBookingId": "550e8400-e29b-41d4-a716-446655440000",
  "summary": {
    "requested": 8,
    "confirmed": 7,
    "waitlisted": 1,
    "failed": 0
  },
  "bookings": [
    {
      "id": "booking-1",
      "week": 1,
      "startTime": "2025-10-14T14:00:00.000Z",
      "endTime": "2025-10-14T16:00:00.000Z",
      "status": "CONFIRMED",
      "waitlistPosition": null
    },
    // ... more bookings
  ],
  "failedWeeks": []
}
```

### Testing with curl

**Create recurring booking (8 weeks):**
```bash
curl -X POST http://localhost:3000/api/bookings/recurring \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "resourceId": "comp-lab-a",
    "startTime": "2025-10-21T14:00:00.000Z",
    "endTime": "2025-10-21T16:00:00.000Z",
    "numberOfWeeks": 8
  }'
```

**Get all bookings in a series:**
```bash
curl http://localhost:3000/api/bookings/recurring/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Cancel entire series:**
```bash
curl -X DELETE http://localhost:3000/api/bookings/recurring/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Cancel only future bookings in series:**
```bash
curl -X DELETE "http://localhost:3000/api/bookings/recurring/550e8400-e29b-41d4-a716-446655440000?cancelFuture=true" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Features

### Smart Conflict Handling
- If you already have a booking for a specific week, that week is skipped
- You receive a detailed report of which weeks succeeded and which failed
- Failed weeks include the reason (e.g., "Already booked by you")

### Capacity Management
- Each week is validated independently
- Some weeks might be confirmed, others waitlisted
- Summary shows: confirmed count, waitlisted count, failed count

### Waitlist Support
- If a slot is full for a specific week, you're added to that week's waitlist
- Waitlist position is tracked per booking
- Cancellation promotions work the same as single bookings

### Series Management
- View all bookings in a series together
- Cancel entire series at once
- Option to cancel only future occurrences (preserves past bookings)

## UI Components Modified

1. **BookingPanel.jsx**:
   - Added recurring checkbox and week input
   - Modified `handleBook` to detect recurring bookings
   - Calls `bookingsAPI.createRecurring()` when recurring is enabled

2. **api.js**:
   - Added `createRecurring()` function
   - Added `getRecurringSeries()` function
   - Added `cancelRecurringSeries()` function

## Database Schema

```prisma
model Booking {
  id                  String        @id @default(uuid())
  userId              String
  resourceId          String
  startTime           DateTime
  endTime             DateTime
  status              BookingStatus @default(CONFIRMED)
  waitlistPosition    Int?
  recurringBookingId  String?       // Links all bookings in series
  occurrenceNumber    Int?          // Week number in series (1, 2, 3...)
  createdAt           DateTime      @default(now())
  updatedAt           DateTime      @updatedAt

  user     User     @relation(fields: [userId], references: [id])
  resource Resource @relation(fields: [resourceId], references: [id])

  @@index([recurringBookingId])
  @@map("bookings")
}
```

## Future Enhancements

1. **UI Improvements**:
   - Group recurring bookings together in "My Bookings" section
   - Show series indicator badge (e.g., "Week 3 of 8")
   - Add "Cancel All Future" button for series

2. **Admin Features**:
   - Admin can view all recurring series
   - Cancel series on behalf of users
   - Block recurring bookings for specific dates

3. **Notifications**:
   - Send reminder before each occurrence
   - Notify when waitlist position changes for any occurrence

4. **Calendar Integration**:
   - Export recurring series to iCal format
   - Google Calendar sync

## Notes

- Maximum 12 weeks per recurring booking (prevents excessive database load)
- Each booking in a series is independent (can be cancelled individually)
- Recurring bookings respect all existing rules (2-hour slots, future bookings, capacity limits)
- Email notification is sent once for the entire series, not per booking
